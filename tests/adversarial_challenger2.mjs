import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const wasmJsPath = path.resolve('web/public/wasm/flucxor.js');
const wasmBinaryPath = path.resolve('web/public/wasm/flucxor.wasm');

console.log('=== Challenger 2 Adversarial Stress Suite (Updated) ===');
console.log('Target WASM JS:', wasmJsPath);
console.log('Target WASM Binary:', wasmBinaryPath);

if (!fs.existsSync(wasmJsPath) || !fs.existsSync(wasmBinaryPath)) {
  console.error('WASM files do not exist!');
  process.exit(1);
}

const wasmBytes = fs.readFileSync(wasmBinaryPath);
const compiledModule = await WebAssembly.compile(wasmBytes);
const imported = await import(pathToFileURL(wasmJsPath).href);
const createFlucxor = imported.default || imported;

async function executeWasm(args = [], stdin = null) {
  const stdoutLines = [];
  const stderrLines = [];
  let stdinBytes = new Uint8Array(0);
  let stdinIndex = 0;

  if (stdin !== null) {
    let inputStr = stdin.endsWith('\n') ? stdin : stdin + '\n';
    if (args.length === 0 && !inputStr.includes('exit') && !inputStr.includes('quit')) {
      inputStr += 'exit\n';
    }
    stdinBytes = new TextEncoder().encode(inputStr);
  }

  const wasmDir = path.dirname(wasmBinaryPath);
  let instance;
  try {
    instance = await createFlucxor({
      locateFile: (file, prefix) => {
        if (file.endsWith('.wasm')) return wasmBinaryPath;
        return path.resolve(prefix || wasmDir, file);
      },
      instantiateWasm: (imports, successCallback) => {
        WebAssembly.instantiate(compiledModule, imports)
          .then(inst => successCallback(inst))
          .catch(err => { stderrLines.push(err.message); });
        return {};
      },
      preRun: [
        mod => {
          if (mod.FS?.init) {
            mod.FS.init(
              () => (stdinIndex < stdinBytes.length ? stdinBytes[stdinIndex++] : null),
              null,
              null
            );
          }
        }
      ],
      print: text => stdoutLines.push(text),
      printErr: text => stderrLines.push(text)
    });
  } catch (err) {
    return {
      instantiated: false,
      crashed: true,
      error: err,
      stdout: stdoutLines.join('\n'),
      stderr: stderrLines.join('\n') || err.message,
      exitStatus: -1
    };
  }

  let exitStatus = -1;
  let uncaughtError = null;

  try {
    const ret = instance.callMain(args);
    exitStatus = (typeof ret === 'number') ? ret : 0;
  } catch (err) {
    if (err && (err.name === 'ExitStatus' || typeof err.status === 'number')) {
      exitStatus = err.status;
    } else {
      uncaughtError = err;
    }
  }

  return {
    instantiated: true,
    crashed: uncaughtError !== null,
    error: uncaughtError,
    exitStatus,
    rawStdout: stdoutLines.join('\n'),
    rawStderr: stderrLines.join('\n'),
    output: stdoutLines.join('\n').trim()
  };
}

const suiteResults = {
  nested: [],
  malformed: [],
  whitespace: [],
  stability: [],
  exitStatus: []
};

// ---------------------------------------------------------
// 1. Parser Stack Depth & Deeply Nested Expressions
// ---------------------------------------------------------
console.log('\n--- 1. Testing Deeply Nested Expressions ---');

const nestingDepths = [1, 2, 5, 10, 20, 50, 100, 200, 300, 500];
for (const depth of nestingDepths) {
  let expr = 'x';
  for (let i = 0; i < depth; i++) {
    expr = `(${expr} + 1)`;
  }
  const res = await executeWasm([expr]);
  const pass = !res.crashed && (res.exitStatus === 0);
  suiteResults.nested.push({
    test: `Left-nested depth ${depth} (len=${expr.length})`,
    pass,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output.substring(0, 60),
    error: res.error?.message
  });
  console.log(`  depth ${depth}: pass=${pass}, crashed=${res.crashed}, exitStatus=${res.exitStatus}, out=${res.output.substring(0, 40)}`);
}

for (const depth of [10, 50, 100, 200]) {
  let expr = 'x';
  for (let i = 0; i < depth; i++) {
    expr = `(1 + ${expr})`;
  }
  const res = await executeWasm([expr]);
  const pass = !res.crashed && (res.exitStatus === 0);
  suiteResults.nested.push({
    test: `Right-nested depth ${depth}`,
    pass,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output.substring(0, 60),
    error: res.error?.message
  });
  console.log(`  right-nested depth ${depth}: pass=${pass}, crashed=${res.crashed}, out=${res.output.substring(0, 40)}`);
}

