#!/usr/bin/env python3
# Builds ANGLE's libraries for one of headless-gl's targets from source, and writes them to an output folder laid out as deps/ is, so they can replace that target's folder there.
# The source is the ANGLE that ANGLE_REV pins, with Electron's ANGLE patches from ELECTRON_REV on top, as Electron builds it.
# On Linux, SwiftShader isn't built but comes from Electron's release, as Electron built it: a SwiftShader built from the same source this way failed 4 of Khronos's uniform-default-values checks on arm64, which Electron's passes. The Vulkan loader is built.
# Windows and macOS builds don't ship SwiftShader, but the README says copying Electron's SwiftShader files next to the addon adds it, so their libGLESv2 has ANGLE's Vulkan backend too. For those targets, Electron's SwiftShader files go in a swiftshader folder next to the libraries' folder, as in deps/, where CI tests SwiftShader with them. Releases leave them out.
# The musl targets are built by scripts/angle-musl instead, with Alpine's toolchain, and Alpine's SwiftShader.
#
# Usage: python3 scripts/angle-build/build.py <fetch|build|all> <target> <work folder> <output folder>
#   fetch checks out the source, and build compiles it and writes the output folder. On Windows, the workflow installs the Windows SDK that the source asks for between the two.
#   <target> is linux-x64, linux-arm64, windows-x64, windows-arm64, darwin-x64, or darwin-arm64.
#   linux-arm64 is cross-compiled on an x64 Linux host, since Chromium's clang has no arm64 Linux build, and windows-arm64 on an x64 Windows host.
#   The work folder holds depot_tools and the ANGLE checkout, about 5 GB, which reruns reuse while ANGLE_REV, ELECTRON_REV, and no-swiftshader.patch stay the same. After a change to any of them, a rerun stops and asks for a new work folder.
#   On macOS, Xcode's Metal toolchain compiles ANGLE's internal Metal shaders. Xcode 26 and later don't include it, so install it once with xcodebuild -downloadComponent MetalToolchain.
# It prints what each library needs and exports, against the copy in deps/, in report.txt in the output folder.
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import time

# Electron 45.8.2's ANGLE: Chromium 156.0.8078.159's DEPS pin.
ANGLE_REV = '2a315502958c6e7ec3027e57f3d9b395ffa37f2a'
# Electron v45.8.2, for the patches in patches/angle, and its release, for SwiftShader.
ELECTRON_REV = '829b69e8cb3579771a0412e5ba35f46aabc55de8'
ELECTRON_VERSION = '45.8.2'
# The SwiftShader files that Linux targets take from Electron's release zip.
SWIFTSHADER_FILES = ['libvk_swiftshader.so', 'vk_swiftshader_icd.json']
# The ones the README says to copy from Electron's zip on Windows, which has them at its root.
WINDOWS_SWIFTSHADER_FILES = ['vk_swiftshader.dll', 'vk_swiftshader_icd.json', 'vulkan-1.dll']
# And on macOS, where they're in the Electron Framework's Libraries folder.
DARWIN_SWIFTSHADER_FILES = ['libvk_swiftshader.dylib', 'vk_swiftshader_icd.json']
DARWIN_SWIFTSHADER_FOLDER = 'Electron.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries/'
# depot_tools is pinned, and doesn't update itself, so a build doesn't change when depot_tools does.
DEPOT_TOOLS_REV = '3218cfc968b246bf2498fd13f707851a0b1cd408'

# The gn arguments every target has. Tests, frame capture, and the backends headless-gl doesn't use are left out.
COMMON_ARGS = {
    'is_debug': False,
    'is_component_build': False,
    'symbol_level': 0,
    'angle_build_tests': False,
    'angle_has_frame_capture': False,
    'angle_enable_null': False,
    'angle_enable_wgpu': False,
    'angle_enable_vulkan_validation_layers': False,
    # Perfetto tracing, which headless-gl doesn't use, is left out, so its source isn't fetched either.
    'angle_enable_perfetto': False,
    'treat_warnings_as_errors': False,
    # Rust's toolchain isn't fetched, and ANGLE doesn't need it.
    'enable_rust': False,
    # ANGLE's CPU decoder for ASTC textures is left out, as in Electron's build. Only the Vulkan backend uses it, for a device without ASTC, and SwiftShader has ASTC.
    'angle_has_astc_encoder': False,
}

