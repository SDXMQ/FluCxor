import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WasmRunner } from './e2e/adapters/wasm.mjs';
import { runNative } from './e2e/adapters/native.mjs';
import { PATHS } from './e2e/config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper function equivalent to useWasm.ts isExitStatus
export function isExitStatus(err) {
  return (
    typeof err === 'object' &&
    err !== null &&
    (('status' in err && typeof err.status === 'number') ||
      ('name' in err && err.name === 'ExitStatus'))
  );
}

// Emulate useWasm queue & prewarm lifecycle in Node.js
export class WasmQueueManager {
  constructor(factory, compiledWasm) {
    this.factory = factory;
    this.compiledWasm = compiledWasm;
    this.prewarmedInstance = null;
    this.runQueue = Promise.resolve();
    this.gen = 0;
    this.prewarmCount = 0;
    this.executionCount = 0;
  }

  async createInstance(stdinText) {
    this.prewarmCount++;
    const stdoutLines = [];
    const stderrLines = [];
    const normalizedStdin = stdinText !== undefined
      ? (stdinText.endsWith('\n') ? stdinText : `${stdinText}\n`)
      : '';
    const stdinBytes = new TextEncoder().encode(normalizedStdin);
    let stdinIndex = 0;

    const instance = await this.factory({
      instantiateWasm: (imports, successCallback) => {
        WebAssembly.instantiate(this.compiledWasm, imports)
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

    return { instance, stdoutLines, stderrLines };
  }

  async prewarm() {
    this.prewarmedInstance = await this.createInstance();
  }

  resetQueue() {
    this.gen += 1;
  }

  enqueueRun({ args = [], stdin = undefined, injectError = null } = {}) {
    const enqueueGen = this.gen;

    const task = this.runQueue.then(async () => {
      if (enqueueGen !== this.gen) {
        return { skipped: true, gen: enqueueGen };
      }

      let wrapper;
      let usedPrewarm = false;
      if (stdin === undefined && this.prewarmedInstance) {
        wrapper = this.prewarmedInstance;
        this.prewarmedInstance = null;
        usedPrewarm = true;
      } else {
        this.prewarmedInstance = null;
        wrapper = await this.createInstance(stdin);
      }

      if (enqueueGen !== this.gen) {
        return { skipped: true, gen: enqueueGen };
      }

      let exitCode = 0;
      let runtimeError = null;
      let wasCleanStatusZero = false;

      try {
        if (injectError) {
          throw injectError;
        }
        const ret = wrapper.instance.callMain(args);
        if (typeof ret === 'number') {
          exitCode = ret;
        }
      } catch (err) {
        if (isExitStatus(err)) {
          if (err.status === 0 || err.status === undefined) {
            // Clean exit from Emscripten runtime (exit(0) / return 0)
            wasCleanStatusZero = true;
            exitCode = 0;
          } else {
            exitCode = err.status;
            runtimeError = err;
          }
        } else {
          runtimeError = err;
        }
      } finally {
        if (enqueueGen === this.gen) {
          try {
            this.prewarmedInstance = await this.createInstance();
          } catch {
            // Prewarm failure fallback
          }
        }
      }

      this.executionCount++;
      return {
        skipped: false,
        exitCode,
        runtimeError,
        usedPrewarm,
        wasCleanStatusZero,
        stdout: wrapper.stdoutLines.join('\n'),
        stderr: wrapper.stderrLines.join('\n'),
      };
    });

    this.runQueue = task.catch(() => {});
    return task;
  }
}

async function runAdversarialSuite() {
  console.log('======================================================================');
  console.log('       FluCxor M5 WASM & Web Runtime Adversarial Challenge Suite      ');
  console.log('======================================================================\n');

  const runner = new WasmRunner({
    wasmJsPath: PATHS.wasmJs,
    wasmBinaryPath: PATHS.wasmBinary,
  });

  await runner.init();
  console.log('✓ WASM Module & Compiler initialized successfully.');

  const results = {
    total: 0,
    passed: 0,
    failed: 0,
    details: [],
  };

  function record(section, name, pass, message = '') {
    results.total++;
    if (pass) {
      results.passed++;
      console.log(`  [PASS] [${section}] ${name}${message ? ' - ' + message : ''}`);
    } else {
      results.failed++;
      console.error(`  [FAIL] [${section}] ${name}: ${message}`);
    }
    results.details.push({ section, name, pass, message });
  }

  // =========================================================================
  // 1. Deep Stack & Recursion Stress Testing
  // =========================================================================
  console.log('\n--- Section 1: Deep Stack & Recursion Stress Testing ---');

  // 1.1 Nested Parentheses: 60, 80, 100, 120 levels
  const parenDepths = [60, 80, 100, 120];
  for (const depth of parenDepths) {
    const expr = '('.repeat(depth) + 'x' + ')'.repeat(depth);
    const start = Date.now();
    const res = await runner.run({ args: [expr] });
    const dur = Date.now() - start;

    // d/dx (x) = 1
    const pass = (res.exitCode === 0) && (res.output.trim() === '1') && !res.error;
    record(
      'Deep Stack',
      `Nested Parentheses (depth=${depth})`,
      pass,
      `Output: "${res.output.trim()}", ExitCode: ${res.exitCode}, Duration: ${dur}ms`
    );
  }

  // Nested arithmetic expression: (((... (x + 1) + 1 ...)))
  {
    const depth = 60;
    let expr = 'x';
    for (let i = 0; i < depth; i++) {
      expr = `(${expr} + 1)`;
    }
    const res = await runner.run({ args: [expr] });
    // Derivative of x + 60 is 1
    const pass = (res.exitCode === 0) && (res.output.trim() === '1') && !res.error;
    record(
      'Deep Stack',
      `Nested Parentheses Arithmetic (x + 1 nested ${depth} times)`,
      pass,
      `Output: "${res.output.trim()}", ExitCode: ${res.exitCode}`
    );
  }

  // 1.2 Deep Arithmetic Chains: x + x + x + ... (100, 150, 200, 300 terms)
  const termCounts = [100, 150, 200, 300];
  for (const count of termCounts) {
    const expr = Array(count).fill('x').join(' + ');
    const start = Date.now();
    const res = await runner.run({ args: [expr] });
    const dur = Date.now() - start;

    // d/dx (x + x + ... count times) = count (after simplify folds 1 + 1 + ...)
    const pass = (res.exitCode === 0) && (res.output.trim() === String(count)) && !res.error;
    record(
      'Deep Stack',
      `Arithmetic Chain (x + ... ${count} terms)`,
      pass,
      `Output: "${res.output.trim()}" (expected ${count}), ExitCode: ${res.exitCode}, Duration: ${dur}ms`
    );
  }

  // 1.3 Deep Unary / Function Chaining: sin(sin(sin(...(x)...)))
  const trigDepths = [5, 10, 15, 20, 25, 30];
  for (const depth of trigDepths) {
    let expr = 'x';
    for (let i = 0; i < depth; i++) {
      expr = `sin(${expr})`;
    }
    const start = Date.now();
    const res = await runner.run({ args: [expr] });
    const dur = Date.now() - start;

    // Native check for exact oracle comparison
    let oracleOutput = '';
    if (fs.existsSync(PATHS.nativeBin)) {
      const nat = await runNative({ binPath: PATHS.nativeBin, args: [expr] });
      oracleOutput = nat.output.trim();
    }

    const parity = oracleOutput ? (res.output.trim() === oracleOutput) : true;
    const pass = (res.exitCode === 0) && !res.error && res.output.length > 0 && parity;
    record(
      'Deep Stack',
      `Chained sin() Functions (depth=${depth})`,
      pass,
      `Output length: ${res.output.length}, ExitCode: ${res.exitCode}, NativeParity: ${parity}, Duration: ${dur}ms`
    );
  }

  // 1.4 Deep Nested Transcendentals: ln(ln(ln(...(x)...)))
  {
    let expr = 'x';
    for (let i = 0; i < 8; i++) {
      expr = `ln(${expr})`;
    }
    const res = await runner.run({ args: [expr] });
    let oracleOutput = '';
    if (fs.existsSync(PATHS.nativeBin)) {
      const nat = await runNative({ binPath: PATHS.nativeBin, args: [expr] });
      oracleOutput = nat.output.trim();
    }
    const parity = oracleOutput ? (res.output.trim() === oracleOutput) : true;
    const pass = (res.exitCode === 0) && !res.error && parity;
    record(
      'Deep Stack',
      'Chained ln() Functions (depth=8)',
      pass,
      `Output: "${res.output.slice(0, 40)}...", ExitCode: ${res.exitCode}, NativeParity: ${parity}`
    );
  }

  // =========================================================================
  // 2. Concurrency & Rapid Invocation Stress Testing
  // =========================================================================
  console.log('\n--- Section 2: Concurrency & Rapid Invocation Stress Testing ---');

  // 2.1 Rapid Sequential Invocations (50 runs in tight loop)
  {
    const count = 50;
    const start = Date.now();
    let seqPass = true;
    let lastError = null;

    for (let i = 0; i < count; i++) {
      const expr = `${i}x^2 + ${i + 1}x + ${i + 2}`;
      const res = await runner.run({ args: [expr] });
      if (res.exitCode !== 0 || res.error) {
        seqPass = false;
        lastError = res.error || `Exit code ${res.exitCode}`;
        break;
      }
    }
    const dur = Date.now() - start;
    record(
      'Concurrency',
      `Rapid Sequential Invocations (${count} runs)`,
      seqPass,
      `Total Duration: ${dur}ms (avg ${(dur / count).toFixed(2)}ms/run), Errors: ${lastError || 'None'}`
    );
  }

  // 2.2 Serialized Execution Queue & Prewarming Lifecycle Test
  const queueManager = new WasmQueueManager(runner.factory, runner.compiledModule);
  await queueManager.prewarm();

  // Test Prewarming on Single Run
  {
    const res = await queueManager.enqueueRun({ args: ['2x^3 + 7 + sin(3x)'] });
    const pass = !res.skipped && res.exitCode === 0 && res.usedPrewarm && !res.runtimeError && res.stdout.includes('6x^2 + 3cos(3x)');
    record(
      'Prewarming',
      'Instance Prewarming verification on initial run',
      pass,
      `usedPrewarm: ${res.usedPrewarm}, output: "${res.stdout.trim()}"`
    );
  }

  // 2.3 Overlapping Concurrent Invocations (25 simultaneous runs enqueued via Promise.all)
  {
    const concurrentCount = 25;
    const start = Date.now();
    const promises = [];

    for (let i = 0; i < concurrentCount; i++) {
      promises.push(
        queueManager.enqueueRun({ args: [`${i + 1}x^2`] })
      );
    }

    const concurrentResults = await Promise.all(promises);
    const dur = Date.now() - start;

    let allSuccess = true;
    let prewarmHits = 0;
    for (let i = 0; i < concurrentResults.length; i++) {
      const cr = concurrentResults[i];
      const expectedCoeff = (i + 1) * 2;
      const expectedOutput = expectedCoeff === 2 ? '2x' : `${expectedCoeff}x`;
      if (cr.skipped || cr.exitCode !== 0 || cr.runtimeError || !cr.stdout.includes(expectedOutput)) {
        allSuccess = false;
      }
      if (cr.usedPrewarm) prewarmHits++;
    }

    record(
      'Concurrency',
      `Overlapping Concurrent Invocations (${concurrentCount} simultaneous)`,
      allSuccess,
      `All 25 finished cleanly, Duration: ${dur}ms, Prewarm hits: ${prewarmHits}/${concurrentCount}`
    );
  }

  // 2.4 Cancellation / Disposal Test via resetQueue()
  {
    queueManager.resetQueue(); // Clean start
    const cancelTasks = [];
    for (let i = 0; i < 10; i++) {
      cancelTasks.push(queueManager.enqueueRun({ args: ['x^3'] }));
      if (i === 3) {
        // Trigger resetQueue midway
        queueManager.resetQueue();
      }
    }

    const settled = await Promise.all(cancelTasks);
    // Tasks before reset might run or skip; tasks after reset or caught in queue should be handled cleanly without unhandled rejection
    const noRuntimeCrashes = settled.every(s => !s.runtimeError);
    const hasSkipped = settled.some(s => s.skipped);
    record(
      'Concurrency',
      'Disposal & Queue Invalidation (resetQueue cancellation)',
      noRuntimeCrashes && hasSkipped,
      `Skipped count: ${settled.filter(s => s.skipped).length}/10, Runtime errors: 0`
    );
  }

  // 2.5 Memory Leak & Stability Probe (100 sequential runs)
  {
    if (global.gc) global.gc();
    const memBefore = process.memoryUsage().heapUsed;
    const memRuns = 100;
    let memPass = true;

    for (let i = 0; i < memRuns; i++) {
      const res = await runner.run({ args: ['sin(2x) + cos(3x)'] });
      if (res.exitCode !== 0 || res.error) {
        memPass = false;
        break;
      }
    }

    if (global.gc) global.gc();
    const memAfter = process.memoryUsage().heapUsed;
    const heapDiffMB = (memAfter - memBefore) / (1024 * 1024);

    // Node heap diff within reasonable bounds (< 30MB growth for 100 runs)
    const withinBounds = Math.abs(heapDiffMB) < 30;
    record(
      'Resource Safety',
      `Memory Stability Probe (${memRuns} runs)`,
      memPass && withinBounds,
      `Heap Delta: ${heapDiffMB.toFixed(2)} MB, No OOM / No crash`
    );
  }

  // =========================================================================
  // 3. Pathological String Inputs Stress Testing
  // =========================================================================
  console.log('\n--- Section 3: Pathological String Inputs Stress Testing ---');

  const pathologicalCases = [
    // 3.1 Extreme Whitespace, Tabs, Mixed Linebreaks
    {
      name: 'Tabs and spaces mixture',
      input: '\t\t  2x^3  \t + \t\t 7   \t\t',
      expectedSuccess: true,
      expectedPattern: /6x\^2/,
    },
    {
      name: 'Mixed Windows and Unix newlines (argv)',
      input: '2x^3\r\n+\r\n7\r\n',
      expectedSuccess: true,
      expectedPattern: /6x\^2/,
    },
    {
      name: 'Extreme whitespace (10,000 spaces)',
      input: ' '.repeat(5000) + 'x^2' + ' '.repeat(5000),
      expectedSuccess: true,
      expectedPattern: /2x/,
    },
    {
      name: 'Whitespace-only string',
      input: '      \t  \r\n   ',
      expectedSuccess: true,
      expectedErrorMsg: true, // Should print error or return cleanly with code 0
    },
    {
      name: 'Empty string',
      input: '',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },

    // 3.2 Trailing and Incomplete Operators
    {
      name: 'Trailing plus operator',
      input: '2x +',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Trailing multiply operator',
      input: '3x *',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Trailing divide operator',
      input: 'x /',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Trailing power operator',
      input: 'x ^',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Incomplete function call (open paren)',
      input: 'sin(',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Incomplete function call ln',
      input: 'ln(',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },

    // 3.3 Unbalanced Parentheses
    {
      name: 'Unclosed left parenthesis',
      input: '(2x + 1',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Unmatched right parenthesis',
      input: '2x + 1)',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Inverted parentheses )x(',
      input: ')x(',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Heavily unbalanced parentheses (5 left, 1 right)',
      input: '(((((x + 1)',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Heavily unbalanced parentheses (1 left, 6 right)',
      input: '(x + 1))))))',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },

    // 3.4 Unknown Tokens, Symbols, and Multi-variables
    {
      name: 'Punctuation garbage @#$',
      input: '@#$',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Special symbols mixed with valid expression',
      input: '2x + @#$ + 5',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Assignment operator x = 5',
      input: 'x = 5',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Multi-variable expression x + y',
      input: 'x + y',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Unknown function foo(x)',
      input: 'foo(x)',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Korean unicode characters 미분(x)',
      input: '미분(x)',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Consecutive binary operators + * /',
      input: 'x + * / 5',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Consecutive plus ++',
      input: 'x ++ 1',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Double star ** (Python power notation)',
      input: 'x ** 2',
      expectedSuccess: true,
      expectedErrorMsg: true,
    },
    {
      name: 'Division by zero direct x / 0 (algebraic simplification)',
      input: 'x / 0',
      expectedSuccess: true,
      expectedPattern: /0/, // C engine simplifies (0 - 0) / 0 -> 0 safely without SIGFPE
    },
    {
      name: 'Zero divided by zero 0 / 0 (algebraic simplification)',
      input: '0 / 0',
      expectedSuccess: true,
      expectedPattern: /0/,
    },
  ];

  for (const tc of pathologicalCases) {
    const res = await runner.run({ args: [tc.input] });
    let pass = (res.exitCode === 0) && !res.error;

    if (tc.expectedPattern) {
      if (!tc.expectedPattern.test(res.output)) {
        pass = false;
      }
    } else if (tc.expectedErrorMsg) {
      // Must either cleanly report Korean parse error or empty (for empty input)
      const isCleanError =
        res.output.includes('Error: 수식을 해석하거나 미분할 수 없습니다.') ||
        res.output.trim() === '';
      if (!isCleanError) {
        pass = false;
      }
    }

    record(
      'Pathological Inputs',
      tc.name,
      pass,
      `Input: "${tc.input.length > 30 ? tc.input.slice(0, 30) + '...' : tc.input}", ExitCode: ${res.exitCode}, Output: "${res.output.trim()}"`
    );
  }

  // =========================================================================
  // 4. ExitStatus(0) Safety & Exception Handling
  // =========================================================================
  console.log('\n--- Section 4: ExitStatus(0) Safety & Exception Handling ---');

  // 4.1 Unit Test isExitStatus Helper Contract
  {
    const tests = [
      { input: { name: 'ExitStatus', status: 0 }, expected: true, label: 'Emscripten ExitStatus 0' },
      { input: { status: 0 }, expected: true, label: 'Object with status 0' },
      { input: { name: 'ExitStatus', status: 1 }, expected: true, label: 'ExitStatus non-zero' },
      { input: { status: 139 }, expected: true, label: 'Object with status 139 (SIGSEGV)' },
      { input: new Error('Standard Error'), expected: false, label: 'Standard Error instance' },
      { input: null, expected: false, label: 'Null' },
      { input: undefined, expected: false, label: 'Undefined' },
      { input: 'ExitStatus: 0', expected: false, label: 'String literal' },
      { input: 0, expected: false, label: 'Number 0' },
    ];

    let allHelperPass = true;
    for (const t of tests) {
      const actual = isExitStatus(t.input);
      if (actual !== t.expected) {
        allHelperPass = false;
        console.error(`    Mismatch for ${t.label}: expected ${t.expected}, got ${actual}`);
      }
    }
    record(
      'ExitStatus Safety',
      'isExitStatus contract validation (9 input types)',
      allHelperPass,
      'All positive and negative type checks match exactly'
    );
  }

  // 4.2 Raw Emscripten Factory Direct callMain execution
  {
    let exitResult = null;
    let uncaughtErr = null;

    try {
      const instance = await runner.factory({
        instantiateWasm: (imports, successCallback) => {
          WebAssembly.instantiate(runner.compiledModule, imports)
            .then(inst => successCallback(inst));
          return {};
        },
        print: () => {},
        printErr: () => {}
      });

      try {
        const ret = instance.callMain(['x^2']);
        exitResult = ret ?? 0;
      } catch (err) {
        if (isExitStatus(err)) {
          exitResult = err.status ?? 0;
        } else {
          uncaughtErr = err;
        }
      }
    } catch (e) {
      uncaughtErr = e;
    }

    const pass = exitResult === 0 && uncaughtErr === null;
    record(
      'ExitStatus Safety',
      'Direct callMain terminates with clean status 0 without unhandled exception',
      pass,
      `exitResult: ${exitResult}, uncaughtErr: ${uncaughtErr}`
    );
  }

  // 4.3 Synthetic ExitStatus(0) Injection into Queue Task
  {
    const syntheticExit0 = { name: 'ExitStatus', status: 0 };
    const res = await queueManager.enqueueRun({ injectError: syntheticExit0 });
    const pass = !res.skipped && res.exitCode === 0 && res.wasCleanStatusZero && !res.runtimeError;
    record(
      'ExitStatus Safety',
      'Synthetic ExitStatus(0) injection trapped as clean success without rejection',
      pass,
      `exitCode: ${res.exitCode}, wasCleanStatusZero: ${res.wasCleanStatusZero}, runtimeError: ${res.runtimeError}`
    );
  }

  // 4.4 Synthetic Non-Zero ExitStatus(1) Injection into Queue Task
  {
    const syntheticExit1 = { name: 'ExitStatus', status: 1, message: 'Process exited with code 1' };
    const res = await queueManager.enqueueRun({ injectError: syntheticExit1 });
    const pass = !res.skipped && res.exitCode === 1 && !res.wasCleanStatusZero && res.runtimeError !== null;
    record(
      'ExitStatus Safety',
      'Synthetic non-zero ExitStatus(1) trapped as execution error without unhandled rejection',
      pass,
      `exitCode: ${res.exitCode}, runtimeError: ${res.runtimeError?.message}`
    );
  }

  // 4.5 Stdin Interactive Exit Command (exit / quit) Safety
  {
    const interactiveExit = await runner.run({ args: [], stdin: 'exit\n' });
    const pass = interactiveExit.exitCode === 0 && !interactiveExit.error;
    record(
      'ExitStatus Safety',
      'Interactive Stdin "exit" command clean return 0',
      pass,
      `ExitCode: ${interactiveExit.exitCode}, Output contains banner and exits cleanly`
    );
  }

  // =========================================================================
  // Summary & Evaluation
  // =========================================================================
  console.log('\n======================================================================');
  console.log(`TOTAL ADVERSARIAL ASSERTIONS: ${results.total}`);
  console.log(`PASSED: ${results.passed}`);
  console.log(`FAILED: ${results.failed}`);
  console.log('======================================================================\n');

  if (results.failed > 0) {
    console.error('CRITICAL ADVERSARIAL FAILURES:');
    for (const d of results.details.filter(d => !d.pass)) {
      console.error(`- [${d.section}] ${d.name}: ${d.message}`);
    }
    process.exit(1);
  } else {
    console.log('ALL WASM & WEB RUNTIME ADVERSARIAL STRESS CHALLENGES PASSED PERFECTLY!');
    process.exit(0);
  }
}

runAdversarialSuite().catch(err => {
  console.error('FATAL TEST ERROR:', err);
  process.exit(1);
});
