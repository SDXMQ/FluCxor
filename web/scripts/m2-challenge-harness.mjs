import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmJsPath = path.resolve(__dirname, '../public/wasm/flucxor.js');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    failedTests++;
    console.error(`  FAIL: ${message}`);
  } else {
    passedTests++;
    console.log(`  PASS: ${message}`);
  }
}

// -------------------------------------------------------------
// 1. isExitStatus Type Guard Testing
// -------------------------------------------------------------
console.log('\n--- 1. Testing isExitStatus ---');

function isExitStatus(err) {
  return (
    typeof err === 'object' &&
    err !== null &&
    (('status' in err && typeof err.status === 'number') ||
      ('name' in err && err.name === 'ExitStatus'))
  );
}

assert(isExitStatus({ status: 0 }) === true, '{ status: 0 } -> true');
assert(isExitStatus({ status: 1 }) === true, '{ status: 1 } -> true');
assert(isExitStatus({ name: 'ExitStatus', status: 0 }) === true, '{ name: "ExitStatus", status: 0 } -> true');
assert(isExitStatus({ name: 'ExitStatus' }) === true, '{ name: "ExitStatus" } -> true');
assert(isExitStatus(new Error('test')) === false, 'new Error("test") -> false');
assert(isExitStatus(null) === false, 'null -> false');
assert(isExitStatus(undefined) === false, 'undefined -> false');
assert(isExitStatus(0) === false, '0 -> false');
assert(isExitStatus('ExitStatus') === false, '"ExitStatus" string -> false');
assert(isExitStatus({ status: '0' }) === false, '{ status: "0" } -> false');
assert(isExitStatus({}) === false, '{} -> false');
assert(isExitStatus({ name: 'Error' }) === false, '{ name: "Error" } -> false');

// -------------------------------------------------------------
// 2. DemoSection Command Parsing Logic Testing
// -------------------------------------------------------------
console.log('\n--- 2. Testing DemoSection Command Parsing ---');

const DEMO_EXPR = '2x^3 + 7 + sin(3x)';

function parseCommand(rawCommand) {
  const trimmed = rawCommand.trim();
  if (!trimmed) return { type: 'NOOP' };

  if (trimmed === 'clear' || trimmed === 'cls') {
    return { type: 'CLEAR' };
  }

  if (
    trimmed === 'help' ||
    trimmed === '--help' ||
    trimmed === '-h' ||
    /^(\.\/)?flucxor\s+(--help|-h|help)$/.test(trimmed)
  ) {
    return { type: 'HELP' };
  }

  if (trimmed === 'flucxor' || trimmed === './flucxor') {
    return { type: 'USAGE' };
  }

  if (trimmed === 'run') {
    return { type: 'RUN_DEMO', expr: DEMO_EXPR };
  }

  let expr = trimmed;
  if (/^(\.\/)?flucxor(\s+|$)/.test(trimmed)) {
    expr = trimmed.replace(/^(\.\/)?flucxor\s*/, '');
  }

  if (
    (expr.startsWith('"') && expr.endsWith('"')) ||
    (expr.startsWith("'") && expr.endsWith("'"))
  ) {
    expr = expr.slice(1, -1).trim();
  }

  if (!expr) {
    return { type: 'USAGE' };
  }

  return { type: 'EXECUTE', expr, args: [expr] };
}

const commandsToTest = [
  { input: 'flucxor "2x^3 + 7"', expectedType: 'EXECUTE', expectedExpr: '2x^3 + 7' },
  { input: "flucxor 'sin(3x)'", expectedType: 'EXECUTE', expectedExpr: 'sin(3x)' },
  { input: './flucxor --help', expectedType: 'HELP' },
  { input: 'flucxor -h', expectedType: 'HELP' },
  { input: 'help', expectedType: 'HELP' },
  { input: '--help', expectedType: 'HELP' },
  { input: '-h', expectedType: 'HELP' },
  { input: './flucxor help', expectedType: 'HELP' },
  { input: 'flucxor', expectedType: 'USAGE' },
  { input: './flucxor', expectedType: 'USAGE' },
  { input: 'run', expectedType: 'RUN_DEMO', expectedExpr: DEMO_EXPR },
  { input: 'clear', expectedType: 'CLEAR' },
  { input: 'cls', expectedType: 'CLEAR' },
  { input: '', expectedType: 'NOOP' },
  { input: '   ', expectedType: 'NOOP' },
  { input: 'flucxor ""', expectedType: 'USAGE' },
  { input: 'flucxor "   "', expectedType: 'USAGE' },
  { input: '2x^3 + 7', expectedType: 'EXECUTE', expectedExpr: '2x^3 + 7' },
  { input: 'ln(x) + cos(x)', expectedType: 'EXECUTE', expectedExpr: 'ln(x) + cos(x)' },
  { input: 'flucxor 5x^2 - 4x + 1', expectedType: 'EXECUTE', expectedExpr: '5x^2 - 4x + 1' },
];

