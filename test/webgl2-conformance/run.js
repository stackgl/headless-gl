'use strict'

// Runs Khronos's WebGL 2 conformance tests, which @stackgl/gl-conformance builds from Khronos's live tree, against headless-gl, each case in its own process, so a case that crashes or hangs doesn't take the rest with it.
// The results are compared with an expectations file, which names each case that isn't expected to pass and how it doesn't: fail, threw, timeout, or crash, or flaky for a case whose result varies. A case that isn't named and doesn't pass is a regression, and only a regression makes the exit code 1.
// A case that fails because headless-gl differs from browsers on purpose, as with query results, which it makes available sooner than browsers do, is a documented difference, named with an object that gives its status and the reason: { "status": "fail", "difference": "..." }. Those still run, since most of their checks pass, but they're counted apart from the failures.
// The output is TAP, with each named case marked TODO, so TAP tools count only regressions as failures.
// Cases that gl-conformance marks as needing a browser, for features Node doesn't have such as image elements, video, or ImageBitmap, don't run unless --browser is given.
//
// node test/webgl2-conformance/run.js [options] [case name prefix ...]
//   --jobs <n>             How many cases to run at once. By default, the number of CPUs.
//   --timeout <ms>         How long a case can go without a result before it times out. 10000 by default.
//   --expectations <file>  By default, expectations/<platform>-<backend>.json, if it exists, for the backend the cases use.
//   --update               Rewrites the expectations file with the results of the cases that ran.
//   --browser              Also runs the cases that need a browser.
//   --out <dir>            Writes results.json, and the TAP and stderr of each case that didn't pass, to dir.

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { cases } = require('@stackgl/gl-conformance/webgl2')
const { requestedBackend, backendsToTry } = require('../../src/javascript/backend')

const CLI = require.resolve('@stackgl/gl-conformance/webgl2-cli.js')
const ENVIRONMENT = path.join(__dirname, 'environment.js')
const STATUSES = { 0: 'pass', 1: 'fail', 2: 'threw', 3: 'timeout' }
const NOT_PASSING = ['fail', 'threw', 'timeout', 'crash', 'flaky']
// How long a case's process can take to exit after its status line, after which it's killed, and counted as a crash.
const EXIT_LIMIT = 3 * 60 * 1000

function usage (message) {
  console.error(message)
  console.error('Usage: node test/webgl2-conformance/run.js [--jobs n] [--timeout ms] [--expectations file] [--update] [--out dir] [case name prefix ...]')
  process.exit(2)
}

// The backend the cases use: the one HEADLESS_GL_BACKEND names, or for 'auto', the first that 'auto' tries here, such as SwiftShader on Linux without DISPLAY. Each backend passes different cases, so each has its own expectations.
let backend
try {
  const backends = backendsToTry(requestedBackend())
  backend = (backends.find(({ reason }) => !reason) || backends[0]).backend
} catch (error) {
  usage(error.message)
}

const options = {
  jobs: os.availableParallelism(),
  timeout: 10000,
  expectations: path.join(__dirname, 'expectations', `${process.platform}-${backend}.json`),
  update: false,
  browser: false,
  out: null,
  prefixes: []
}
const args = process.argv.slice(2)
for (let i = 0; i < args.length; i++) {
  const arg = args[i]
  if (arg === '--jobs' || arg === '--timeout') {
    options[arg.slice(2)] = Number(args[++i])
    if (!(options[arg.slice(2)] > 0)) {
      usage(`${arg} takes a positive number.`)
    }
  } else if (arg === '--expectations' || arg === '--out') {
    if (!args[i + 1]) {
      usage(`${arg} takes a path.`)
    }
    options[arg.slice(2)] = path.resolve(args[++i])
  } else if (arg === '--update') {
    options.update = true
  } else if (arg === '--browser') {
    options.browser = true
  } else if (arg.startsWith('-')) {
    usage(`Unknown option ${arg}.`)
  } else {
    options.prefixes.push(arg)
  }
}

const named = options.prefixes.length
  ? cases.filter(({ name }) => options.prefixes.some(prefix => name.startsWith(prefix)))
  : cases
if (!named.length) {
  usage('No case name starts with ' + options.prefixes.join(' or ') + '.')
}
const runnable = cases.filter(({ needsBrowser }) => options.browser || !needsBrowser)
const selected = named.filter(({ needsBrowser }) => options.browser || !needsBrowser)
const needBrowser = named.filter(({ needsBrowser }) => !options.browser && needsBrowser)

const hasExpectations = fs.existsSync(options.expectations)
const entries = hasExpectations ? JSON.parse(fs.readFileSync(options.expectations, 'utf8')) : {}
// Each named case's expected status, and the reason for each documented difference.
const expectations = {}
const differences = {}
for (const [name, entry] of Object.entries(entries)) {
  const status = typeof entry === 'object' && entry !== null ? entry.status : entry
  if (!NOT_PASSING.includes(status)) {
    usage(`${options.expectations} gives ${name} the status ${status}, which isn't one of ${NOT_PASSING.join(', ')}.`)
  }
  if (typeof entry === 'object') {
    if (typeof entry.difference !== 'string' || !entry.difference) {
      usage(`${options.expectations} gives ${name} an object without the reason for its difference.`)
    }
    differences[name] = entry.difference
  }
  expectations[name] = status
}

