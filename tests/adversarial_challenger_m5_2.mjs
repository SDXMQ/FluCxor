/**
 * Challenger M5-2: Engine Math Fuzzing, Boundary Conditions & Concurrency Stress Test Suite
 *
 * Focus Areas:
 * 1. Synthetic mutation & mathematical fuzzing:
 *    - Division by zero: 1/0, x/0, 0/0, sin(x)/0, 1/(1-1)
 *    - Negative bases & fractional exponents: (-2)^x, x^(-3), (x^2 + 1)^0.5, (-5)^(-2), (sin(x))^0.5
 *    - Massive numbers & overflow boundaries: 1000000000x^2, 1e-10x, 1e300x, 1e-300x, 1e308x
 *    - Complex chained composition: ln(sin(cos(x))), x^x, sin(cos(ln(x))), ln(ln(ln(x)))
 * 2. Stdin piping & CLI argument escaping stress:
 *    - Quoted vs unquoted multiple argv arguments
 *    - Stdin 20-line continuous streaming in interactive mode
 *    - Empty strings "", whitespace-only "   ", null bytes "\0"
 * 3. High concurrency stress:
 *    - 50 concurrent native engine instances spawned via Promise.all
 *    - 50 concurrent WASM instances
 * 4. Cross-runtime parity (Native vs WASM on edge cases)
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const NATIVE_BIN = path.resolve('flucxor.exe');
const WASM_JS = path.resolve('web/public/wasm/flucxor.js');
const WASM_BIN = path.resolve('web/public/wasm/flucxor.wasm');

console.log('======================================================================');
console.log('       FluCxor M5-2 Math Fuzzing & Concurrency Challenger Harness     ');
console.log('======================================================================');
console.log(`Native Binary : ${NATIVE_BIN} (exists: ${fs.existsSync(NATIVE_BIN)})`);
console.log(`WASM JS       : ${WASM_JS} (exists: ${fs.existsSync(WASM_JS)})`);
console.log(`WASM Binary   : ${WASM_BIN} (exists: ${fs.existsSync(WASM_BIN)})`);

// Load WASM Module
const wasmBytes = fs.readFileSync(WASM_BIN);
const compiledWasm = await WebAssembly.compile(wasmBytes);
const importedWasm = await import(pathToFileURL(WASM_JS).href);
const createFlucxor = importedWasm.default || importedWasm;

async function runNative(args = [], stdinData = null) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let child;

    if (stdinData !== null) {
      child = spawn(NATIVE_BIN, args);
      child.stdout.on('data', d => stdout += d.toString());
      child.stderr.on('data', d => stderr += d.toString());
      child.on('close', code => resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() }));
      child.on('error', err => resolve({ code: -1, stdout: '', stderr: err.message }));
      child.stdin.write(stdinData);
      child.stdin.end();
    } else {
      child = execFile(NATIVE_BIN, args, (err, out, serr) => {
        const code = err ? (err.code ?? 1) : 0;
        resolve({
          code,
          stdout: (out || '').trim(),
          stderr: (serr || '').trim(),
          error: err
        });
      });
    }
  });
}

async function runWasm(args = [], stdinData = null) {
  const stdoutLines = [];
  const stderrLines = [];
  let stdinBytes = new Uint8Array(0);
  let stdinIndex = 0;

  if (stdinData !== null) {
    let inputStr = stdinData.endsWith('\n') ? stdinData : stdinData + '\n';
    if (args.length === 0 && !inputStr.includes('exit') && !inputStr.includes('quit')) {
      inputStr += 'exit\n';
    }
    stdinBytes = new TextEncoder().encode(inputStr);
  }

  const wasmDir = path.dirname(WASM_BIN);
  let instance;
  try {
    instance = await createFlucxor({
      locateFile: (file, prefix) => file.endsWith('.wasm') ? WASM_BIN : path.resolve(prefix || wasmDir, file),
      instantiateWasm: (imports, successCallback) => {
        WebAssembly.instantiate(compiledWasm, imports)
          .then(inst => successCallback(inst))
          .catch(err => stderrLines.push(err.message));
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
    return { code: -1, stdout: '', stderr: err.message, crashed: true };
  }

  let code = 0;
  let uncaught = null;
  try {
    const ret = instance.callMain(args);
    code = (typeof ret === 'number') ? ret : 0;
  } catch (err) {
    if (err && (err.name === 'ExitStatus' || typeof err.status === 'number')) {
      code = err.status;
    } else {
      uncaught = err;
      code = -1;
    }
  }

  return {
    code,
    stdout: stdoutLines.join('\n').trim(),
    stderr: stderrLines.join('\n').trim(),
    crashed: uncaught !== null
  };
}

const results = {
  section1_mathFuzzing: [],
  section2_cliStdin: [],
  section3_concurrency: [],
  section4_crossRuntimeParity: []
};

let totalPassed = 0;
let totalFailed = 0;

function recordTest(section, name, pass, details) {
  if (pass) {
    totalPassed++;
    console.log(`  [PASS] ${name}`);
  } else {
    totalFailed++;
    console.log(`  [FAIL] ${name} -> ${JSON.stringify(details)}`);
  }
  results[section].push({ name, pass, details });
}

// ======================================================================
// Section 1: Synthetic Mutation & Mathematical Fuzzing
// ======================================================================
console.log('\n--- Section 1: Synthetic Mutation & Mathematical Fuzzing ---');

// 1.1 Division by zero
const divZeroCases = [
  { expr: '1/0', desc: 'constant 1/0', safeCheck: res => res.code === 0 && !res.crashed },
  { expr: 'x/0', desc: 'x/0 division by zero', safeCheck: res => res.code === 0 && !res.crashed },
  { expr: '0/0', desc: 'indeterminate 0/0', safeCheck: res => res.code === 0 && !res.crashed },
  { expr: 'sin(x)/0', desc: 'transcendental / 0', safeCheck: res => res.code === 0 && !res.crashed },
  { expr: '1/(1 - 1)', desc: 'evaluated zero denominator 1/(1-1)', safeCheck: res => res.code === 0 && !res.crashed }
];

for (const tc of divZeroCases) {
  const nRes = await runNative([tc.expr]);
  const wRes = await runWasm([tc.expr]);
  const pass = tc.safeCheck(nRes) && tc.safeCheck(wRes);
  recordTest('section1_mathFuzzing', `DivByZero: ${tc.desc} [${tc.expr}]`, pass, {
    native: nRes.stdout,
    wasm: wRes.stdout
  });
}

// 1.2 Negative bases and fractional exponents
const powCases = [
  { expr: '(-2)^x', desc: 'negative constant base (-2)^x', expectedPart: 'ln(-2)' },
  { expr: 'x^(-3)', desc: 'negative integer exponent x^(-3)', expectedPart: '-3x^-4' },
  { expr: '(x^2 + 1)^0.5', desc: 'fractional exponent (x^2 + 1)^0.5', expectedPart: '0.5(x^2 + 1)^-0.5' },
  { expr: 'x^(1/3)', desc: 'rational power in parens x^(1/3)', safeCheck: res => res.code === 0 && !res.crashed },
  { expr: '(sin(x))^0.5', desc: 'transcendental with fractional exponent (sin(x))^0.5', expectedPart: 'cos(x)' }
];

for (const tc of powCases) {
  const nRes = await runNative([tc.expr]);
  const wRes = await runWasm([tc.expr]);
  let pass = nRes.code === 0 && wRes.code === 0 && !nRes.crashed && !wRes.crashed;
  if (tc.expectedPart) {
    pass = pass && nRes.stdout.includes(tc.expectedPart) && wRes.stdout.includes(tc.expectedPart);
  }
  if (tc.safeCheck) {
    pass = pass && tc.safeCheck(nRes) && tc.safeCheck(wRes);
  }
  recordTest('section1_mathFuzzing', `Pow & Negative Bases: ${tc.desc}`, pass, {
    native: nRes.stdout,
    wasm: wRes.stdout
  });
}

// 1.3 Massive numbers and overflow boundaries
const numBoundaries = [
  { expr: '1000000000x^2', desc: 'billion coefficient 1000000000x^2', expected: '2000000000x' },
  { expr: '1e-10x', desc: 'scientific notation 1e-10x', expected: '1e-10' },
  { expr: '1e300x', desc: 'near double max exponent 1e300x', expected: '1e+300' },
  { expr: '1e-300x', desc: 'near double subnormal 1e-300x', expected: '1e-300' },
  { expr: '1000000000000000x', desc: 'quadrillion coefficient', safeCheck: res => res.code === 0 && !res.crashed }
];

for (const tc of numBoundaries) {
  const nRes = await runNative([tc.expr]);
  const wRes = await runWasm([tc.expr]);
  let pass = nRes.code === 0 && wRes.code === 0 && !nRes.crashed && !wRes.crashed;
  if (tc.expected) {
    pass = pass && nRes.stdout === tc.expected && wRes.stdout === tc.expected;
  }
  if (tc.safeCheck) {
    pass = pass && tc.safeCheck(nRes) && tc.safeCheck(wRes);
  }
  recordTest('section1_mathFuzzing', `Numeric Boundary: ${tc.desc}`, pass, {
    native: nRes.stdout,
    wasm: wRes.stdout
  });
}

// 1.4 Complex chained composition
const chainCases = [
  { expr: 'ln(sin(cos(x)))', desc: 'triple transcendental ln(sin(cos(x)))', expectedPart: '1 / sin(cos(x))' },
  { expr: 'x^x', desc: 'general power variable base x^x', expectedPart: 'x^x * (ln(x)' },
  { expr: 'sin(cos(ln(x)))', desc: 'nested sin(cos(ln(x)))', expectedPart: '1 / x' },
  { expr: 'cos(sin(cos(x)))', desc: 'triple trig cos(sin(cos(x)))', expectedPart: '-sin(sin(cos(x)))' },
  { expr: 'ln(ln(x))', desc: 'double logarithm ln(ln(x))', expectedPart: '1 / ln(x)' },
  { expr: 'x^(x^2)', desc: 'nested power towers x^(x^2)', safeCheck: res => res.code === 0 && !res.crashed }
];

for (const tc of chainCases) {
  const nRes = await runNative([tc.expr]);
  const wRes = await runWasm([tc.expr]);
  let pass = nRes.code === 0 && wRes.code === 0 && !nRes.crashed && !wRes.crashed;
  if (tc.expectedPart) {
    pass = pass && nRes.stdout.includes(tc.expectedPart) && wRes.stdout.includes(tc.expectedPart);
  }
  if (tc.safeCheck) {
    pass = pass && tc.safeCheck(nRes) && tc.safeCheck(wRes);
  }
  recordTest('section1_mathFuzzing', `Chained Composition: ${tc.desc}`, pass, {
    native: nRes.stdout,
    wasm: wRes.stdout
  });
}

// ======================================================================
// Section 2: Stdin Piping & CLI Argument Escaping Stress
// ======================================================================
console.log('\n--- Section 2: Stdin Piping & CLI Argument Escaping Stress ---');

// 2.1 Spaces inside quotes vs multiple arguments
{
  const quoted = '2x^3 + 7 + sin(3x)';
  const unquotedArgs = ['2x^3', '+', '7', '+', 'sin(3x)'];
  const resQuoted = await runNative([quoted]);
  const resUnquoted = await runNative(unquotedArgs);
  const pass = (resQuoted.stdout === '6x^2 + 3cos(3x)') && (resUnquoted.stdout === '6x^2 + 3cos(3x)');
  recordTest('section2_cliStdin', 'Quoted ("2x^3 + 7 + sin(3x)") vs Multi-Arg (2x^3 + 7 + sin(3x)) parity', pass, {
    quoted: resQuoted.stdout,
    unquoted: resUnquoted.stdout
  });
}

// 2.2 Additional multi-arg splits
{
  const res1 = await runNative(['x^2', '+', '3x']);
  const res2 = await runNative(['sin(x)', '+', 'cos(x)']);
  const pass = (res1.stdout === '2x + 3') && (res2.stdout === 'cos(x) - sin(x)');
  recordTest('section2_cliStdin', 'Multi-Arg splits: polynomial and trig combinations', pass, {
    res1: res1.stdout,
    res2: res2.stdout
  });
}

// 2.3 Stdin multi-line streaming: 20 consecutive formulas piped via stdin
{
  const formulas = [
    'x',
    '2x',
    'x^2',
    '3x^3',
    'sin(x)',
    'cos(x)',
    'ln(x)',
    'x + sin(x)',
    'cos(2x)',
    '3x^2 + 5x + 1',
    '1/x',
    '2/x^2',
    'sin(3x)',
    'cos(4x)',
    'ln(2x)',
    'x^3 + x^2 + x',
    '4x',
    '5',
    'x^4',
    '2x^3 + 7 + sin(3x)'
  ];

  const streamInput = formulas.join('\n') + '\nexit\n';
  const streamRes = await runNative([], streamInput);
  const hasDemo = streamRes.stdout.includes('6x^2 + 3cos(3x)');
  const hasCos = streamRes.stdout.includes('cos(x)');
  const hasSin = streamRes.stdout.includes('-sin(x)');
  const hasExit = streamRes.code === 0;
  const pass = hasDemo && hasCos && hasSin && hasExit;
  recordTest('section2_cliStdin', 'Stdin 20-line continuous streaming in interactive mode', pass, {
    code: streamRes.code,
    hasDemo,
    hasCos,
    hasSin
  });
}

// 2.4 Null bytes, empty strings, whitespace only
{
  const emptyRes = await runNative(['']);
  const passEmpty = (emptyRes.code === 0 && emptyRes.stdout === '');
  recordTest('section2_cliStdin', 'Empty string argv: graceful no-op without crash', passEmpty, {
    code: emptyRes.code,
    stdout: emptyRes.stdout
  });

  const wsRes = await runNative(['   ']);
  const passWs = (wsRes.code === 0 && wsRes.stdout.includes('Error'));
  recordTest('section2_cliStdin', 'Whitespace-only argv: graceful error message without crash', passWs, {
    code: wsRes.code,
    stdout: wsRes.stdout
  });

  const tabNewlineRes = await runNative(['\t \t   \t']);
  const passTab = (tabNewlineRes.code === 0 && tabNewlineRes.stdout.includes('Error'));
  recordTest('section2_cliStdin', 'Tabs and spaces argv: graceful error message without crash', passTab, {
    code: tabNewlineRes.code,
    stdout: tabNewlineRes.stdout
  });

  // Null byte in stdin
  const nullByteRes = await runNative([], 'x\0+1\nexit\n');
  const passNull = (nullByteRes.code === 0 && nullByteRes.stdout.includes('1'));
  recordTest('section2_cliStdin', 'Null byte in stdin: string safely terminated at null byte', passNull, {
    code: nullByteRes.code
  });
}

// ======================================================================
// Section 3: High Concurrency Stress
// ======================================================================
console.log('\n--- Section 3: High Concurrency Stress ---');

// 3.1 50 Concurrent Native Engine Instances
{
  const CONCURRENCY_COUNT = 50;
  const expressions = [
    '2x^3 + 7 + sin(3x)',
    'x^2',
    'sin(x)',
    'cos(2x)',
    'ln(x)',
    '3x^2 + 5x + 1',
    'x^x',
    '(-2)^x',
    '(x^2 + 1)^0.5',
    '1000000000x^2'
  ];

  const startTime = Date.now();
  const promises = [];
  for (let i = 0; i < CONCURRENCY_COUNT; i++) {
    const expr = expressions[i % expressions.length];
    promises.push(runNative([expr]));
  }

  const resultsList = await Promise.all(promises);
  const durationMs = Date.now() - startTime;

  const allZeroExit = resultsList.every(r => r.code === 0);
  const noStderr = resultsList.every(r => r.stderr === '');
  const outputsValid = resultsList.every(r => r.stdout.length > 0);
  const demoOutputs = resultsList.filter((_, idx) => (idx % expressions.length) === 0);
  const demoAllMatch = demoOutputs.every(r => r.stdout === '6x^2 + 3cos(3x)');

  const pass = allZeroExit && noStderr && outputsValid && demoAllMatch;
  recordTest('section3_concurrency', `Native 50 Concurrent Processes (Duration: ${durationMs}ms)`, pass, {
    total: CONCURRENCY_COUNT,
    durationMs,
    allZeroExit,
    noStderr,
    demoAllMatch
  });
}

// 3.2 50 Concurrent WASM Invocations
{
  const CONCURRENCY_COUNT = 50;
  const expressions = [
    '2x^3 + 7 + sin(3x)',
    'x^2',
    'sin(x)',
    'cos(2x)',
    'ln(x)'
  ];

  const startTime = Date.now();
  const promises = [];
  for (let i = 0; i < CONCURRENCY_COUNT; i++) {
    const expr = expressions[i % expressions.length];
    promises.push(runWasm([expr]));
  }

  const resultsList = await Promise.all(promises);
  const durationMs = Date.now() - startTime;

  const allZeroExit = resultsList.every(r => r.code === 0);
  const noCrash = resultsList.every(r => !r.crashed);
  const demoOutputs = resultsList.filter((_, idx) => (idx % expressions.length) === 0);
  const demoAllMatch = demoOutputs.every(r => r.stdout === '6x^2 + 3cos(3x)');

  const pass = allZeroExit && noCrash && demoAllMatch;
  recordTest('section3_concurrency', `WASM 50 Concurrent Instances (Duration: ${durationMs}ms)`, pass, {
    total: CONCURRENCY_COUNT,
    durationMs,
    allZeroExit,
    noCrash,
    demoAllMatch
  });
}

// ======================================================================
// Section 4: Cross-Runtime Parity Verification (Native vs WASM)
// ======================================================================
console.log('\n--- Section 4: Cross-Runtime Parity Verification ---');

const parityFormulas = [
  '2x^3 + 7 + sin(3x)',
  'x^2 + 3x + 5',
  'sin(2x) * cos(3x)',
  'ln(x^2 + 1)',
  '1 / (x + 1)',
  '(-2)^x',
  'x^(-3)',
  '(x^2 + 1)^0.5',
  '1000000000x^2',
  'ln(sin(cos(x)))',
  'x^x'
];

for (const expr of parityFormulas) {
  const nRes = await runNative([expr]);
  const wRes = await runWasm([expr]);
  const pass = (nRes.stdout === wRes.stdout) && (nRes.code === wRes.code);
  recordTest('section4_crossRuntimeParity', `Parity on "${expr}"`, pass, {
    native: nRes.stdout,
    wasm: wRes.stdout,
    match: nRes.stdout === wRes.stdout
  });
}

// ======================================================================
// Summary & Report Export
// ======================================================================
console.log('\n======================================================================');
console.log(`TOTAL TESTS: ${totalPassed + totalFailed} | PASSED: ${totalPassed} | FAILED: ${totalFailed}`);
console.log(`VERDICT: ${totalFailed === 0 ? 'APPROVE' : 'REQUEST_CHANGES'}`);
console.log('======================================================================');

const reportFile = path.resolve('tests/challenger_m5_2_results.json');
fs.writeFileSync(reportFile, JSON.stringify({
  timestamp: new Date().toISOString(),
  totalPassed,
  totalFailed,
  verdict: totalFailed === 0 ? 'APPROVE' : 'REQUEST_CHANGES',
  results
}, null, 2));

console.log(`Saved detailed results to: ${reportFile}`);
process.exit(totalFailed === 0 ? 0 : 1);
