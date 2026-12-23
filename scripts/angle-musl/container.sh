#!/bin/sh
# Builds ANGLE's libEGL.so and libGLESv2.so, and the Vulkan loader libvulkan.so.1 that its SwiftShader backend loads, for musl with Alpine's clang, the way Alpine's chromium package does. It also adds SwiftShader itself from Alpine's package.
# build.sh runs this in an alpine:3.23 container, with the work folder at /work, this folder at /scripts, and the deps/ folder for the container's architecture at /dist.
# The source is Electron 45.8.2's ANGLE plus the 52 ANGLE patches Electron applies on top, so musl gets the same ANGLE as the other platforms in deps/.
set -eu

# Electron 45.8.2's ANGLE: Chromium 156.0.8078.159's DEPS pin.
ANGLE_REV=2a315502958c6e7ec3027e57f3d9b395ffa37f2a
# Electron v45.8.2, for the patches in patches/angle.
ELECTRON_REV=829b69e8cb3579771a0412e5ba35f46aabc55de8
# ANGLE's DEPS paths that gn needs to generate the build, fetched at the revisions DEPS pins.
# Some are only there because gn reads their build files: tools/rust and third_party/rust even with Rust off, vulkan-tools for the mock ICD, and from SwiftShader just src/Vulkan/vulkan.gni (see musl.patch).
DEPS_PATHS="build buildtools testing tools/clang tools/rust third_party/rust third_party/abseil-cpp third_party/zlib
  third_party/vulkan-deps third_party/vulkan-headers/src third_party/vulkan-loader/src third_party/vulkan-tools/src third_party/vulkan-utility-libraries/src
  third_party/spirv-headers/src third_party/spirv-tools/src third_party/glslang/src third_party/vulkan_memory_allocator third_party/astc-encoder/src
  third_party/libc++/src third_party/libc++abi/src third_party/llvm-libc/src third_party/libunwind/src third_party/jsoncpp third_party/rapidjson/src
  third_party/libdrm/src third_party/EGL-Registry/src third_party/OpenGL-Registry/src third_party/googletest/src third_party/wayland/src
  third_party/wayland-protocols/src third_party/SwiftShader"
LLVM=21
# SwiftShader comes from Alpine 3.23's chromium-swiftshader package, signed by Alpine, rather than from this checkout: a SwiftShader built here failed some of the conformance suite's exp() tests, and Alpine's passes them all.
SWIFTSHADER_VERSION=149.0.7827.53-r0
SWIFTSHADER_SHA256_x86_64=f683b3ddbbc9fe0f280882eafca47bd7e59c3d5397e3735c51ee8106a09bc9d9
SWIFTSHADER_SHA256_aarch64=b5f3b265f4f14adf8f92a79520f4688eb242c27cd4eb6cb878a72c6386ccb25e

apk add -q --no-cache clang$LLVM clang$LLVM-rtlib lld$LLVM llvm$LLVM samurai python3 git patch binutils linux-headers pkgconf \
  libx11-dev libxext-dev libxcb-dev libxi-dev libdrm-dev glib-dev mesa-dev pciutils-dev expat-dev >/dev/null
ARCH=$(uname -m)
echo "Alpine $(cat "/etc/alpine-release") $ARCH, $("/usr/lib/llvm$LLVM/bin/clang" --version | head -1)"

# Shallow-fetches one revision of a git repository into a folder, unless it's already there. An optional fourth argument checks out only that path.
# A rerun reuses a folder only at the same revision. A fetch that failed partway has no HEAD, so it counts as another revision too.
fetch () {
  dir="$1"; url="$2"; rev="$3"; only="${4:-}"
  if [ -d "$dir/.git" ]; then
    if [ "$(git -C "$dir" rev-parse --verify -q HEAD)" != "$rev" ]; then
      echo "$dir has another revision than $rev, or an unfinished fetch. Delete the work folder and rerun." >&2
      exit 1
    fi
    return
  fi
  mkdir -p "$dir"
  git -C "$dir" init -q
  if [ -n "$only" ]; then
    git -C "$dir" sparse-checkout set --no-cone "$only"
    git -C "$dir" fetch -q --depth 1 --filter=blob:none "$url" "$rev"
  else
    git -C "$dir" fetch -q --depth 1 "$url" "$rev"
  fi
  git -C "$dir" -c advice.detachedHead=false checkout -q FETCH_HEAD
  echo "Fetched $dir at $rev"
}

