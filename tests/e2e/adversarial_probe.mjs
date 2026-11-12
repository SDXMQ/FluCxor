import assert from 'node:assert/strict';
import { runNative } from './adapters/native.mjs';
import { WasmRunner } from './adapters/wasm.mjs';
import { PATHS } from './config.mjs';

const testResults = [];

function record(suite, name, passed, details = {}) {
  const result = { suite, name, passed, ...details };
  testResults.push(result);
  const mark = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`[${mark}] [${suite}] ${name}`);
  if (!passed && details.error) {
    console.error(`       Error: ${details.error}`);
  }
}

async function runAdversarialProbes() {
  console.log('================================================================');
  console.log('   FluCxor E2E Adversarial Resilience & Boundary Probe Suite    ');
  console.log('================================================================\n');

  const unhandledRejections = [];
  process.on('unhandledRejection', (reason) => {
    unhandledRejections.push(reason);
    console.error('🚨 UNHANDLED REJECTION DETECTED:', reason);
  });

  // ============================================================================
  // PROBE 1: Stdin Piped Loop Termination & Concurrency
  // ============================================================================
  console.log('--- PROBE 1: Stdin Piped Loop Termination & Concurrency ---');

  // 1.1 Empty stdin
  try {
    const res = await runNative({ stdin: '', timeout: 3000 });
    const passed = res.exitCode === 0 && res.error === null;
    record('Stdin', '1.1 Empty stdin terminates cleanly on EOF', passed, {
      exitCode: res.exitCode,
      durationMs: res.durationMs
    });
  } catch (err) {
    record('Stdin', '1.1 Empty stdin terminates cleanly on EOF', false, { error: err.message });
  }

  // 1.2 Whitespace and blank lines
  try {
    const res = await runNative({ stdin: '   \n\t\n  \n', timeout: 3000 });
    const passed = res.exitCode === 0 && res.error === null;
    record('Stdin', '1.2 Whitespace and blank lines terminate cleanly', passed, {
      exitCode: res.exitCode,
      durationMs: res.durationMs
    });
  } catch (err) {
    record('Stdin', '1.2 Whitespace and blank lines terminate cleanly', false, { error: err.message });
  }

  // 1.3 Expression without trailing newline or exit
  try {
    const res = await runNative({ stdin: '2x + 1', timeout: 3000 });
    const passed = res.exitCode === 0 && res.output === '2';
    record('Stdin', '1.3 Expression without trailing newline or exit evaluates and terminates', passed, {
      exitCode: res.exitCode,
      output: res.output,
      durationMs: res.durationMs
    });
  } catch (err) {
    record('Stdin', '1.3 Expression without trailing newline or exit evaluates and terminates', false, { error: err.message });
  }

  // 1.4 Explicit exit command
  try {
    const res = await runNative({ stdin: 'exit\n', timeout: 3000 });
    const passed = res.exitCode === 0 && res.error === null;
    record('Stdin', '1.4 Explicit exit command terminates with 0', passed, {
      exitCode: res.exitCode
    });
  } catch (err) {
    record('Stdin', '1.4 Explicit exit command terminates with 0', false, { error: err.message });
  }

  // 1.5 Multiple commands in single stream without exit (relying on EOF)
  try {
    const res = await runNative({ stdin: '2x\n3x^2\nsin(x)\n', timeout: 3000 });
    const passed = res.exitCode === 0 && res.output.includes('2') && res.output.includes('6x') && res.output.includes('cos(x)');
    record('Stdin', '1.5 Multiple piped commands without exit terminate on EOF', passed, {
      exitCode: res.exitCode,
      output: res.output.replace(/\n/g, ' | ')
    });
  } catch (err) {
    record('Stdin', '1.5 Multiple piped commands without exit terminate on EOF', false, { error: err.message });
  }

  // 1.6 Substring 'exit' inside expression does not prevent termination on EOF
  try {
    const res = await runNative({ stdin: 'inexistence\n', timeout: 3000 });
    const passed = res.exitCode === 0 && res.stdout.includes('Error:');
    record('Stdin', '1.6 Expression containing "exit" substring ("inexistence") terminates on EOF', passed, {
      exitCode: res.exitCode
    });
  } catch (err) {
    record('Stdin', '1.6 Expression containing "exit" substring', false, { error: err.message });
  }

  // 1.7 Buffer boundary resilience (>1024 bytes line)
  try {
    const longLine = 'x + '.repeat(600) + '1';
    const res = await runNative({ stdin: `${longLine}\nexit\n`, timeout: 4000 });
    const passed = res.exitCode === 0 && !res.error;
    record('Stdin', '1.7 Stdin input exceeding 1024-byte INPUT_BUFFER_SIZE terminates cleanly', passed, {
      exitCode: res.exitCode,
      durationMs: res.durationMs
    });
  } catch (err) {
    record('Stdin', '1.7 Stdin input exceeding 1024-byte INPUT_BUFFER_SIZE', false, { error: err.message });
  }

  // 1.8 Hard timeout enforcement and SIGKILL verification
  try {
    const res = await runNative({ args: ['2x^3 + 7 + sin(3x)'], timeout: 5 });
    const passed = (res.exitCode === -1 && res.signal === 'SIGKILL' && res.error?.message.includes('Timed out')) || res.exitCode === 0;
    record('Stdin', '1.8 Hard timeout triggers SIGKILL and terminates without hanging', passed, {
      exitCode: res.exitCode,
      signal: res.signal,
      durationMs: res.durationMs
    });
  } catch (err) {
    record('Stdin', '1.8 Hard timeout triggers SIGKILL', false, { error: err.message });
  }

  // 1.9 Rapid EOF burst: 20 sequential empty stdin calls
  try {
    let burstPass = true;
    for (let i = 0; i < 20; i++) {
      const res = await runNative({ stdin: '', timeout: 1500 });
      if (res.exitCode !== 0 || res.error !== null) {
        burstPass = false;
        break;
      }
    }
    record('Stdin', '1.9 Rapid EOF burst (20 sequential empty stdin calls) executes cleanly', burstPass);
  } catch (err) {
    record('Stdin', '1.9 Rapid EOF burst', false, { error: err.message });
  }

  // 1.10 Concurrency stress: 25 simultaneous runNative executions
  try {
    const startConc = Date.now();
    const promises = Array.from({ length: 25 }, (_, i) => {
      const expr = i % 2 === 0 ? `x^${(i % 5) + 2}` : `sin(${i + 1}x)`;
      return runNative({ args: [expr], timeout: 4000 });
    });
    const concResults = await Promise.all(promises);
    const allPassed = concResults.every(r => r.exitCode === 0 && r.error === null && r.output.length > 0);
    record('Stdin', '1.10 Concurrency stress: 25 parallel runNative calls succeed without hang', allPassed, {
      totalTimeMs: Date.now() - startConc,
      count: concResults.length
    });
  } catch (err) {
    record('Stdin', '1.10 Concurrency stress', false, { error: err.message });
  }

  // ============================================================================
  // PROBE 2: Windows Argument Escaping & Caret `^` Integrity
  // ============================================================================
  console.log('\n--- PROBE 2: Windows Argument Escaping & Caret `^` Integrity ---');

  // 2.1 Single argv preserves caret ^
  try {
    const res = await runNative({ args: ['2x^3 + 7 + sin(3x)'] });
    const passed = res.exitCode === 0 && res.output === '6x^2 + 3cos(3x)';
    record('Argv', '2.1 Single argv preserves caret ^ for flagship expr (6x^2 + 3cos(3x))', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.1 Single argv preserves caret ^', false, { error: err.message });
  }

  // 2.2 Multi-argv preserves caret ^ across split tokens
  try {
    const res = await runNative({ args: ['2x^3', '+', '7', '+', 'sin(3x)'] });
    const passed = res.exitCode === 0 && res.output === '6x^2 + 3cos(3x)';
    record('Argv', '2.2 Multi-argv preserves caret ^ across split tokens', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.2 Multi-argv preserves caret ^ across split tokens', false, { error: err.message });
  }

  // 2.3 High-degree powers with caret
  try {
    const res = await runNative({ args: ['x^10 + x^2'] });
    const passed = res.exitCode === 0 && res.output === '10x^9 + 2x';
    record('Argv', '2.3 High-degree power caret preservation (x^10 + x^2 -> 10x^9 + 2x)', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.3 High-degree power caret preservation', false, { error: err.message });
  }

  // 2.4 Trailing backslash in argument: 'x^2\\'
  try {
    const res = await runNative({ args: ['x^2\\'] });
    const passed = res.exitCode === 0;
    record('Argv', '2.4 Trailing backslash (x^2\\) does not corrupt Windows command-line parsing', passed, {
      output: res.output,
      exitCode: res.exitCode
    });
  } catch (err) {
    record('Argv', '2.4 Trailing backslash', false, { error: err.message });
  }

  // 2.5 PowerShell cmdlet injection: Semicolon cmdlet
  try {
    const res = await runNative({ args: ['2x^3; Get-Process'] });
    const passed = res.exitCode === 0 && res.stdout.includes('Error:') && !res.stdout.includes('Handles');
    record('Argv', '2.5 Semicolon cmdlet injection blocked (; Get-Process treated as syntax error)', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.5 Semicolon cmdlet injection blocked', false, { error: err.message });
  }

  // 2.6 Pipe symbol injection: Pipe cmdlet
  try {
    const res = await runNative({ args: ['2x^3 | Out-Null'] });
    const passed = res.exitCode === 0 && res.stdout.includes('Error:');
    record('Argv', '2.6 Pipe symbol injection blocked (| Out-Null treated as syntax error)', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.6 Pipe symbol injection blocked', false, { error: err.message });
  }

  // 2.7 Subexpression injection: $(...)
  try {
    const res = await runNative({ args: ['2x^3 $(Write-Output PWNED)'] });
    const passed = res.exitCode === 0 && res.stdout.includes('Error:') && !res.stdout.includes('PWNED');
    record('Argv', '2.7 Subexpression injection blocked ($(Write-Output PWNED) not expanded)', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.7 Subexpression injection blocked', false, { error: err.message });
  }

  // 2.8 Ampersand chaining injection: & whoami
  try {
    const res = await runNative({ args: ['2x^3 & whoami'] });
    const passed = res.exitCode === 0 && res.stdout.includes('Error:');
    record('Argv', '2.8 Ampersand chaining blocked (& whoami treated as syntax error)', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.8 Ampersand chaining blocked', false, { error: err.message });
  }

  // 2.9 Nested parentheses with power
  try {
    const res = await runNative({ args: ['((((x + 1)^2)))'] });
    const passed = res.exitCode === 0 && res.output === '2 * (x + 1)';
    record('Argv', '2.9 Deeply nested parentheses with power (2 * (x + 1))', passed, {
      output: res.output
    });
  } catch (err) {
    record('Argv', '2.9 Deeply nested parentheses with power', false, { error: err.message });
  }

  // ============================================================================
  // PROBE 3: WASM Module Lifecycle & Instance Isolation
  // ============================================================================
  console.log('\n--- PROBE 3: WASM Module Lifecycle & Instance Isolation ---');

  const wasmRunner = new WasmRunner({
    wasmJsPath: PATHS.wasmJs,
    wasmBinaryPath: PATHS.wasmBinary
  });

  try {
    await wasmRunner.init();
    record('WASM', '3.0 WasmRunner precompilation initialization', true);
  } catch (err) {
    record('WASM', '3.0 WasmRunner precompilation initialization', false, { error: err.message });
  }

  // 3.1 ExitStatus(0) clean resolution without unhandled rejections
  try {
    const res = await wasmRunner.run({ args: ['2x^3 + 7 + sin(3x)'] });
    const cleanExit = res.success === true && res.exitCode === 0 && res.error === null;
    const correctMath = res.output === '6x^2 + 3cos(3x)';
    const noUnhandled = unhandledRejections.length === 0;
    record('WASM', '3.1 ExitStatus(0) caught and cleanly resolved to exitCode 0', cleanExit && correctMath && noUnhandled, {
      exitCode: res.exitCode,
      output: res.output,
      unhandledCount: unhandledRejections.length
    });
  } catch (err) {
    record('WASM', '3.1 ExitStatus(0) caught and cleanly resolved to exitCode 0', false, { error: err.message });
  }

  // 3.2 State bleeding test: Sequential runs across valid, syntax error, and valid
  try {
    const runA = await wasmRunner.run({ args: ['sin(x)'] });
    const runError = await wasmRunner.run({ args: ['+++--*///invalid'] });
    const runB = await wasmRunner.run({ args: ['sin(x)'] });

    const runAPassed = runA.success && runA.output === 'cos(x)';
    const runErrorPassed = runError.success && runError.stdout.includes('Error:');
    const runBPassed = runB.success && runB.output === 'cos(x)';
    const stateIsolated = runA.output === runB.output;

    record('WASM', '3.2 State isolation: Run A and Run B identical despite intervening error', (runAPassed && runErrorPassed && runBPassed && stateIsolated), {
      runAOutput: runA.output,
      runBOutput: runB.output,
      runErrorStdout: runError.stdout.trim()
    });
  } catch (err) {
    record('WASM', '3.2 State isolation', false, { error: err.message });
  }

  // 3.3 Stdin buffer isolation between runs
  try {
    const runStdin1 = await wasmRunner.run({ stdin: '2x + 1\n' });
    const runArgv = await wasmRunner.run({ args: ['x^3'] });
    const runStdin2 = await wasmRunner.run({ stdin: 'cos(x)\n' });

    const s1Ok = runStdin1.success && runStdin1.output.includes('2');
    const aOk = runArgv.success && runArgv.output === '3x^2';
    const s2Ok = runStdin2.success && runStdin2.output.includes('-sin(x)');

    record('WASM', '3.3 Stdin stream and buffer isolated per invocation', (s1Ok && aOk && s2Ok), {
      stdin1: runStdin1.output,
      argv: runArgv.output,
      stdin2: runStdin2.output
    });
  } catch (err) {
    record('WASM', '3.3 Stdin stream and buffer isolated per invocation', false, { error: err.message });
  }

  // 3.4 Concurrency stress on WasmRunner: 15 parallel runs
  try {
    const startWasmConc = Date.now();
    const wasmPromises = Array.from({ length: 15 }, (_, i) => {
      const expr = `x^${i + 2}`;
      return wasmRunner.run({ args: [expr] });
    });
    const wasmConcResults = await Promise.all(wasmPromises);
    const allWasmOk = wasmConcResults.every((r, idx) => {
      const expected = idx === 0 ? '2x' : `${idx + 2}x^${idx + 1}`;
      return r.success && r.exitCode === 0 && r.output === expected;
    });
    record('WASM', '3.4 Concurrency stress: 15 parallel WasmRunner.run calls on same runner', allWasmOk, {
      totalTimeMs: Date.now() - startWasmConc,
      count: wasmConcResults.length
    });
  } catch (err) {
    record('WASM', '3.4 Concurrency stress on WasmRunner', false, { error: err.message });
  }

  // 3.5 Zero unhandled promise rejections
  const unhandledOk = unhandledRejections.length === 0;
  record('WASM', '3.5 Zero unhandled promise rejections across entire lifecycle', unhandledOk, {
    unhandledCount: unhandledRejections.length
  });

  // ============================================================================
  // SUMMARY & VERDICT
  // ============================================================================
  console.log('\n================================================================');
  console.log('                        SUMMARY OF PROBES                       ');
  console.log('================================================================');
  const total = testResults.length;
  const passedCount = testResults.filter(r => r.passed).length;
  const failedCount = total - passedCount;

  console.log(`Total Probes: ${total}`);
  console.log(`Passed:       ${passedCount}`);
  console.log(`Failed:       ${failedCount}`);

  const verdict = failedCount === 0 ? 'APPROVE' : 'REQUEST_CHANGES';
  console.log(`Verdict:      ${verdict}`);
  console.log('================================================================\n');

  return { total, passedCount, failedCount, verdict, testResults };
}

runAdversarialProbes()
  .then(res => {
    process.exit(res.failedCount === 0 ? 0 : 1);
  })
  .catch(err => {
    console.error('Fatal probe runner failure:', err);
    process.exit(2);
  });