for (const depth of [3, 5, 10, 20, 50]) {
  let expr = 'x';
  for (let i = 0; i < depth; i++) {
    const fn = (i % 2 === 0) ? 'sin' : 'cos';
    expr = `${fn}(${expr})`;
  }
  const res = await executeWasm([expr]);
  const pass = !res.crashed && (res.exitStatus === 0);
  suiteResults.nested.push({
    test: `Nested functions depth ${depth}`,
    pass,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output.substring(0, 60),
    error: res.error?.message
  });
  console.log(`  nested fns depth ${depth}: pass=${pass}, crashed=${res.crashed}, out=${res.output.substring(0, 40)}`);
}

for (const depth of [10, 50, 100, 200, 400]) {
  let expr = 'x';
  for (let i = 0; i < depth; i++) {
    expr = `(${expr})`;
  }
  const res = await executeWasm([expr]);
  const pass = !res.crashed && (res.exitStatus === 0);
  suiteResults.nested.push({
    test: `Parens-only depth ${depth}`,
    pass,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output,
    error: res.error?.message
  });
  console.log(`  parens-only depth ${depth}: pass=${pass}, crashed=${res.crashed}, out=${res.output}`);
}

{
  const tokensCount = 1200;
  const longExpr = Array(tokensCount).fill('1').join(' + ') + ' + x';
  const res = await executeWasm([longExpr]);
  const safe = !res.crashed && (res.exitStatus === 0);
  suiteResults.nested.push({
    test: `Token buffer overflow test (tokens > 1024)`,
    pass: safe,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output.substring(0, 60),
    error: res.error?.message
  });
  console.log(`  token count > 1024: safe=${safe}, crashed=${res.crashed}, exitStatus=${res.exitStatus}, out=${res.output.substring(0, 50)}`);
}

// ---------------------------------------------------------
// 2. Malformed / Invalid Syntax
// ---------------------------------------------------------
console.log('\n--- 2. Testing Malformed / Invalid Syntax ---');

const malformedCases = [
  '2x++3',
  'sin()',
  '(x+1',
  'x+1)',
  '+',
  '-',
  '*',
  '/',
  '^',
  '*x',
  'x*',
  'x / / 2',
  '^3',
  'x^^2',
  'sin',
  'cos',
  'ln',
  'sin+cos',
  '()',
  '(())',
  'sin(())',
  'ln()',
  '1/0',
  '0/0',
  'ln(-1)',
  'ln(0)',
  'x @ 2',
  'x $ y',
  '???',
  'x + &',
  '1.2.3',
  '..5',
  'sin(x +)',
  '(sin(x)',
  'x + 1) + 2'
];

for (const expr of malformedCases) {
  const res = await executeWasm([expr]);
  const graceful = !res.crashed && (res.exitStatus === 0);
  suiteResults.malformed.push({
    expr,
    graceful,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output,
    stderr: res.rawStderr
  });
  console.log(`  malformed [${expr}] -> graceful: ${graceful}, out: "${res.output}"`);
}

// ---------------------------------------------------------
// 3. Empty Input / Whitespace-only Input
// ---------------------------------------------------------
console.log('\n--- 3. Testing Empty / Whitespace-only Input ---');

const whitespaceCases = [
  { desc: 'empty string argv', args: [''] },
  { desc: 'single space', args: [' '] },
  { desc: 'multiple spaces', args: ['     '] },
  { desc: 'tabs and newlines', args: ['\t  \n  '] },
  { desc: 'no argv (empty args)', args: [], stdin: '\nexit\n' },
  { desc: 'spaces with valid expr', args: ['   2x^3   +   7   +   sin(  3x  )   '] }
];

for (const c of whitespaceCases) {
  const res = await executeWasm(c.args, c.stdin);
  const graceful = !res.crashed && (res.exitStatus === 0);
  suiteResults.whitespace.push({
    desc: c.desc,
    graceful,
    crashed: res.crashed,
    exitStatus: res.exitStatus,
    output: res.output
  });
  console.log(`  whitespace [${c.desc}] -> graceful: ${graceful}, out: "${res.output}"`);
}

// ---------------------------------------------------------
// 4. Repeated Sequential Invocations & Memory Stability
// ---------------------------------------------------------
console.log('\n--- 4. Testing Repeated Sequential Invocations (150 iterations) ---');

