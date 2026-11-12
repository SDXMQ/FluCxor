import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATHS, TIMEOUTS } from '../config.mjs';
import { WasmRunner } from '../adapters/wasm.mjs';
import { assertMathResult } from '../assertions/math_assert.mjs';
import {
  TIER1_FEATURE_COVERAGE,
  TIER2_BOUNDARY_CASES,
  TIER3_CROSS_FEATURE,
  TIER4_APPLICATION_SCENARIOS,
  ALL_MATH_TEST_CASES
} from '../fixtures/math_matrix.mjs';

/**
 * Runs all WASM contract checks and mathematical tests.
 */
export async function runWasmSuite({
  tier = 'all',
  filter = null,
  bail = false,
  timeout = TIMEOUTS.defaultTest
} = {}) {
  const startTime = Date.now();
  const results = [];
  const failures = [];

  function recordResult(id, name, group, pass, reason, details = {}) {
    const entry = {
      id,
      name,
      group,
      target: 'WASM',
      pass,
      reason: pass ? undefined : reason,
      ...details
    };
    results.push(entry);
    if (!pass) {
      failures.push(entry);
    }
    return pass;
  }

  // Contract 1: WC-01 Binary presence and magic bytes
  try {
    const jsExists = fs.existsSync(PATHS.wasmJs);
    const wasmExists = fs.existsSync(PATHS.wasmBinary);
    let validMagic = false;
    let sizeOk = false;

    if (wasmExists) {
      const stat = fs.statSync(PATHS.wasmBinary);
      sizeOk = stat.size > 1000;
      const fd = fs.openSync(PATHS.wasmBinary, 'r');
      const header = Buffer.alloc(4);
      fs.readSync(fd, header, 0, 4, 0);
      fs.closeSync(fd);
      validMagic = (header[0] === 0x00 && header[1] === 0x61 && header[2] === 0x73 && header[3] === 0x6d);
    }

    const pass = jsExists && wasmExists && sizeOk && validMagic;
    let reason = '';
    if (!jsExists) reason += 'flucxor.js not found. ';
    if (!wasmExists) reason += 'flucxor.wasm not found. ';
    if (!validMagic) reason += 'flucxor.wasm does not start with \\0asm magic bytes. ';
    recordResult('WC-01', 'WASM binary assets exist with valid magic header', 'WASM Contracts', pass, reason);
  } catch (err) {
    recordResult('WC-01', 'WASM binary assets exist with valid magic header', 'WASM Contracts', false, err.message);
  }

  // Contract 2: WC-02 Dynamic instantiation and callMain export
  let wasmRunner = null;
  try {
    wasmRunner = new WasmRunner({ wasmJsPath: PATHS.wasmJs, wasmBinaryPath: PATHS.wasmBinary });
    await wasmRunner.init();
    recordResult('WC-02', 'WASM dynamic instantiation and callMain availability', 'WASM Contracts', true);
  } catch (err) {
    recordResult('WC-02', 'WASM dynamic instantiation and callMain availability', 'WASM Contracts', false, err.message);
  }

  // Contract 3: WC-03 Stack capacity (>= 1MB) & flagship demo execution
  if (wasmRunner) {
    try {
      const res = await wasmRunner.run({ args: ['2x^3 + 7 + sin(3x)'] });
      const mathRes = assertMathResult(res.output, '6x^2 + 3cos(3x)');
      const isStackOverflow = res.stderr.includes('Stack overflow detected') || (res.error?.message || '').includes('out of bounds');
      const pass = res.success && mathRes.pass && !isStackOverflow;

      let reason = '';
      if (isStackOverflow) {
        reason = 'Stack overflow detected. Rebuild with -sSTACK_SIZE=1048576 required (Milestone 1).';
      } else if (!res.success) {
        reason = res.error?.message || `Execution failed with exit code ${res.exitCode}`;
      } else if (!mathRes.pass) {
        reason = mathRes.reason;
      }
      recordResult('WC-03', 'WASM execution without stack overflow and accurate output', 'WASM Contracts', pass, reason, {
        stderr: res.stderr
      });
    } catch (err) {
      recordResult('WC-03', 'WASM execution without stack overflow and accurate output', 'WASM Contracts', false, err.message);
    }
  }

  // Contract 4: WC-04 useWasm.ts ExitStatus(0) handling
  try {
    const useWasmContent = fs.readFileSync(PATHS.useWasm, 'utf-8');
    const handlesStatusZero =
      useWasmContent.includes('status === 0') ||
      useWasmContent.includes('status !== 0') ||
      useWasmContent.includes('isExitStatusZero') ||
      useWasmContent.includes('e?.status === 0');
    const pass = handlesStatusZero;
    const reason = pass ? undefined : 'useWasm.ts must check for status === 0 to treat ExitStatus(0) as clean exit';
    recordResult('WC-04', 'useWasm.ts handles ExitStatus(0) as success and prewarms instance', 'WASM Contracts', pass, reason);
  } catch (err) {
    recordResult('WC-04', 'useWasm.ts handles ExitStatus(0) as success and prewarms instance', 'WASM Contracts', false, err.message);
  }

  // Optional: Run mathematical test cases through WASM runner
  let mathCases = ALL_MATH_TEST_CASES;
  if (tier && tier !== 'all') {
    if (tier === 'contracts') {
      mathCases = [];
    } else {
      const selectedTiers = String(tier)
        .split(',')
        .map(t => Number(t.trim()))
        .filter(n => !isNaN(n));
      mathCases = mathCases.filter(c => selectedTiers.includes(c.tier));
    }
  }
  if (filter) {
    const regex = new RegExp(filter, 'i');
    mathCases = mathCases.filter(c => regex.test(c.id) || regex.test(c.input) || regex.test(c.feature || ''));
  }

  if (wasmRunner) {
    for (const testCase of mathCases) {
      let args = [];
      let stdin = null;
      if (testCase.mode === 'argv' || testCase.mode === 'argv-single') {
        args = [testCase.input];
      } else if (testCase.mode === 'argv-multi') {
        args = testCase.input.split(' ');
      } else if (testCase.mode === 'stdin' || testCase.mode === 'stdin-pipe') {
        args = [];
        stdin = testCase.input;
      } else {
        args = [testCase.input];
      }

      const res = await wasmRunner.run({ args, stdin, timeout });
      const mathRes = assertMathResult(res.output, testCase.expectedOutput);
      const isStackOverflow = res.stderr.includes('Stack overflow detected') || (res.error?.message || '').includes('out of bounds');
      const pass = res.success && mathRes.pass && !isStackOverflow;

      let reason = '';
      if (isStackOverflow) {
        reason = 'Stack overflow detected (WASM requires -sSTACK_SIZE=1048576)';
      } else if (!res.success) {
        reason = res.error?.message || `WASM exit code: ${res.exitCode}`;
      } else if (!mathRes.pass) {
        reason = mathRes.reason;
      }

      const groupName = `Tier ${testCase.tier}`;
      recordResult(testCase.id, testCase.input, groupName, pass, reason, {
        tier: testCase.tier,
        expected: testCase.expectedOutput,
        actual: res.output,
        stderr: res.stderr
      });

      if (!pass && bail) break;
    }
  }

  // Groups
  const groupNames = ['WASM Contracts', 'Tier 1', 'Tier 2', 'Tier 3', 'Tier 4'];
  const groups = groupNames.map(g => {
    const grpResults = results.filter(r => r.group === g);
    return {
      name: g,
      total: grpResults.length,
      passed: grpResults.filter(r => r.pass).length,
      failed: grpResults.filter(r => !r.pass).length
    };
  }).filter(g => g.total > 0);

  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;

  return {
    name: 'WebAssembly Module (web/public/wasm/flucxor.js)',
    total: results.length,
    passed,
    failed,
    durationMs: Date.now() - startTime,
    groups,
    results,
    failures
  };
}