# Each target's gn arguments, its folder in deps/, and the files it ships, as ninja names them and as deps/ has them.
TARGETS = {
    'linux-x64': {'cpu': 'x64', 'folder': 'linux/so'},
    'linux-arm64': {'cpu': 'arm64', 'folder': 'linux-arm64/so'},
    'windows-x64': {'cpu': 'x64', 'folder': 'windows/dll'},
    'windows-arm64': {'cpu': 'arm64', 'folder': 'windows-arm64/dll'},
    'darwin-x64': {'cpu': 'x64', 'folder': 'darwin/dylib'},
    'darwin-arm64': {'cpu': 'arm64', 'folder': 'darwin-arm64/dylib'},
}
# On Linux: ANGLE's OpenGL backend through GLX, for 'opengl', and through EGL, for 'opengles', and its Vulkan backend, with the Vulkan loader and SwiftShader, for 'swiftshader'.
LINUX_ARGS = {
    'angle_enable_gl': True,
    'angle_enable_gl_desktop_backend': True,
    'angle_use_x11': True,
    'angle_use_wayland': False,
    'angle_enable_vulkan': True,
    'angle_enable_swiftshader': True,
    'use_libpci': False,
    # Unwind tables are left out, as in Electron's libraries, which Chromium's official build makes. They're only for unwinding the stack, as for a backtrace, and they made libGLESv2 about 12% larger. This setting only applies on Linux.
    'exclude_unwind_tables': True,
}
LINUX_FILES = ['libEGL.so', 'libGLESv2.so', 'libvulkan.so.1', 'libvk_swiftshader.so', 'vk_swiftshader_icd.json']
# On Windows: Direct3D 11, for 'd3d11', and the Vulkan backend, for 'swiftshader' with Electron's SwiftShader files. Electron's build also has Direct3D 9, which headless-gl never asks for.
WINDOWS_ARGS = {
    'angle_enable_d3d11': True,
    'angle_enable_d3d9': False,
    'angle_enable_gl': False,
    'angle_enable_vulkan': True,
    'angle_enable_swiftshader': True,
}
WINDOWS_FILES = ['libEGL.dll', 'libGLESv2.dll']
# On macOS: Metal, for 'metal', Apple's OpenGL, for 'opengl', and the Vulkan backend, for 'swiftshader' with Electron's SwiftShader files.
DARWIN_ARGS = {
    'angle_enable_metal': True,
    'angle_enable_gl': True,
    'angle_enable_vulkan': True,
    'angle_enable_swiftshader': True,
    # The libraries' local symbols are stripped, as Chromium's official build strips them, which leaves Electron's libGLESv2 with a tenth of the symbol table, 2.2 MB smaller.
    'enable_stripping': True,
}
DARWIN_FILES = ['libEGL.dylib', 'libGLESv2.dylib']

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def log(message):
    print(f'[{time.strftime("%H:%M:%S")}] {message}', flush=True)


def run(args, cwd=None, env=None, check=True, capture=False):
    log('$ ' + ' '.join(args))
    result = subprocess.run(args, cwd=cwd, env=env, check=check, text=True,
                            stdout=subprocess.PIPE if capture else None,
                            shell=os.name == 'nt' and args[0] in ('gclient', 'gn', 'autoninja'))
    return result.stdout if capture else result.returncode