SRC="/work/src"
fetch "$SRC" https://chromium.googlesource.com/angle/angle "$ANGLE_REV"
cd "$SRC"
# Lists "path url revision" for each DEPS path, resolving DEPS's Var() references, so plain git can fetch them without depot_tools.
# DEPS_PATHS is left unquoted, so that each path is an argument of its own.
python3 -I - "DEPS" $DEPS_PATHS > "/tmp/deps.txt" <<'EOF'
import re, sys
scope = {'Var': lambda name: '{%s}' % name, 'Str': lambda s: s}
exec(open(sys.argv[1]).read(), scope)
def resolve(s):
    for _ in range(5):
        s = re.sub(r'\{(\w+)\}', lambda m: str(scope['vars'].get(m.group(1), m.group(0))), s)
    return s
for path in sys.argv[2:]:
    dep = scope['deps'][path]
    url, rev = resolve(dep if isinstance(dep, str) else dep['url']).rsplit('@', 1)
    print(path, url, rev)
EOF
while read -r path url rev; do
  case "$path" in
    third_party/SwiftShader) fetch "$path" "$url" "$rev" "/src/Vulkan/vulkan.gni" ;;
    *) fetch "$path" "$url" "$rev" ;;
  esac
done < "/tmp/deps.txt"

fetch "/work/electron" https://github.com/electron/electron "$ELECTRON_REV" "/patches/angle/"

# The patches go on once per work folder, and the marker says which: a rerun after a change to a revision here or to musl.patch stops, rather than build with the patches it applied before. If applying them fails partway, delete the work folder and rerun.
MARKER="ANGLE $ANGLE_REV, Electron $ELECTRON_REV, musl.patch $(sha256sum < "/scripts/musl.patch" | cut -d ' ' -f 1)"
if [ -f "/work/.patched" ]; then
  if [ "$(cat "/work/.patched")" != "$MARKER" ]; then
    echo "$SRC has other patches than these: $MARKER. Delete the work folder and rerun." >&2
    exit 1
  fi
else
  # Electron's patches, in Electron's order. Their changes to ANGLE's tests and docs are left out, since neither is built here.
  while read -r name; do
    [ -n "$name" ] || continue
    git apply --exclude='src/tests/*' --exclude='doc/*' "/work/electron/patches/angle/$name"
  done < "/work/electron/patches/angle/.patches"
  echo "Applied $(wc -l < "/work/electron/patches/angle/.patches") Electron patches"
  patch -p1 -s --no-backup-if-mismatch < "/scripts/musl.patch"
  # gclient writes this file. Without gclient, these are the values it would write for a standalone ANGLE checkout.
  printf '%s\n' \
    'android_ndk_version = "2@30.0.14608247"' \
    'checkout_angle_cl_deps = false' \
    'checkout_angle_dawn_deps = false' \
    'checkout_angle_internal = false' \
    'checkout_angle_mesa = false' \
    'checkout_angle_partition_alloc = false' \
    'checkout_angle_restricted_traces = false' \
    'generate_location_tags = false' > "build/config/gclient_args.gni"
  printf '%s\n' "$MARKER" > "/work/.patched"
fi

# Chromium's "unbundle" toolchain, and gn's own bootstrap below, take the compiler from these variables.
export CC="/usr/lib/llvm$LLVM/bin/clang" CXX="/usr/lib/llvm$LLVM/bin/clang++" AR="/usr/lib/llvm$LLVM/bin/llvm-ar" NM="/usr/lib/llvm$LLVM/bin/llvm-nm"
export BUILD_CC="$CC" BUILD_CXX="$CXX" BUILD_AR="$AR" BUILD_NM="$NM"
# HEADLESS_GL_MUSL is for musl.patch's __config_site change. The warning flags quiet warnings from flags and code newer than clang 21.
export CFLAGS="-DHEADLESS_GL_MUSL -Wno-unknown-warning-option -Wno-builtin-macro-redefined -Wno-deprecated-declarations"
export CXXFLAGS="$CFLAGS"

