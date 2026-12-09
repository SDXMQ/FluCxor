import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { assertMathResult } from './assertions/math_assert.mjs';
import { runNative, extractNativeResult } from './adapters/native.mjs';
import { runSingleNativeCase } from './suites/native.test.mjs';
import { PATHS, TIMEOUTS } from './config.mjs';

const results = [];

function check(title, fn) {
  try {
    const outcome = fn();
    if (outcome instanceof Promise) {
      return outcome
        .then(() => {
          results.push({ title, pass: true });
          console.log(`  PASS: ${title}`);
        })
        .catch(err => {
          results.push({ title, pass: false, error: err.message });
          console.error(`  FAIL: ${title}\n        -> ${err.message}`);
        });
    }
    results.push({ title, pass: true });
    console.log(`  PASS: ${title}`);
  } catch (err) {
    results.push({ title, pass: false, error: err.message });
    console.error(`  FAIL: ${title}\n        -> ${err.message}`);
  }
}

async function runBattery() {
  console.log('=== Empirical Challenger Stress Test Battery ===\n');

  // --- SECTION 1: Mutation Testing of Assertions ---
  console.log('[1. Mutation Testing: Mathematical Assertions]');

  check('assertMathResult catches exact derivative mismatch', () => {
    const res = assertMathResult('2x', '3x');
    if (res.pass !== false) throw new Error('Expected pass to be false');
    if (!res.reason.includes('Mathematical mismatch: expected "3x", got "2x"')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  check('assertMathResult catches false success when actual is empty', () => {
    const res = assertMathResult('', '2x');
    if (res.pass !== false) throw new Error('Expected pass to be false');
    if (!res.reason.includes('Mathematical mismatch: expected "2x", got ""')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  check('assertMathResult catches non-empty actual when expecting empty', () => {
    const res = assertMathResult('some error output', '');
    if (res.pass !== false) throw new Error('Expected pass to be false');
    if (!res.reason.includes('Expected empty output, but received: "some error output"')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  check('assertMathResult catches missing Error prefix when expected', () => {
    const res = assertMathResult('6x^2', 'Error: invalid syntax');
    if (res.pass !== false) throw new Error('Expected pass to be false');
    if (!res.reason.includes('Expected error containing "Error:", but received: "6x^2"')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  check('assertMathResult accepts Korean error string for Error expectation', () => {
    const res = assertMathResult('Error: 수식을 해석하거나 미분할 수 없습니다.', 'Error: invalid token');
    if (res.pass !== true) throw new Error('Expected pass to be true for Korean error string');
  });

  check('assertMathResult strict mode rejects unnormalized spacing', () => {
    const res = assertMathResult('6x^2+3cos(3x)', '6x^2 + 3cos(3x)', { strict: true });
    if (res.pass !== false) throw new Error('Expected strict mode to reject missing spaces');
  });

  check('assertMathResult non-strict mode tolerates operator spacing difference', () => {
    const res = assertMathResult('6x^2+3cos(3x)', '6x^2 + 3cos(3x)', { strict: false });
    if (res.pass !== true) throw new Error('Expected non-strict mode to tolerate spacing');
  });

  // --- SECTION 2: Single Native Case Mutation Stress ---
  console.log('\n[2. Single Native Case Mutation Stress]');

  await check('runSingleNativeCase with mutant expectation fails with exact reason', async () => {
    const mutantCase = {
      id: 'MUTANT-01',
      tier: 1,
      mode: 'argv-single',
      input: 'x^2',
      expectedOutput: 'MUTATED_EXPECTATION_9999',
      exitCode: 0
    };
    const res = await runSingleNativeCase(mutantCase);
    if (res.pass !== false) throw new Error('Expected mutant case to fail');
    if (res.actual !== '2x') throw new Error(`Expected actual to be "2x", got "${res.actual}"`);
    if (!res.reason.includes('Mathematical mismatch: expected "MUTATED_EXPECTATION_9999", got "2x"')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  await check('runSingleNativeCase with mutated exitCode expectation fails with exitCode mismatch', async () => {
    const mutantCase = {
      id: 'MUTANT-02',
      tier: 1,
      mode: 'argv-single',
      input: 'x^2',
      expectedOutput: '2x',
      exitCode: 42 // Deliberately mutated exit code
    };
    const res = await runSingleNativeCase(mutantCase);
    if (res.pass !== false) throw new Error('Expected mutant exitCode to fail');
    if (!res.reason.includes('Exit code mismatch: expected 42, got 0')) {
      throw new Error(`Unexpected reason: ${res.reason}`);
    }
  });

  // --- SECTION 3: CLI Runner Exit Code, Bail, and Reporters ---
  console.log('\n[3. CLI Runner Exit Code, Bail, and Reporters Under Failure]');

  await check('CLI runner returns exit code 1 when tests fail (Static suite)', async () => {
    const child = spawn('node', ['tests/e2e/run_tests.mjs', '--static'], {
      cwd: PATHS.projectRoot,
      shell: false
    });
    const exitCode = await new Promise(r => child.on('close', r));
    if (exitCode !== 1) throw new Error(`Expected exitCode 1, got ${exitCode}`);
  });

  await check('CLI runner with --bail halts immediately on first failure', async () => {
    const child = spawn('node', [
      'tests/e2e/run_tests.mjs',
      '--native',
      '--native-bin=non_existent_flucxor.exe',
      '--bail'
    ], {
      cwd: PATHS.projectRoot,
      shell: false
    });
    let stdout = '';
    child.stdout.on('data', d => { stdout += d; });
    const exitCode = await new Promise(r => child.on('close', r));
    if (exitCode !== 1) throw new Error(`Expected exit code 1, got ${exitCode}`);
    if (!stdout.includes('Total: 1 tests | Passed: 0 | Failed: 1')) {
      throw new Error(`--bail did not halt at 1 test. Output was:\n${stdout}`);
    }
    if (!stdout.includes('FAILURES (1):')) {
      throw new Error(`Expected FAILURES (1), got:\n${stdout}`);
    }
  });

  await check('CLI runner without --bail evaluates all tests even on failure', async () => {
    const child = spawn('node', [
      'tests/e2e/run_tests.mjs',
      '--native',
      '--native-bin=non_existent_flucxor.exe'
    ], {
      cwd: PATHS.projectRoot,
      shell: false
    });
    let stdout = '';
    child.stdout.on('data', d => { stdout += d; });
    const exitCode = await new Promise(r => child.on('close', r));
    if (exitCode !== 1) throw new Error(`Expected exit code 1, got ${exitCode}`);
    if (!stdout.includes('Total: 124 tests | Passed: 0 | Failed: 124')) {
      throw new Error(`Without --bail expected 124 tests evaluated, got:\n${stdout}`);
    }
  });

  await check('TAP reporter correctly outputs "not ok 1" and summary failure count "# fail 1"', async () => {
    const child = spawn('node', [
      'tests/e2e/run_tests.mjs',
      '--native',
      '--native-bin=non_existent_flucxor.exe',
      '--bail',
      '--reporter=tap'
    ], {
      cwd: PATHS.projectRoot,
      shell: false
    });
    let stdout = '';
    child.stdout.on('data', d => { stdout += d; });
    const exitCode = await new Promise(r => child.on('close', r));
    if (exitCode !== 1) throw new Error(`Expected exit code 1, got ${exitCode}`);
    if (!stdout.includes('not ok 1')) {
      throw new Error(`TAP did not contain "not ok 1":\n${stdout}`);
    }
    if (!stdout.includes('# fail 1')) {
      throw new Error(`TAP did not contain "# fail 1":\n${stdout}`);
    }
  });

  await check('JSON reporter correctly serializes failure objects and exit status', async () => {
    const tmpJson = path.resolve(PATHS.projectRoot, 'temp_test_report.json');
    try {
      const child = spawn('node', [
        'tests/e2e/run_tests.mjs',
        '--native',
        '--native-bin=non_existent_flucxor.exe',
        '--bail',
        '--reporter=json',
        `--json-out=${tmpJson}`
      ], {
        cwd: PATHS.projectRoot,
        shell: false
      });
      await new Promise(r => child.on('close', r));
      if (!fs.existsSync(tmpJson)) throw new Error('JSON output file not written');
      const data = JSON.parse(fs.readFileSync(tmpJson, 'utf-8'));
      if (data.total !== 1 || data.failed !== 1 || data.passed !== 0) {
        throw new Error(`Unexpected JSON counts: total=${data.total}, failed=${data.failed}`);
      }
      if (data.failures.length !== 1) {
        throw new Error(`Unexpected JSON failures count: ${data.failures.length}`);
      }
      if (!data.failures[0].reason.includes('Native binary not found')) {
        throw new Error(`JSON failure reason mismatch: ${data.failures[0].reason}`);
      }
    } finally {
      if (fs.existsSync(tmpJson)) fs.unlinkSync(tmpJson);
    }
  });

  // --- SECTION 4: Boundary & Zombie Process Testing ---
  console.log('\n[4. Boundary & Zombie Process Stress]');

  await check('runNative gracefully handles non-existent binary path', async () => {
    const res = await runNative({
      binPath: 'c:\\non_existent_path\\bogus_flucxor.exe',
      args: ['x^2']
    });
    if (res.exitCode !== -1) throw new Error(`Expected exitCode -1, got ${res.exitCode}`);
    if (!res.error || !res.error.message.includes('Native binary not found')) {
      throw new Error(`Expected error message, got: ${res.error?.message}`);
    }
  });

  await check('runNative enforces timeout and terminates hanging child without leaving zombie', async () => {
    const pidFile = path.resolve('temp_stress_pid.txt');
    if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);

    const script = `
      const fs = require('fs');
      fs.writeFileSync('${pidFile.replace(/\\/g, '\\\\')}', String(process.pid));
      setInterval(() => {}, 100);
    `;

    const start = Date.now();
    const res = await runNative({
      binPath: process.execPath,
      args: ['-e', script],
      timeout: 350
    });
    const elapsed = Date.now() - start;

    if (elapsed > 2000) {
      throw new Error(`Timeout was 350ms but took ${elapsed}ms!`);
    }
    if (res.exitCode !== -1) {
      throw new Error(`Expected exitCode -1 for timeout, got ${res.exitCode}`);
    }
    if (!res.error || !res.error.message.includes('Timed out after 350ms')) {
      throw new Error(`Expected timeout error, got: ${res.error?.message}`);
    }

    if (!fs.existsSync(pidFile)) {
      throw new Error('PID file was not written');
    }

    const pid = parseInt(fs.readFileSync(pidFile, 'utf-8').trim(), 10);
    if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);

    // Wait 150ms for OS process table to settle
    await new Promise(r => setTimeout(r, 150));

    let isAlive = false;
    try {
      process.kill(pid, 0);
      isAlive = true;
    } catch {
      isAlive = false;
    }

    if (isAlive) {
      try { process.kill(pid, 'SIGKILL'); } catch {}
      throw new Error(`Child process PID ${pid} is STILL ALIVE (Zombie)!`);
    }
  });

  await check('Native engine interactive banner & prompt extraction matches C engine format', async () => {
    const rawStdout = 
      '=== FluCxor Differential Engine ===\r\n' +
      '(종료하려면 \'exit\' 또는 \'quit\'을 입력하세요)\r\n\r\n' +
      '>>> flucxor 6x^2 + 3cos(3x)\r\n\r\n' +
      '>>> flucxor ';
    const extracted = extractNativeResult(rawStdout, true);
    if (extracted !== '6x^2 + 3cos(3x)') {
      throw new Error(`Expected extracted output "6x^2 + 3cos(3x)", got "${extracted}"`);
    }
  });

  // --- SECTION 5: Native Engine Shell Character Robustness ---
  console.log('\n[5. Native Engine Shell Character Robustness]');

  await check('runNative handles expressions with ^, *, +, / and parens via argv-single without shell distortion', async () => {
    const res = await runNative({
      binPath: PATHS.nativeBin,
      args: ['(x^2 + 1) / (x^2 - 1)']
    });
    if (res.exitCode !== 0) throw new Error(`Exit code was ${res.exitCode}`);
    const mathRes = assertMathResult(res.output, '(2x * (x^2 - 1) - (x^2 + 1) * 2x) / (x^2 - 1)^2');
    if (!mathRes.pass) throw new Error(mathRes.reason);
  });

  await check('runNative handles multi-argv mode correctly', async () => {
    const res = await runNative({
      binPath: PATHS.nativeBin,
      args: ['2x^3', '+', '7', '+', 'sin(3x)']
    });
    if (res.exitCode !== 0) throw new Error(`Exit code was ${res.exitCode}`);
    const mathRes = assertMathResult(res.output, '6x^2 + 3cos(3x)');
    if (!mathRes.pass) throw new Error(mathRes.reason);
  });

  await check('runNative handles stdin-pipe mode without args', async () => {
    const res = await runNative({
      binPath: PATHS.nativeBin,
      args: [],
      stdin: '2x^3 + 7 + sin(3x)'
    });
    if (res.exitCode !== 0) throw new Error(`Exit code was ${res.exitCode}`);
    const mathRes = assertMathResult(res.output, '6x^2 + 3cos(3x)');
    if (!mathRes.pass) throw new Error(mathRes.reason);
  });

  // Summary
  console.log('\n=== Battery Completed ===');
  const total = results.length;
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`Results: ${passed}/${total} passed (${failed} failed)`);
  if (failed > 0) {
    console.error('\nFAILED TESTS:');
    results.filter(r => !r.pass).forEach(f => {
      console.error(`  - ${f.title}: ${f.error}`);
    });
    process.exit(1);
  }
}

runBattery().catch(err => {
  console.error('Fatal battery crash:', err);
  process.exit(1);
});