def git_fetch(folder, url, rev, sparse=None):
    """Shallow-fetches one revision of a repository into a folder, unless it's there already. sparse checks out only that path."""
    if os.path.isdir(os.path.join(folder, '.git')):
        # A rerun reuses the checkout only at the same revision. A fetch that failed partway has no HEAD, so it counts as another revision too.
        if git_head(folder) != rev:
            raise SystemExit(f'{folder} has another revision than {rev}, or an unfinished fetch. Delete the work folder and rerun.')
        return
    os.makedirs(folder, exist_ok=True)
    run(['git', '-C', folder, 'init', '-q'])
    # Git for Windows converts line endings on checkout by default, which would keep Electron's patches from applying.
    run(['git', '-C', folder, 'config', 'core.autocrlf', 'false'])
    if sparse:
        run(['git', '-C', folder, 'sparse-checkout', 'set', '--no-cone', sparse])
        run(['git', '-C', folder, 'fetch', '-q', '--depth', '1', '--filter=blob:none', url, rev])
    else:
        run(['git', '-C', folder, 'fetch', '-q', '--depth', '1', url, rev])
    run(['git', '-C', folder, '-c', 'advice.detachedHead=false', 'checkout', '-q', 'FETCH_HEAD'])


def check_electron_version():
    """Stops unless Electron's tag for ELECTRON_VERSION is at ELECTRON_REV, since the patches come from ELECTRON_REV and Linux's, Windows's, and macOS's SwiftShader from ELECTRON_VERSION's release, which have to be the same Electron."""
    tag = f'refs/tags/v{ELECTRON_VERSION}'
    output = run(['git', 'ls-remote', 'https://github.com/electron/electron', tag, tag + '^{}'], capture=True)
    refs = {ref: rev for rev, ref in (line.split('\t') for line in output.splitlines() if line)}
    # The tag is annotated, so the line ending in ^{} gives the commit it points to.
    rev = refs.get(tag + '^{}', refs.get(tag))
    if rev is None:
        raise SystemExit(f'Electron has no v{ELECTRON_VERSION} tag, which ELECTRON_VERSION names.')
    if rev != ELECTRON_REV:
        raise SystemExit(f'Electron v{ELECTRON_VERSION} is at {rev}, but ELECTRON_REV is {ELECTRON_REV}. Pin the same Electron release in both.')


def tools_env(work):
    env = dict(os.environ)
    env['PATH'] = os.path.join(work, 'depot_tools') + os.pathsep + env['PATH']
    # depot_tools stays at DEPOT_TOOLS_REV, and on Windows uses the Visual Studio that's installed rather than Google's internal one.
    env['DEPOT_TOOLS_UPDATE'] = '0'
    env['DEPOT_TOOLS_WIN_TOOLCHAIN'] = '0'
    # No metrics, which would also probe the network.
    env['DEPOT_TOOLS_METRICS'] = '0'
    return env


