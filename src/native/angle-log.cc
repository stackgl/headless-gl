#if defined(__linux__) && !defined(_GNU_SOURCE)
// For dlinfo and fopencookie.
#define _GNU_SOURCE
#endif

#include "angle-log.h"

#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>

#if defined(_WIN32)
#include <windows.h>
#else
#include <unistd.h>
#endif

#if defined(__linux__)
#include <dlfcn.h>
#include <elf.h>
#include <link.h>
#include <sys/mman.h>
#include <sys/types.h>
#endif

// PlatformMethods.h marks the struct as one ANGLE exports, which on Windows would make it a dllimport class. gl only fills one in, so it's an ordinary struct here.
#define ANGLE_PLATFORM_EXPORT
#include "platform/PlatformMethods.h"

namespace AngleLog {
namespace {

// Writes text to the process's stderr, at once, with no buffer that a crash could lose.
// On Windows it writes to the standard error handle, as Node does, not through the C runtime, whose text mode would add a carriage return to the end of each line.
void WriteToStderr(const std::string &text) {
  const char *data = text.data();
  size_t left = text.size();
#if defined(_WIN32)
  HANDLE handle = GetStdHandle(STD_ERROR_HANDLE);
  if (handle == nullptr || handle == INVALID_HANDLE_VALUE) {
    return;
  }
#endif
  while (left > 0) {
#if defined(_WIN32)
    DWORD written = 0;
    if (!WriteFile(handle, data, static_cast<DWORD>(left), &written, nullptr) || written == 0) {
      return;
    }
#else
    const ssize_t written = write(2, data, left);
    if (written <= 0) {
      return;
    }
#endif
    data += written;
    left -= static_cast<size_t>(written);
  }
}

// What each message is printed after, once Show is called. It's set before showing is, and not changed after.
std::string prefix;
std::atomic<bool> showing{false};

// Prints a message, as soon as ANGLE logs it, so that one ANGLE logs just before it crashes is printed too. Until Show is called, it's dropped.
void Print(const std::string &message) {
  if (showing.load(std::memory_order_acquire)) {
    WriteToStderr(prefix + message + "\n");
  }
}

// The last message the platform methods were given on this thread. ANGLE prints each error it gives them as well, in a line that ends with the message, and that line isn't printed a second time.
thread_local std::string lastPlatformMessage;

void PrintPlatformMessage(const char *severity, const char *message) {
  lastPlatformMessage = message ? message : "";
  Print(std::string("ANGLE ") + severity + ": " + lastPlatformMessage);
}

void LogError(angle::PlatformMethods *, const char *message) {
  PrintPlatformMessage("error", message);
}

void LogWarning(angle::PlatformMethods *, const char *message) {
  PrintPlatformMessage("warning", message);
}

void LogInfo(angle::PlatformMethods *, const char *message) {
  PrintPlatformMessage("info", message);
}

#if defined(__linux__)
// A line ANGLE printed to stderr, which is printed unless it repeats the platform methods' last message.
// A fatal error's line goes to stderr even when nothing else does, since ANGLE ends the process after it, and the line is all that says why.
void HandlePrintedLine(const std::string &line) {
  const std::string &last = lastPlatformMessage;
  const bool repeat = !last.empty() && line.size() >= last.size() &&
                      line.compare(line.size() - last.size(), last.size(), last) == 0;
  if (repeat) {
    lastPlatformMessage.clear();
  }
  if (showing.load(std::memory_order_acquire)) {
    if (!repeat) {
      Print("ANGLE: " + line);
    }
  } else if (line.compare(0, 7, "FATAL: ") == 0) {
    WriteToStderr(line + "\n");
  }
}

// What ANGLE has printed since the end of its last line. stdio calls WriteOutput with the stream's lock held, so one thread at a time uses it.
std::string pendingOutput;

ssize_t WriteOutput(void *, const char *buffer, size_t size) {
  pendingOutput.append(buffer, size);
  size_t newline;
  while ((newline = pendingOutput.find('\n')) != std::string::npos) {
    HandlePrintedLine(pendingOutput.substr(0, newline));
    pendingOutput.erase(0, newline + 1);
  }
  return static_cast<ssize_t>(size);
}

// The stream that the captured libraries' references to stderr point at, in place of the C library's stderr.
FILE *outputStream = nullptr;

// Points each of a library's references to the symbol named stderr at outputStream.
// The library reaches stderr through a slot that the dynamic linker fills with its address, one of the library's relocations. A slot in the part of the library that's made read-only after relocation is made writable while it's changed, and a slot in no writable segment is left alone.
int RepointStderr(struct dl_phdr_info *info, size_t, void *data) {
  ElfW(Addr) base = info->dlpi_addr;
  if (base != *static_cast<ElfW(Addr) *>(data)) {
    return 0;
  }
  const uintptr_t pageSize = static_cast<uintptr_t>(sysconf(_SC_PAGESIZE));
  const ElfW(Dyn) *dynamic = nullptr;
  uintptr_t relroStart = 0;
  uintptr_t relroEnd = 0;
  for (int i = 0; i < info->dlpi_phnum; i++) {
    const ElfW(Phdr) &header = info->dlpi_phdr[i];
    if (header.p_type == PT_DYNAMIC) {
      dynamic = reinterpret_cast<const ElfW(Dyn) *>(base + header.p_vaddr);
    } else if (header.p_type == PT_GNU_RELRO) {
      // glibc and musl make the whole pages in this range read-only, so a slot in its last, partial page stays writable.
      relroStart = (base + header.p_vaddr) & ~(pageSize - 1);
      relroEnd = (base + header.p_vaddr + header.p_memsz) & ~(pageSize - 1);
    }
  }
  if (!dynamic) {
    return 1;
  }
  // glibc relocates the addresses in the dynamic section, and musl leaves them relative to the library's base.
  auto address = [base](ElfW(Addr) value) { return value < base ? value + base : value; };
  const ElfW(Sym) *symbols = nullptr;
  const char *names = nullptr;
  const ElfW(Rela) *tables[2] = {nullptr, nullptr};
  size_t tableSizes[2] = {0, 0};
  for (const ElfW(Dyn) *entry = dynamic; entry->d_tag != DT_NULL; entry++) {
    switch (entry->d_tag) {
    case DT_SYMTAB:
      symbols = reinterpret_cast<const ElfW(Sym) *>(address(entry->d_un.d_ptr));
      break;
    case DT_STRTAB:
      names = reinterpret_cast<const char *>(address(entry->d_un.d_ptr));
      break;
    case DT_RELA:
      tables[0] = reinterpret_cast<const ElfW(Rela) *>(address(entry->d_un.d_ptr));
      break;
    case DT_RELASZ:
      tableSizes[0] = entry->d_un.d_val;
      break;
    case DT_JMPREL:
      tables[1] = reinterpret_cast<const ElfW(Rela) *>(address(entry->d_un.d_ptr));
      break;
    case DT_PLTRELSZ:
      tableSizes[1] = entry->d_un.d_val;
      break;
    }
  }
  if (!symbols || !names) {
    return 1;
  }
  auto inWritableSegment = [info, base](uintptr_t slot) {
    for (int i = 0; i < info->dlpi_phnum; i++) {
      const ElfW(Phdr) &header = info->dlpi_phdr[i];
      if (header.p_type == PT_LOAD && (header.p_flags & PF_W) && slot >= base + header.p_vaddr &&
          slot + sizeof(void *) <= base + header.p_vaddr + header.p_memsz) {
        return true;
      }
    }
    return false;
  };
  for (int t = 0; t < 2; t++) {
    if (!tables[t]) {
      continue;
    }
    for (size_t i = 0; i < tableSizes[t] / sizeof(ElfW(Rela)); i++) {
      const ElfW(Rela) &relocation = tables[t][i];
#if UINTPTR_MAX == UINT64_MAX
      const size_t symbolIndex = ELF64_R_SYM(relocation.r_info);
#else
      const size_t symbolIndex = ELF32_R_SYM(relocation.r_info);
#endif
      if (symbolIndex == 0 || std::strcmp(names + symbols[symbolIndex].st_name, "stderr") != 0) {
        continue;
      }
      const uintptr_t slot = base + relocation.r_offset;
      if (!inWritableSegment(slot)) {
        continue;
      }
      const uintptr_t page = slot & ~(pageSize - 1);
      const bool readOnly = page >= relroStart && page < relroEnd;
      if (readOnly && mprotect(reinterpret_cast<void *>(page), pageSize, PROT_READ | PROT_WRITE) != 0) {
        continue;
      }
      *reinterpret_cast<FILE ***>(slot) = &outputStream;
      if (readOnly) {
        mprotect(reinterpret_cast<void *>(page), pageSize, PROT_READ);
      }
    }
  }
  return 1;
}
#endif

} // namespace

void CaptureOutput(void *library) {
#if defined(__linux__)
  struct link_map *map = nullptr;
  if (!library || dlinfo(library, RTLD_DI_LINKMAP, &map) != 0 || !map) {
    return;
  }
  if (!outputStream) {
    cookie_io_functions_t functions = {nullptr, WriteOutput, nullptr, nullptr};
    outputStream = fopencookie(nullptr, "w", functions);
    if (!outputStream) {
      return;
    }
    setvbuf(outputStream, nullptr, _IOLBF, BUFSIZ);
  }
  ElfW(Addr) base = map->l_addr;
  dl_iterate_phdr(RepointStderr, &base);
#else
  (void)library;
#endif
}

void *PlatformMethods() {
  static angle::PlatformMethods methods = [] {
    angle::PlatformMethods initial;
    initial.logError = LogError;
    initial.logWarning = LogWarning;
    initial.logInfo = LogInfo;
    return initial;
  }();
  return &methods;
}

void Show(const std::string &messagePrefix) {
  prefix = messagePrefix;
  showing.store(true, std::memory_order_release);
}

} // namespace AngleLog