const initialMem = process.memoryUsage();
const testExprs = [
  { expr: '2x^3 + 7 + sin(3x)', expected: '6x^2 + 3cos(3x)' },
  { expr: 'x^2', expected: '2x' },
  { expr: 'sin(x)', expected: 'cos(x)' },
  { expr: 'cos(2x)', expected: '-2sin(2x)' },
  { expr: 'ln(x)', expected: '1 / x' },
  { expr: '2x++3', expected: 'Error: 수식을 해석하거나 미분할 수 없습니다.' },
  { expr: 'sin()', expected: 'Error: 수식을 해석하거나 미분할 수 없습니다.' }
];

let stabilityPassed = true;
const iterationErrors = [];

for (let i = 0; i < 140; i++) {
  const tc = testExprs[i % testExprs.length];
  const res = await executeWasm([tc.expr]);
  if (res.crashed || res.exitStatus !== 0) {
    stabilityPassed = false;
    iterationErrors.push({ i, expr: tc.expr, crashed: res.crashed, exitStatus: res.exitStatus });
  }
  if (res.output !== tc.expected) {
    stabilityPassed = false;
    iterationErrors.push({ i, expr: tc.expr, got: res.output, expected: tc.expected });
  }
  if ((i + 1) % 35 === 0) {
    const curMem = process.memoryUsage();
    console.log(`  iteration ${i + 1}/140 - RSS: ${(curMem.rss / 1024 / 1024).toFixed(2)} MB, HeapUsed: ${(curMem.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  }
}

const finalMem = process.memoryUsage();
const memDeltaMb = (finalMem.heapUsed - initialMem.heapUsed) / 1024 / 1024;
console.log(`  140 iterations complete. Errors: ${iterationErrors.length}. Heap Delta: ${memDeltaMb.toFixed(2)} MB`);

suiteResults.stability.push({
  iterations: 140,
  stabilityPassed,
  errors: iterationErrors,
  initialHeapMb: (initialMem.heapUsed / 1024 / 1024).toFixed(2),
  finalHeapMb: (finalMem.heapUsed / 1024 / 1024).toFixed(2),
  deltaMb: memDeltaMb.toFixed(2)
});

// ---------------------------------------------------------
// 5. ExitStatus Signaling
// ---------------------------------------------------------
console.log('\n--- 5. Testing ExitStatus Signaling Details ---');
{
  const resClean = await executeWasm(['x^2']);
  console.log('  Clean run exitStatus:', resClean.exitStatus, '(expected 0)');

  const resError = await executeWasm(['2x++3']);
  console.log('  Parse error run exitStatus:', resError.exitStatus, '(expected 0, handled via stdout)');

  suiteResults.exitStatus.push({
    cleanExitStatus: resClean.exitStatus,
    errorExitStatus: resError.exitStatus
  });
}

// Final Summary
console.log('\n=== SUITE SUMMARY ===');
const nestedCrashes = suiteResults.nested.filter(r => r.crashed).length;
const nestedPasses = suiteResults.nested.filter(r => r.pass).length;
const malformedCrashes = suiteResults.malformed.filter(r => r.crashed).length;
const malformedGraceful = suiteResults.malformed.filter(r => r.graceful).length;
const whitespaceCrashes = suiteResults.whitespace.filter(r => r.crashed).length;
const whitespaceGraceful = suiteResults.whitespace.filter(r => r.graceful).length;

console.log(`Deep Nesting: total=${suiteResults.nested.length}, passed=${nestedPasses}, crashes=${nestedCrashes}`);
console.log(`Malformed Syntax: total=${suiteResults.malformed.length}, graceful=${malformedGraceful}, crashes=${malformedCrashes}`);
console.log(`Whitespace: total=${suiteResults.whitespace.length}, graceful=${whitespaceGraceful}, crashes=${whitespaceCrashes}`);
console.log(`Stability: passed=${stabilityPassed}, errorCount=${iterationErrors.length}`);

const report = {
  timestamp: new Date().toISOString(),
  nestedSummary: { total: suiteResults.nested.length, passed: nestedPasses, crashes: nestedCrashes },
  malformedSummary: { total: suiteResults.malformed.length, graceful: malformedGraceful, crashes: malformedCrashes },
  whitespaceSummary: { total: suiteResults.whitespace.length, graceful: whitespaceGraceful, crashes: whitespaceCrashes },
  stabilitySummary: { iterations: 140, passed: stabilityPassed, errorCount: iterationErrors.length, heapDeltaMb: memDeltaMb.toFixed(2) },
  details: suiteResults
};

fs.writeFileSync('tests/challenger2_results.json', JSON.stringify(report, null, 2));
console.log('Results saved to tests/challenger2_results.json');
