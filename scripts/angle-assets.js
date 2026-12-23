// Prepares the ANGLE libraries in deps/ for the GitHub release that source builds download them from, since the npm package leaves deps/ out, or checks that src/angle.json describes them.
// Usage: node scripts/angle-assets.js <release tag> <output folder>
//        node scripts/angle-assets.js --check
// The first writes each library gzipped as <folder>-<file>.gz to the output folder, and records in src/angle.json the tag, the ANGLE and Electron revisions that scripts/angle-build/build.py and scripts/angle-musl/container.sh pin, and each library's SHA-256 hash. Electron's SwiftShader files for Windows and macOS, in deps/<platform>/swiftshader, aren't released, since only CI uses them, but their hashes are recorded too, so that --check covers them.
// Run it once deps/ has the libraries built from those pins: the ANGLE build workflow's, and the macOS ones, which are built locally. Use a new tag whenever the libraries change, and commit src/angle.json with them. The ANGLE release workflow then creates that release on master and uploads the .gz files to it.
// --check exits with 1 when src/angle.json doesn't record the pinned revisions or doesn't match deps/, as after the pins change and before deps/ has the libraries built from them. ci.yml and release.yml run it first, and test or build nothing if it fails.
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const root = path.join(__dirname, '..')
const deps = path.join(root, 'deps')
const angleJson = path.join(root, 'src', 'angle.json')

// The revisions that the build scripts pin, which they must agree on.
function pinnedSource () {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const pin = (text, file, pattern) => {
    const match = text.match(pattern)
    if (!match) {
      throw new Error(`${file} has no ${pattern}`)
    }
    return match[1]
  }
  const buildPy = read('scripts/angle-build/build.py')
  const containerSh = read('scripts/angle-musl/container.sh')
  const source = {
    angle: pin(buildPy, 'build.py', /^ANGLE_REV = '([0-9a-f]{40})'$/m),
    electron: pin(buildPy, 'build.py', /^ELECTRON_REV = '([0-9a-f]{40})'$/m),
    electronVersion: pin(buildPy, 'build.py', /^ELECTRON_VERSION = '([^']+)'$/m)
  }
  const musl = {
    angle: pin(containerSh, 'container.sh', /^ANGLE_REV=([0-9a-f]{40})$/m),
    electron: pin(containerSh, 'container.sh', /^ELECTRON_REV=([0-9a-f]{40})$/m)
  }
  if (musl.angle !== source.angle || musl.electron !== source.electron) {
    throw new Error(`scripts/angle-build/build.py pins ANGLE ${source.angle} and Electron ${source.electron}, but scripts/angle-musl/container.sh pins ANGLE ${musl.angle} and Electron ${musl.electron}.`)
  }
  return source
}

// The names of the folders or files in a folder, in order. Hidden ones, such as the .DS_Store files that macOS's Finder leaves, which aren't in the repository, are left out.
function entries (folder, directories) {
  return fs.readdirSync(folder, { withFileTypes: true })
    .filter(entry => !entry.name.startsWith('.') && (directories ? entry.isDirectory() : entry.isFile()))
    .map(entry => entry.name)
    .sort()
}

// Calls each(folder, name, data) for each library in deps/, by folder, such as linux/so, and name.
function eachLibrary (each) {
  for (const platform of entries(deps, true)) {
    for (const kind of entries(path.join(deps, platform), true)) {
      const folder = `${platform}/${kind}`
      for (const name of entries(path.join(deps, folder), false)) {
        each(folder, name, fs.readFileSync(path.join(deps, folder, name)))
      }
    }
  }
}

function hashes () {
  const libraries = {}
  eachLibrary((folder, name, data) => {
    libraries[folder] = libraries[folder] || {}
    libraries[folder][name] = crypto.createHash('sha256').update(data).digest('hex')
  })
  return libraries
}

function check () {
  const recorded = JSON.parse(fs.readFileSync(angleJson, 'utf8'))
  const errors = []
  let source = null
  try {
    source = pinnedSource()
  } catch (error) {
    errors.push(error.message)
  }
  if (source && JSON.stringify(recorded.source) !== JSON.stringify(source)) {
    const was = recorded.source ? `ANGLE ${recorded.source.angle} with Electron ${recorded.source.electronVersion}'s patches` : 'libraries that it doesn\'t say the source of'
    errors.push(`src/angle.json says deps/ has ${was}, but the build scripts pin ANGLE ${source.angle} with Electron ${source.electronVersion}'s patches. Build the pinned ANGLE with the ANGLE build workflow, and the macOS libraries locally with scripts/angle-build/build.py, put them in deps/, and run node scripts/angle-assets.js with a new release tag.`)
  }
  if (JSON.stringify(recorded.libraries) !== JSON.stringify(hashes())) {
    errors.push('src/angle.json\'s hashes don\'t match the libraries in deps/. Run node scripts/angle-assets.js with a new release tag, and commit src/angle.json with the libraries.')
  }
  for (const error of errors) {
    console.error(process.env.GITHUB_ACTIONS ? `::error::${error}` : error)
  }
  if (errors.length > 0) {
    process.exit(1)
  }
  console.log(`deps/ has ANGLE ${source.angle} with Electron ${source.electronVersion}'s patches, as src/angle.json says, which the build scripts pin.`)
}

function write (release, output) {
  const source = pinnedSource()
  fs.mkdirSync(output, { recursive: true })
  eachLibrary((folder, name, data) => {
    if (folder.split('/')[1] !== 'swiftshader') {
      fs.writeFileSync(path.join(output, `${folder.split('/')[0]}-${name}.gz`), zlib.gzipSync(data, { level: 9 }))
    }
  })
  fs.writeFileSync(angleJson, JSON.stringify({ release, source, libraries: hashes() }, null, 2) + '\n')
}

const args = process.argv.slice(2)
if (args.length === 1 && args[0] === '--check') {
  check()
} else if (args.length === 2 && !args[0].startsWith('-')) {
  write(args[0], args[1])
} else {
  console.error('Usage: node scripts/angle-assets.js <release tag> <output folder>\n       node scripts/angle-assets.js --check')
  process.exit(1)
}