# Alpine 3.23's gn is too old for Chromium's build files, so build the gn that ANGLE's DEPS pins.
GN_REV=$(python3 -I -c "scope = {'Var': str, 'Str': str}; exec(open('DEPS').read(), scope); print(scope['deps']['buildtools/linux64']['packages'][0]['version'].split(':')[1])")
GN_DIR="/work/gn-$ARCH-$GN_REV"
if [ ! -x "$GN_DIR/out/gn" ]; then
  rm -rf "$GN_DIR"
  fetch "$GN_DIR" https://gn.googlesource.com/gn "$GN_REV"
  (cd "$GN_DIR" && python3 "build/gen.py" --no-last-commit-position --no-strip > /dev/null)
  # With --no-last-commit-position, gen.py expects this header to exist already.
  printf '%s\n' '#ifndef OUT_LAST_COMMIT_POSITION_H_' '#define OUT_LAST_COMMIT_POSITION_H_' '#define LAST_COMMIT_POSITION_NUM 0' "#define LAST_COMMIT_POSITION \"$GN_REV\"" '#endif' > "$GN_DIR/out/last_commit_position.h"
  samu -C "$GN_DIR/out" gn > /dev/null
  echo "Built gn at $GN_REV"
fi

OUT="/work/out/$ARCH"
# ANGLE's .gn runs the build's scripts with the cpython3 that DEPS downloads for glibc, so they run with Alpine's python3 instead.
"$GN_DIR/out/gn" gen "$OUT" --script-executable="/usr/bin/python3" --args="
  is_debug=false
  is_component_build=false
  is_official_build=true
  chrome_pgo_phase=0
  use_thin_lto=false
  is_cfi=false
  symbol_level=0
  strip_debug_info=true
  treat_warnings_as_errors=false
  fatal_linker_warnings=false
  is_clang=true
  clang_base_path=\"/usr/lib/llvm$LLVM\"
  clang_version=\"$LLVM\"
  clang_use_chrome_plugins=false
  custom_toolchain=\"//build/toolchain/linux/unbundle:default\"
  host_toolchain=\"//build/toolchain/linux/unbundle:default\"
  use_sysroot=false
  use_custom_libcxx=true
  use_lld=true
  enable_rust=false
  use_libpci=false
  ozone_platform_wayland=false
  angle_build_tests=false
  angle_enable_gl=true
  angle_enable_vulkan=true
  angle_enable_swiftshader=true
  angle_enable_vulkan_validation_layers=false
  angle_enable_null=false
  angle_enable_wgpu=false
  angle_enable_trace=false
  angle_enable_perfetto=false
  angle_use_wayland=false
"
start=$(date +%s)
samu -C "$OUT" "libEGL.so" "libGLESv2.so" "libvulkan.so.1"
echo "Built in $(( $(date +%s) - start )) s"

for name in "libEGL.so" "libGLESv2.so" "libvulkan.so.1"; do
  strip --strip-unneeded -o "/dist/$name" "$OUT/$name"
done

# Alpine only serves the current version of each package, so this fails once 3.23 moves to a newer Chromium. deps/ then keeps the SwiftShader it already has.
eval "SWIFTSHADER_SHA256=\$SWIFTSHADER_SHA256_$ARCH"
mkdir -p "/tmp/swiftshader"
cd "/tmp/swiftshader"
APK="chromium-swiftshader-$SWIFTSHADER_VERSION.apk"
# apk fetch takes no version, so it gets whatever 3.23 has now, and the hash only matches the version pinned here.
if apk update -q && apk fetch -q chromium-swiftshader &&
  echo "$SWIFTSHADER_SHA256  $APK" | sha256sum -c -s && apk verify -q "$APK"; then
  # An apk is a gzipped tar with extra headers, which tar warns about.
  tar -xzf "$APK" "usr/lib/chromium/libvk_swiftshader.so" "usr/lib/chromium/vk_swiftshader_icd.json" 2>/dev/null || true
  cp "usr/lib/chromium/libvk_swiftshader.so" "usr/lib/chromium/vk_swiftshader_icd.json" "/dist/"
  echo "Added SwiftShader from $APK"
else
  echo "Couldn't fetch and verify $APK, so /dist keeps the SwiftShader it has" >&2
fi

for name in "libEGL.so" "libGLESv2.so" "libvulkan.so.1" "libvk_swiftshader.so" "vk_swiftshader_icd.json"; do
  [ -f "/dist/$name" ] || continue
  chown "$(stat -c %u:%g "/dist")" "/dist/$name"
  echo "$name: $(stat -c %s "/dist/$name") bytes, needs $(readelf -d "/dist/$name" 2>/dev/null | sed -n -E 's/.*NEEDED.*\[(.*)\]/\1/p' | tr '\n' ' ')"
done