def fetch(target, work):
    """Checks out depot_tools, ANGLE and its DEPS, and Electron's patches, and applies those."""
    env = tools_env(work)
    tools = os.path.join(work, 'depot_tools')
    if not os.path.isdir(os.path.join(tools, '.git')):
        run(['git', 'clone', '-q', 'https://chromium.googlesource.com/chromium/tools/depot_tools.git', tools])
    elif run(['git', '-C', tools, 'cat-file', '-e', DEPOT_TOOLS_REV + '^{commit}'], check=False) != 0:
        # A clone from before DEPOT_TOOLS_REV changed doesn't have it yet.
        run(['git', '-C', tools, 'fetch', '-q', 'origin'])
    run(['git', '-C', tools, '-c', 'advice.detachedHead=false', 'checkout', '-q', DEPOT_TOOLS_REV])
    if os.name == 'nt':
        # depot_tools' self-update, which DEPOT_TOOLS_UPDATE turns off, would otherwise do this.
        run(['cmd', '/c', os.path.join(tools, 'bootstrap', 'win_tools.bat')], env=env)
    else:
        run([os.path.join(tools, 'ensure_bootstrap')], env=env)

    angle = os.path.join(work, 'angle')
    git_fetch(angle, 'https://chromium.googlesource.com/angle/angle', ANGLE_REV)
    # What scripts/bootstrap.py would write, without the DEPS that only ANGLE's tests, Perfetto, OpenCL, Dawn, Android, or Rust need, which are about two thirds of the checkout. For a cross-compile, target_cpu has the target's CPU, for which gclient's hooks also fetch its sysroot and toolchain.
    with open(os.path.join(angle, '.gclient'), 'w') as f:
        f.write('solutions = ' + json.dumps([{
            'name': '.',
            'url': 'https://chromium.googlesource.com/angle/angle.git',
            'deps_file': 'DEPS',
            'managed': False,
            'custom_deps': {'third_party/VK-GL-CTS/src': None, 'third_party/catapult': None, 'third_party/perfetto': None},
            'custom_vars': {'checkout_angle_cl_deps': False, 'checkout_angle_dawn_deps': False},
            # A hook without an action replaces DEPS's hook of that name, which downloads Rust's toolchain.
            'custom_hooks': [{'name': 'rust'}],
        }], indent=2).replace('null', 'None').replace('false', 'False').replace('true', 'True') + '\n')
        f.write(f'target_cpu = {json.dumps(sorted({"x64", TARGETS[target]["cpu"]}))}\n')
    run(['gclient', 'sync', '--no-history', '-D', '--force', '--jobs', '8'], cwd=angle, env=env)
    if target == 'linux-arm64':
        run([sys.executable, os.path.join('build', 'linux', 'sysroot_scripts', 'install-sysroot.py'), '--arch=arm64'], cwd=angle, env=env)

    electron = os.path.join(work, 'electron')
    check_electron_version()
    git_fetch(electron, 'https://github.com/electron/electron', ELECTRON_REV, '/patches/angle/')
    # The marker says which patches the checkout has, so that a rerun after a change to ELECTRON_REV or to no-swiftshader.patch stops, rather than build with the patches it applied before.
    no_swiftshader = os.path.join(ROOT, 'scripts', 'angle-build', 'no-swiftshader.patch')
    with open(no_swiftshader, 'rb') as f:
        marker = f'ANGLE {ANGLE_REV}, Electron {ELECTRON_REV}, no-swiftshader.patch {hashlib.sha256(f.read()).hexdigest()}\n'
    patched = os.path.join(work, '.patched')
    if os.path.exists(patched):
        with open(patched) as f:
            if f.read() != marker:
                raise SystemExit(f'{angle} has other patches than these: {marker.strip()}. Delete the work folder and rerun.')
    else:
        patches = os.path.join(electron, 'patches', 'angle')
        with open(os.path.join(patches, '.patches')) as f:
            names = [line.strip() for line in f if line.strip()]
        for name in names:
            # Their changes to ANGLE's tests and docs are left out, since neither is built.
            run(['git', 'apply', '--exclude=src/tests/*', '--exclude=doc/*', os.path.join(patches, name)], cwd=angle)
        log(f'Applied {len(names)} Electron patches')
        run(['git', 'apply', no_swiftshader], cwd=angle)
        with open(patched, 'w') as f:
            f.write(marker)