for (const tc of commandsToTest) {
  const res = parseCommand(tc.input);
  assert(res.type === tc.expectedType, `Command "${tc.input}" parses as type ${tc.expectedType}`);
  if (tc.expectedExpr !== undefined) {
    assert(res.expr === tc.expectedExpr, `Command "${tc.input}" has expr "${tc.expectedExpr}"`);
  }
}

// -------------------------------------------------------------
// 3. Real WebAssembly Execution & Differentiation Accuracy
// -------------------------------------------------------------
console.log('\n--- 3. Testing WASM Execution & Math Engine ---');

async function testWasmExecution() {
  const mod = await import(`file://${wasmJsPath}`);
  const createFlucxor = mod.default;

  const testCases = [
    { expr: '2x^3 + 7 + sin(3x)', expected: '6x^2 + 3cos(3x)' },
    { expr: '2x^3 + 7', expected: '6x^2' },
    { expr: 'sin(3x)', expected: '3cos(3x)' },
    { expr: '5x^2 - 4x + 1', expected: '10x - 4' },
    { expr: 'ln(x) + cos(x)', expected: '1 / x - sin(x)' },
  ];

  for (const tc of testCases) {
    let stdout = '';
    let stderr = '';
    const instance = await createFlucxor({
      print: (text) => { stdout += text; },
      printErr: (text) => { stderr += text; },
    });

    try {
      instance.callMain([tc.expr]);
    } catch (e) {
      // In case exit(0) is thrown
      if (isExitStatus(e) && e.status === 0) {
        // clean exit
      } else {
        throw e;
      }
    }

    const cleanStdout = stdout.trim();
    assert(cleanStdout === tc.expected, `WASM diff('${tc.expr}') => '${cleanStdout}' (expected: '${tc.expected}')`);
    assert(stderr.length === 0, `No stderr output for '${tc.expr}'`);
  }
}

// -------------------------------------------------------------
// 4. Instance Pre-warming Logic Simulation Under Sequential Runs
// -------------------------------------------------------------
console.log('\n--- 4. Testing Pre-warming Simulation Under Sequential Runs ---');

async function testPrewarmingLifecycle() {
  const mod = await import(`file://${wasmJsPath}`);
  const createFlucxor = mod.default;

  // Simulation harness mimicking useWasm hook
  let prewarmedModule = null;
  let activeGen = 0;

  async function createInstance() {
    return await createFlucxor({
      print: () => {},
      printErr: () => {},
    });
  }

  // Initial mount / init
  prewarmedModule = await createInstance();
  assert(prewarmedModule !== null, 'Initial instance successfully pre-warmed');

  let queue = Promise.resolve();

  function runSimulated(expr) {
    const enqueueGen = activeGen;
    const task = queue.then(async () => {
      if (enqueueGen !== activeGen) return;

      let instance = null;
      if (prewarmedModule) {
        instance = prewarmedModule;
        prewarmedModule = null;
      } else {
        instance = await createInstance();
      }

      let errorEncountered = null;
      try {
        instance.callMain([expr]);
      } catch (err) {
        if (isExitStatus(err) && err.status === 0) {
          // clean exit, no error
        } else {
          errorEncountered = err;
        }
      } finally {
        if (enqueueGen === activeGen) {
          try {
            prewarmedModule = await createInstance();
          } catch (e) {
            prewarmedModule = null;
          }
        }
      }

      if (errorEncountered) {
        throw errorEncountered;
      }
    });

    queue = task;
    return task;
  }

  // Run 5 sequential / chained runs
  const runs = [
    'x^2',
    'sin(x)',
    'cos(x)',
    '2x + 5',
    'ln(x)',
  ];

  let allSucceeded = true;
  for (let i = 0; i < runs.length; i++) {
    try {
      await runSimulated(runs[i]);
      assert(true, `Sequential Run #${i + 1} (${runs[i]}) succeeded without runtime exit error`);
    } catch (err) {
      allSucceeded = false;
      assert(false, `Sequential Run #${i + 1} (${runs[i]}) threw error: ${err?.message}`);
    }
  }

  assert(prewarmedModule !== null, 'After all sequential runs, pre-warmed instance is ready');

  // Verify that reusing a DEAD instance without pre-warming FAILS as expected
  console.log('\n--- 4.1 Verifying Stale Instance Failure Without Pre-warming ---');
  const deadInstance = await createInstance();
  deadInstance.callMain(['x']); // runtime exits
  let deadInstanceFailed = false;
  try {
    deadInstance.callMain(['x']);
  } catch (err) {
    deadInstanceFailed = true;
    assert(true, `Dead instance correctly fails on reuse: ${err?.message}`);
  }
  assert(deadInstanceFailed, 'Reusing terminated instance without pre-warming throws RuntimeError');
}

// -------------------------------------------------------------
// 5. Terminal ANSI Sequence Filtering & History Simulation
// -------------------------------------------------------------
console.log('\n--- 5. Testing Terminal ANSI Sequence Filtering & History ---');