// Node test runner integration
const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
const isNodeTest = process.execArgv.includes('--test') || isDirectRun;

if (isNodeTest) {
  test('WASM Contract: flucxor.js and flucxor.wasm exist with valid binary headers', () => {
    assert.ok(fs.existsSync(PATHS.wasmJs), 'flucxor.js must exist');
    assert.ok(fs.existsSync(PATHS.wasmBinary), 'flucxor.wasm must exist');
    const wasmStat = fs.statSync(PATHS.wasmBinary);
    assert.ok(wasmStat.size > 1000, 'flucxor.wasm file size must be > 1000 bytes');

    const fd = fs.openSync(PATHS.wasmBinary, 'r');
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    assert.deepEqual(Array.from(header), [0x00, 0x61, 0x73, 0x6d], 'flucxor.wasm must start with magic header \\0asm');
  });

  test('WASM Contract: Dynamic instantiation and callMain export availability', async () => {
    const runner = new WasmRunner({ wasmJsPath: PATHS.wasmJs, wasmBinaryPath: PATHS.wasmBinary });
    await assert.doesNotReject(async () => {
      await runner.init();
    }, 'WASM initialization must succeed');
  });

  test('WASM Contract: Execution without stack overflow and accurate output', async () => {
    const runner = new WasmRunner({ wasmJsPath: PATHS.wasmJs, wasmBinaryPath: PATHS.wasmBinary });
    const res = await runner.run({ args: ['2x^3 + 7 + sin(3x)'] });
    assert.doesNotMatch(res.stderr, /Stack overflow detected/, 'Must not encounter stack overflow');
    assert.equal(res.exitCode, 0, 'Exit code must be 0');
    const mathRes = assertMathResult(res.output, '6x^2 + 3cos(3x)');
    assert.equal(mathRes.pass, true, mathRes.reason);
  });

  test('WASM Contract: useWasm.ts handles ExitStatus(0) as clean success', () => {
    const content = fs.readFileSync(PATHS.useWasm, 'utf-8');
    const handlesStatusZero =
      content.includes('status === 0') ||
      content.includes('status !== 0') ||
      content.includes('isExitStatusZero') ||
      content.includes('e?.status === 0');
    assert.ok(handlesStatusZero, 'useWasm.ts must check status === 0 for ExitStatus');
  });
}
