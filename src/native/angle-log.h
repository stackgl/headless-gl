#pragma once

#include <string>

// ANGLE's log messages. gl takes them from ANGLE, so that they don't reach stderr, and NODE_DEBUG=gl prints them.
namespace AngleLog {

// Takes what a loaded ANGLE library prints, before any of its EGL functions are called.
// On Linux, it points the library's reference to stderr at a stream of gl's, so that what ANGLE prints goes where gl's own messages do. The line ANGLE prints for a fatal error, before it ends the process, still reaches stderr. Elsewhere it does nothing: on macOS ANGLE writes to the system log, and on Windows ANGLE's built-in C runtime has no stderr to point elsewhere.
void CaptureOutput(void *library);

// The display attribute whose value is PlatformMethods(): EGL_PLATFORM_ANGLE_PLATFORM_METHODS_ANGLEX, from ANGLE's PlatformMethods.h.
constexpr int PLATFORM_METHODS_ATTRIBUTE = 0x6AFB;

// The platform methods that every ANGLE display is created with, as the value of PLATFORM_METHODS_ATTRIBUTE.
// Their log methods take ANGLE's errors, warnings, and info messages, which ANGLE would otherwise print, send to the system log, or drop.
void *PlatformMethods();

// Starts printing ANGLE's messages to stderr as soon as ANGLE logs them, each on a line after prefix, such as "GL 1234: " for NODE_DEBUG=gl. Until it's called, they're dropped, apart from a fatal error's line on Linux.
void Show(const std::string &prefix);

} // namespace AngleLog
