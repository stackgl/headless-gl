#!/bin/sh
# Builds ANGLE for musl (Alpine) in Docker and writes libEGL.so, libGLESv2.so and the SwiftShader files (libvulkan.so.1, libvk_swiftshader.so, vk_swiftshader_icd.json) to deps/linuxmusl/so (x64) and deps/linuxmusl-arm64/so (arm64).
# scripts/angle-build/build.py builds the other platforms' libraries in deps/ with Chromium's toolchain. container.sh builds the same ANGLE source, which both pin, with Alpine's toolchain instead, since Chromium's sysroot and prebuilt tools are for glibc.
# Usage: scripts/angle-musl/build.sh [x64] [arm64]    (both when none are given)
# The source, about 1.2 GB, goes in ANGLE_MUSL_WORK (default: a headless-gl-angle-musl folder in the temp folder), which reruns reuse while container.sh's revisions and musl.patch stay the same. After a change to any of them, a rerun stops and asks for a new work folder.
# A build for the other architecture runs emulated. On an M2 Pro with Docker Desktop's Rosetta option, arm64 took about 7 minutes and x64 about 30, plus a few minutes to fetch the source the first time.
# Afterwards, run node scripts/angle-assets.js with a new release tag, as for any change to deps/.
set -eu
# alpine:3.23 (3.23.8), pinned per architecture: Docker Desktop refuses to pull the multi-platform digest for a second platform.
IMAGE_X64=alpine@sha256:644c1ad8fc45cc581ab1b5ea7ec1bebc9b037fd4801ad697ca124deb3f9c9332
IMAGE_ARM64=alpine@sha256:5dda816445facf5f7282dc7689a333278834c74265ba25db2e2eb90509e3a9dd
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
work="${ANGLE_MUSL_WORK:-${TMPDIR:-/tmp}/headless-gl-angle-musl}"
mkdir -p "$work"
[ $# -gt 0 ] || set -- x64 arm64
for arch in "$@"; do
  case "$arch" in
    x64) platform=linux/amd64; image=$IMAGE_X64; dist="$repo/deps/linuxmusl/so" ;;
    arm64) platform=linux/arm64; image=$IMAGE_ARM64; dist="$repo/deps/linuxmusl-arm64/so" ;;
    *) echo "Unknown architecture $arch. Use x64 or arm64." >&2; exit 1 ;;
  esac
  mkdir -p "$dist"
  echo "Building ANGLE for musl $arch in $work"
  docker run --rm --platform "$platform" -v "$work:/work" -v "$here:/scripts:ro" -v "$dist:/dist" "$image" sh "/scripts/container.sh"
done