function simulateTerminalInput() {
  const history = [];
  let historyIndex = 0;
  let inputBuffer = '';
  let currentDraft = '';
  const screenWrites = [];
  const commandsEmitted = [];

  const termMock = {
    write: (txt) => { screenWrites.push(txt); },
    reset: () => { screenWrites.length = 0; },
  };

  const replaceInput = (target) => {
    if (inputBuffer.length > 0) {
      termMock.write('\b \b'.repeat(inputBuffer.length));
    }
    inputBuffer = target;
    termMock.write(target);
  };

  function onData(data) {
    // 1. Up arrow
    if (data === '\x1b[A' || data === '\x1bOA') {
      if (history.length === 0) return;
      if (historyIndex === history.length) {
        currentDraft = inputBuffer;
      }
      if (historyIndex > 0) {
        historyIndex--;
        replaceInput(history[historyIndex]);
      }
      return;
    }

    // 2. Down arrow
    if (data === '\x1b[B' || data === '\x1bOB') {
      if (historyIndex < history.length) {
        historyIndex++;
        const target = historyIndex === history.length ? currentDraft : history[historyIndex];
        replaceInput(target);
      }
      return;
    }

    // 3. Other ANSI sequences (e.g. \x1b[C, \x1b[D)
    if (data.startsWith('\x1b')) {
      return; // Filtered!
    }

    // 4. Stripping embedded ANSI
    if (data.includes('\x1b')) {
      data = data.replace(/\x1b\[[0-9;?]*[a-zA-Z~]|\x1b[O-Z0-9]/g, '');
      if (!data) return;
    }

    // 5. Characters
    for (const ch of data) {
      if (ch === '\r' || ch === '\n') {
        termMock.write('\r\n');
        const cmd = inputBuffer.trim();
        inputBuffer = '';
        currentDraft = '';
        if (cmd.length > 0) {
          if (cmd !== 'clear' && cmd !== 'cls') {
            if (history.length === 0 || history[history.length - 1] !== cmd) {
              history.push(cmd);
            }
          }
          historyIndex = history.length;
          commandsEmitted.push(cmd);
        } else {
          historyIndex = history.length;
        }
      } else if (ch === '\x7f' || ch === '\b') {
        if (inputBuffer.length > 0) {
          inputBuffer = inputBuffer.slice(0, -1);
          termMock.write('\b \b');
        }
      } else if (ch === '\x03') {
        inputBuffer = '';
        currentDraft = '';
        historyIndex = history.length;
        termMock.write('^C\r\n');
      } else if (ch === '\x0c') {
        termMock.write('\x1b[2J\x1b[3J\x1b[H' + inputBuffer);
      } else if (ch >= ' ' && ch !== '\x7f') {
        inputBuffer += ch;
        termMock.write(ch);
      }
    }
  }

  // Test arrow key filtering
  screenWrites.length = 0;
  onData('\x1b[C'); // Right arrow
  onData('\x1b[D'); // Left arrow
  assert(screenWrites.length === 0, 'Horizontal arrows (\\x1b[C, \\x1b[D) do NOT leak onto screen');
  assert(inputBuffer === '', 'Horizontal arrows do not enter input buffer');

  // Type command 1: "flucxor 2x" + Enter
  for (const c of 'flucxor 2x') onData(c);
  onData('\r');
  assert(commandsEmitted.length === 1 && commandsEmitted[0] === 'flucxor 2x', 'Command 1 emitted');

  // Type command 2: "flucxor 3x" + Enter
  for (const c of 'flucxor 3x') onData(c);
  onData('\r');
  assert(commandsEmitted.length === 2 && commandsEmitted[1] === 'flucxor 3x', 'Command 2 emitted');

  // Navigate history: Up -> should show "flucxor 3x"
  onData('\x1b[A');
  assert(inputBuffer === 'flucxor 3x', 'Up arrow recalls previous command ("flucxor 3x")');

  // Up again -> should show "flucxor 2x"
  onData('\x1b[A');
  assert(inputBuffer === 'flucxor 2x', 'Up arrow again recalls first command ("flucxor 2x")');

  // Down -> should show "flucxor 3x"
  onData('\x1b[B');
  assert(inputBuffer === 'flucxor 3x', 'Down arrow moves forward ("flucxor 3x")');

  // Down again -> should restore empty draft
  onData('\x1b[B');
  assert(inputBuffer === '', 'Down arrow returns to empty draft');

  // Ctrl+C test
  for (const c of 'incomplete') onData(c);
  assert(inputBuffer === 'incomplete', 'Buffer has incomplete input');
  onData('\x03');
  assert(inputBuffer === '', 'Ctrl+C clears input buffer');
}

// -------------------------------------------------------------
// Run all async tests
// -------------------------------------------------------------
async function runAll() {
  await testWasmExecution();
  await testPrewarmingLifecycle();
  simulateTerminalInput();

  console.log('\n========================================');
  console.log(`TOTAL TESTS: ${totalTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('========================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
  process.exitCode = 0;
}

runAll().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