// TAP reads # as the start of a directive, such as TODO, so descriptions escape it.
function describe (text) {
  return String(text).replace(/\s+/g, ' ').replace(/\\/g, '\\\\').replace(/#/g, '\\#')
}

function runCase ({ name }) {
  return new Promise(resolve => {
    const start = Date.now()
    const child = spawn(process.execPath, [CLI, '--environment', ENVIRONMENT, '--timeout', String(options.timeout), name], { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    // The case's own timeout can't fire while it blocks its event loop, as a long clientWaitSync does, so a case that prints nothing for that long is killed.
    // A case that keeps printing results is still running, however long it takes in all, as on a slow renderer such as SwiftShader or Apple's software renderer.
    // Once it has printed its status line, the case is done, but its process can take much longer to exit than that, since ANGLE waits for the GPU to finish the work the case gave it. many-draw-calls draws far faster than SwiftShader renders, as nothing holds its frames back as a browser does, and on GitHub's runners its process takes 30 to 50 seconds to exit. So from then on, the process has EXIT_LIMIT to exit.
    let kill = setTimeout(() => child.kill('SIGKILL'), options.timeout * 2 + 30000)
    // When the status line came, in ms from the start, or null until it has.
    let statusMs = null
    child.stdout.on('data', data => {
      stdout += data
      if (statusMs !== null) {
        return
      }
      // The status line can begin in the chunk before, so this looks a little further back.
      if (/^# status /m.test(stdout.slice(-(data.length + 16)))) {
        statusMs = Date.now() - start
        clearTimeout(kill)
        kill = setTimeout(() => child.kill('SIGKILL'), EXIT_LIMIT)
      } else {
        kill.refresh()
      }
    })
    child.stderr.on('data', data => { stderr += data })
    child.on('close', (code, signal) => {
      clearTimeout(kill)
      const failures = [...stdout.matchAll(/^not ok \d+ (.*)$/gm)].map(match => match[1])
      resolve({
        name,
        status: (!signal && STATUSES[code]) || 'crash',
        exit: signal || code,
        statusMs,
        passed: (stdout.match(/^ok \d+/gm) || []).length,
        failed: failures.length,
        failures,
        ms: Date.now() - start,
        stdout,
        stderr
      })
    })
  })
}

const results = []
let count = 0
console.log('TAP version 13')

function report (result) {
  const expected = expectations[result.name]
  const detail = result.status === 'crash' ? `crash (${result.exit}${result.statusMs !== null ? `, ${Math.round((result.ms - result.statusMs) / 1000)} s after its status line` : ''})` : result.status
  const difference = differences[result.name]
  let line
  if (difference) {
    line = result.status === 'pass'
      ? `ok ${++count} ${result.name} # TODO documented difference, now passes`
      : `not ok ${++count} ${result.name} # TODO documented difference: ${describe(difference)}`
  } else if (result.status === 'pass') {
    line = expected ? `ok ${++count} ${result.name} # TODO expected ${expected}, now passes` : `ok ${++count} ${result.name}`
  } else if (expected) {
    line = `not ok ${++count} ${result.name} # TODO ${detail}, expected ${expected}`
  } else {
    line = `not ok ${++count} ${result.name}: ${detail}, expected to pass`
  }
  console.log(line)
  if (result.status !== 'pass' && !expected) {
    for (const failure of result.failures.slice(0, 5)) {
      console.log(`  # ${describe(failure)}`)
    }
  }
}

async function worker (queue) {
  while (queue.length) {
    const result = await runCase(queue.shift())
    results.push(result)
    report(result)
  }
}

function writeOut () {
  fs.mkdirSync(options.out, { recursive: true })
  fs.writeFileSync(path.join(options.out, 'results.json'), JSON.stringify(results.map(({ stdout, stderr, ...rest }) => rest), null, 1) + '\n')
  for (const result of results.filter(({ status }) => status !== 'pass')) {
    fs.writeFileSync(path.join(options.out, result.name + '.tap'), result.stdout)
    fs.writeFileSync(path.join(options.out, result.name + '.stderr'), result.stderr)
  }
}

function writeExpectations () {
  const ran = new Set(results.map(({ name }) => name))
  const updated = {}
  for (const [name, status] of Object.entries(expectations)) {
    // flaky and documented differences stay until they're removed by hand, and a full run drops the cases that no longer exist or need a browser.
    if ((!ran.has(name) || status === 'flaky' || differences[name]) && (options.prefixes.length || runnable.some(entry => entry.name === name))) {
      updated[name] = entries[name]
    }
  }
  for (const { name, status } of results) {
    if (status !== 'pass' && !updated[name]) {
      updated[name] = status
    }
  }
  const sorted = Object.fromEntries(Object.keys(updated).sort().map(name => [name, updated[name]]))
  fs.mkdirSync(path.dirname(options.expectations), { recursive: true })
  fs.writeFileSync(options.expectations, JSON.stringify(sorted, null, 2) + '\n')
}

function summarize (seconds) {
  // Documented differences that don't pass are counted on their own, not as failures.
  const counts = {}
  for (const { name, status } of results) {
    const kind = differences[name] && status !== 'pass' ? 'documented difference' : status
    counts[kind] = (counts[kind] || 0) + 1
  }
  const regressions = results.filter(({ name, status }) => status !== 'pass' && !expectations[name])
  const fixed = results.filter(({ name, status }) => status === 'pass' && expectations[name] && expectations[name] !== 'flaky' && !differences[name])
  const differencesPassing = results.filter(({ name, status }) => status === 'pass' && differences[name])
  const differing = results.filter(({ name, status }) => status !== 'pass' && differences[name])
  const changed = results.filter(({ name, status }) => status !== 'pass' && expectations[name] && expectations[name] !== 'flaky' && expectations[name] !== status)

  const reasons = {}
  for (const { needsBrowser } of needBrowser) {
    reasons[needsBrowser] = (reasons[needsBrowser] || 0) + 1
  }
  const lines = [
    `${results.length} cases in ${seconds} s: ` + Object.entries(counts).map(([kind, n]) => `${n} ${kind === 'documented difference' && n !== 1 ? 'documented differences' : kind}`).join(', '),
    ...(needBrowser.length ? [`${needBrowser.length} more ${needBrowser.length === 1 ? 'needs' : 'need'} a browser, so ${needBrowser.length === 1 ? 'it' : 'they'} didn't run: ` + Object.entries(reasons).map(([reason, n]) => `${n} ${reason}`).join(', ')] : []),
    hasExpectations ? `Expectations: ${path.relative(process.cwd(), options.expectations)}` : `No expectations file at ${path.relative(process.cwd(), options.expectations)}, so every case that doesn't pass is a regression.`
  ]
  if (regressions.length) {
    lines.push(`${regressions.length} ${regressions.length === 1 ? 'regression, which was' : 'regressions, which were'} expected to pass:`, ...regressions.map(({ name, status }) => `  ${name}: ${status}`))
  }
  if (fixed.length) {
    lines.push(`${fixed.length} now ${fixed.length === 1 ? 'passes, so --update would take it' : 'pass, so --update would take them'} out of the expectations:`, ...fixed.map(({ name }) => `  ${name}`))
  }
  if (changed.length) {
    lines.push(`${changed.length} still ${changed.length === 1 ? 'doesn\'t' : 'don\'t'} pass, but differently:`, ...changed.map(({ name, status }) => `  ${name}: ${status}, expected ${expectations[name]}`))
  }
  if (differing.length) {
    lines.push(`${differing.length} documented ${differing.length === 1 ? 'difference' : 'differences'}, where headless-gl differs from browsers on purpose:`, ...differing.map(({ name }) => `  ${name}: ${differences[name]}`))
  }
  if (differencesPassing.length) {
    lines.push(`${differencesPassing.length} documented ${differencesPassing.length === 1 ? 'difference now passes, so its entry' : 'differences now pass, so their entries'} can come out by hand:`, ...differencesPassing.map(({ name }) => `  ${name}`))
  }
  for (const line of lines) {
    console.log('# ' + line)
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const markdown = [
      `### WebGL 2 conformance on ${process.platform}, with ${backend}`,
      '',
      '| Result | Cases |',
      '|---|---|',
      ...Object.entries(counts).map(([status, n]) => `| ${status} | ${n} |`),
      ...(needBrowser.length ? [`| needs a browser, not run | ${needBrowser.length} |`] : []),
      '',
      `${regressions.length} regressions, ${fixed.length} newly passing, ${changed.length} failing differently.`,
      ...[['Regressions', regressions.map(({ name, status }) => `\`${name}\`: ${status}`)], ['Newly passing', fixed.concat(differencesPassing).map(({ name }) => `\`${name}\``)], ['Failing differently', changed.map(({ name, status }) => `\`${name}\`: ${status}, expected ${expectations[name]}`)], ['Documented differences', differing.map(({ name }) => `\`${name}\`: ${differences[name]}`)]]
        .filter(([, items]) => items.length)
        .flatMap(([title, items]) => ['', `**${title}**`, '', ...items.map(item => `- ${item}`)]),
      ''
    ]
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown.join('\n') + '\n')
  }
  return regressions.length
}

const start = Date.now()
const queue = selected.slice()
Promise.all(Array.from({ length: Math.min(options.jobs, queue.length) }, () => worker(queue))).then(() => {
  results.sort((a, b) => a.name.localeCompare(b.name))
  console.log(`1..${count}`)
  const regressions = summarize(Math.round((Date.now() - start) / 1000))
  if (options.out) {
    writeOut()
  }
  if (options.update) {
    writeExpectations()
    console.log(`# Wrote ${path.relative(process.cwd(), options.expectations)}`)
  }
  process.exitCode = regressions && !options.update ? 1 : 0
})