def git_head(folder):
    """The folder's checked-out revision, or '' when it has none, as after a fetch that failed."""
    result = subprocess.run(['git', '-C', folder, 'rev-parse', '--verify', '-q', 'HEAD'], text=True, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return result.stdout.strip() if result.returncode == 0 else ''


def gn_value(value):
    if isinstance(value, bool):
        return 'true' if value else 'false'
    if isinstance(value, int):
        return str(value)
    return json.dumps(value)


def build(target, work):
    """Generates the build with gn and compiles the target's libraries with ninja."""
    env = tools_env(work)
    angle = os.path.join(work, 'angle')
    out = os.path.join('out', target)
    args = dict(COMMON_ARGS, target_cpu=TARGETS[target]['cpu'])
    if target.startswith('linux'):
        args.update(LINUX_ARGS)
    elif target.startswith('windows'):
        args.update(WINDOWS_ARGS)
    else:
        args.update(DARWIN_ARGS)
    ninja_targets = [name for name in files_of(target) if name not in SWIFTSHADER_FILES]
    os.makedirs(os.path.join(angle, out), exist_ok=True)
    with open(os.path.join(angle, out, 'args.gn'), 'w') as f:
        f.write(''.join(f'{name} = {gn_value(value)}\n' for name, value in args.items()))
    run(['gn', 'gen', out], cwd=angle, env=env)
    start = time.time()
    run(['autoninja', '-C', out] + ninja_targets, cwd=angle, env=env)
    log(f'Compiled in {round(time.time() - start)} s')


def files_of(target):
    if target.startswith('linux'):
        return LINUX_FILES
    if target.startswith('windows'):
        return WINDOWS_FILES
    return DARWIN_FILES


def strip_tool(target, work):
    """Chromium's llvm-strip or llvm-objcopy, which handle both architectures' ELF files, or else binutils' strip for the target."""
    bin = os.path.join(work, 'angle', 'third_party', 'llvm-build', 'Release+Asserts', 'bin')
    for name in ('llvm-strip', 'llvm-objcopy'):
        if os.path.exists(os.path.join(bin, name)):
            return os.path.join(bin, name)
    return 'aarch64-linux-gnu-strip' if target == 'linux-arm64' else 'strip'


def bundle(target, work, output):
    """Copies the target's files to the output folder, as deps/ has them, stripped on Linux, and writes report.txt."""
    angle = os.path.join(work, 'angle')
    out = os.path.join(angle, 'out', target)
    folder = TARGETS[target]['folder']
    dist = os.path.join(output, *folder.split('/'))
    os.makedirs(dist, exist_ok=True)
    if target.startswith('linux'):
        electron_swiftshader(target, work, dist, SWIFTSHADER_FILES)
    else:
        electron_swiftshader(target, work, os.path.join(output, folder.split('/')[0], 'swiftshader'), WINDOWS_SWIFTSHADER_FILES if target.startswith('windows') else DARWIN_SWIFTSHADER_FILES)
    for name in files_of(target):
        if name in SWIFTSHADER_FILES:
            continue
        source = os.path.join(out, name)
        if not os.path.exists(source):
            raise SystemExit(f'The build has no {name}')
        destination = os.path.join(dist, name)
        if target.startswith('linux') and name.endswith(('.so', '.so.1')):
            tool = strip_tool(target, work)
            run([tool, '--strip-unneeded', source, destination] if tool.endswith('objcopy') else [tool, '--strip-unneeded', '-o', destination, source])
        else:
            shutil.copyfile(source, destination)
    report = describe(target, dist, os.path.join(ROOT, 'deps', *folder.split('/')))
    with open(os.path.join(output, 'report.txt'), 'w') as f:
        f.write(report)
    print(report, flush=True)


def electron_swiftshader(target, work, dist, files):
    """Copies SwiftShader's files to a folder from Electron's release zip for the target, which it downloads and checks against Electron's SHASUMS256.txt."""
    import hashlib
    import urllib.request
    import zipfile
    os_name = 'win32' if target.startswith('windows') else 'darwin' if target.startswith('darwin') else 'linux'
    folder = DARWIN_SWIFTSHADER_FOLDER if os_name == 'darwin' else ''
    name = f'electron-v{ELECTRON_VERSION}-{os_name}-{TARGETS[target]["cpu"]}.zip'
    base = f'https://github.com/electron/electron/releases/download/v{ELECTRON_VERSION}'
    zip_path = os.path.join(work, name)
    if not os.path.exists(zip_path):
        log(f'Downloading {base}/{name}')
        urllib.request.urlretrieve(f'{base}/{name}', zip_path + '.download')
        os.replace(zip_path + '.download', zip_path)
    with urllib.request.urlopen(f'{base}/SHASUMS256.txt') as response:
        sums = dict(reversed(line.split(' *', 1)) for line in response.read().decode().splitlines() if ' *' in line)
    with open(zip_path, 'rb') as f:
        actual = hashlib.sha256(f.read()).hexdigest()
    if sums.get(name) != actual:
        os.remove(zip_path)
        raise SystemExit(f'{name} has SHA-256 {actual}, but Electron\'s SHASUMS256.txt says {sums.get(name)}')
    os.makedirs(dist, exist_ok=True)
    with zipfile.ZipFile(zip_path) as archive:
        for file in files:
            with archive.open(folder + file) as source, open(os.path.join(dist, file), 'wb') as destination:
                shutil.copyfileobj(source, destination)
    log(f'Took SwiftShader from {name}')


def elf_info(path):
    """What an ELF library needs: its NEEDED libraries, the newest glibc version it asks for, and the names it exports."""
    dynamic = subprocess.run(['readelf', '-dW', path], text=True, stdout=subprocess.PIPE).stdout
    needed = re.findall(r'\(NEEDED\).*\[(.*)\]', dynamic)
    symbols = subprocess.run(['readelf', '--dyn-syms', '-W', path], text=True, stdout=subprocess.PIPE).stdout
    exported = set()
    glibc = []
    for line in symbols.splitlines():
        fields = line.split()
        if len(fields) >= 8 and fields[4] in ('GLOBAL', 'WEAK') and fields[6] != 'UND':
            exported.add(fields[7].split('@')[0])
        for version in re.findall(r'GLIBC_([0-9.]+)', line):
            glibc.append(tuple(int(part) for part in version.split('.')))
    newest = '.'.join(map(str, max(glibc))) if glibc else 'none'
    return needed, newest, exported


def describe(target, dist, shipped):
    lines = [f'ANGLE {ANGLE_REV} with Electron {ELECTRON_REV}\'s patches, for {target}', '']
    for name in files_of(target):
        built = os.path.join(dist, name)
        other = os.path.join(shipped, name)
        line = f'{name}{" (from Electron)" if name in SWIFTSHADER_FILES else ""}: {os.path.getsize(built)} bytes'
        if os.path.exists(other):
            line += f', against {os.path.getsize(other)} in deps/'
        lines.append(line)
        if target.startswith('linux') and not name.endswith('.json'):
            needed, glibc, exported = elf_info(built)
            lines.append(f'  needs {" ".join(needed)}; newest glibc {glibc}; exports {len(exported)} names')
            if os.path.exists(other):
                other_needed, other_glibc, other_exported = elf_info(other)
                lines.append(f'  deps/ needs {" ".join(other_needed)}; newest glibc {other_glibc}; exports {len(other_exported)} names')
                missing = sorted(other_exported - exported)
                extra = sorted(exported - other_exported)
                lines.append(f'  {len(missing)} names deps/ exports and this doesn\'t: {" ".join(missing[:20])}')
                lines.append(f'  {len(extra)} names this exports and deps/ doesn\'t: {" ".join(extra[:20])}')
        elif name.endswith('.json'):
            with open(built) as f:
                lines.append('  ' + f.read().strip().replace('\n', ' '))
    return '\n'.join(lines) + '\n'


def main():
    if len(sys.argv) != 5 or sys.argv[1] not in ('fetch', 'build', 'all') or sys.argv[2] not in TARGETS:
        raise SystemExit(f'Usage: python3 {sys.argv[0]} <fetch|build|all> <{"|".join(TARGETS)}> <work folder> <output folder>')
    step, target, work, output = sys.argv[1], sys.argv[2], os.path.abspath(sys.argv[3]), os.path.abspath(sys.argv[4])
    os.makedirs(work, exist_ok=True)
    log(f'{step} for {target} on {platform.system()} {platform.machine()}, in {work}')
    start = time.time()
    if step in ('fetch', 'all'):
        fetch(target, work)
        log(f'Fetched in {round(time.time() - start)} s')
    if step in ('build', 'all'):
        build(target, work)
        bundle(target, work, output)
    log(f'Done in {round(time.time() - start)} s')


if __name__ == '__main__':
    main()
