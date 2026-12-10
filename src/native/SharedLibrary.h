#pragma once

#include <iostream>
#include <stdexcept>
#include <string>

#ifdef _WIN32
#include <windows.h>
#else
#include <dlfcn.h>
#endif

inline std::string GetSharedLibraryExtension() {
#ifdef _WIN32
  return ".dll"; // Windows
#elif __APPLE__
  return ".dylib"; // OSX
#elif __linux__
  return ".so"; // Linux
#else
#error Unsupported platform
#endif
}

std::string GetModuleDirectory();

#ifdef _WIN32
std::wstring Widen(const std::string_view &utf8);
#endif

class SharedLibrary {
public:
  SharedLibrary() {}

  bool open(const std::string &libraryPath) {
    const std::string libraryPathWithExt =
        GetModuleDirectory() + "/" + libraryPath + GetSharedLibraryExtension();
#ifdef _WIN32
    handle = LoadLibraryW(Widen(libraryPathWithExt).c_str());
    if (!handle) {
      DWORD code = GetLastError();
      error = libraryPathWithExt + ": error " + std::to_string(code);
    }
#else
    handle = dlopen(libraryPathWithExt.c_str(), RTLD_LAZY);
    if (!handle) {
      const char *message = dlerror();
      error = message ? message : libraryPathWithExt;
    }
#endif
    return handle != nullptr;
  }

  const std::string &getError() const { return error; }

  // The handle dlopen or LoadLibraryW gave, or null when the library didn't open.
  void *getHandle() const { return handle; }

  ~SharedLibrary() {
    if (handle) {
#ifdef _WIN32
      FreeLibrary(static_cast<HMODULE>(handle));
#else
      dlclose(handle);
#endif
    }
  }

  template <typename Func> Func getFunction(const std::string &functionName) {
#ifdef _WIN32
    auto func =
        reinterpret_cast<Func>(GetProcAddress(static_cast<HMODULE>(handle), functionName.c_str()));
#else
    auto func = reinterpret_cast<Func>(dlsym(handle, functionName.c_str()));
#endif
    return func;
  }

private:
  void *handle = nullptr;
  std::string error;
};
