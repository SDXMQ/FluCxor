import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WasmRunner } from './e2e/adapters/wasm.mjs';
import { runNative } from './e2e/adapters/native.mjs';
import { ALL_MATH_TEST_CASES } from './e2e/fixtures/math_matrix.mjs';
import { assertMathResult } from './e2e/assertions/math_assert.mjs';
import { PATHS } from './e2e/config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log('=== FluCxor WASM Empirical Challenger Test Suite ===\n');

  const runner = new WasmRunner({
    wasmJsPath: PATHS.wasmJs,
    wasmBinaryPath: PATHS.wasmBinary,
  });

  await runner.init();
  console.log('WASM Module initialized successfully.\n');

  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;
  const failureDetails = [];

  async function checkCase(name, input, mode = 'argv', expectedHint = null) {
    totalTests++;
    let args = [];
    let stdin = null;
    if (mode === 'argv' || mode === 'argv-single') {
      args = [input];
    } else if (mode === 'argv-multi') {
      args = input.split(' ');
    } else if (mode === 'stdin' || mode === 'stdin-pipe') {
      args = [];
      stdin = input;
    } else {
      args = [input];
    }

    // Run WASM (clone args to prevent Emscripten callMain in-place mutation)
    const wasmRes = await runner.run({ args: [...args], stdin });

    // Run Native for oracle comparison if available
    let nativeRes = null;
    if (fs.existsSync(PATHS.nativeBin)) {
      nativeRes = await runNative({ binPath: PATHS.nativeBin, args: [...args], stdin });
    }

    let pass = wasmRes.success || (wasmRes.exitCode === 0);
    let reason = '';

    // Check if expectedHint is provided
    if (expectedHint !== null) {
      const match = assertMathResult(wasmRes.output, expectedHint, { strict: false });
      if (!match.pass) {
        pass = false;
        reason = match.reason || `Expected: "${expectedHint}", Got: "${wasmRes.output}"`;
      }
    }

    // Check parity with native binary if available
    if (nativeRes) {
      const oracleMatch = assertMathResult(wasmRes.output, nativeRes.output, { strict: true });
      if (!oracleMatch.pass && wasmRes.output !== nativeRes.output) {
        pass = false;
        reason += ` [Native mismatch: Native="${nativeRes.output}" vs WASM="${wasmRes.output}"]`;
      }
    }

    if (pass) {
      passedTests++;
      console.log(`  [PASS] ${name}: "${input}" => "${wasmRes.output}" (time: ${wasmRes.durationMs}ms)`);
    } else {
      failedTests++;
      console.error(`  [FAIL] ${name}: "${input}"`);
      console.error(`         WASM Output: "${wasmRes.output}"`);
      console.error(`         WASM Stderr: "${wasmRes.stderr}"`);
      if (nativeRes) console.error(`         Native Output: "${nativeRes.output}"`);
      console.error(`         Reason: ${reason || 'Execution failed'}`);
      failureDetails.push({ name, input, wasmOutput: wasmRes.output, reason });
    }

    return { pass, wasmRes, nativeRes };
  }

  // --- 1. Dispatch Explicit Mathematical Requirements ---
  console.log('--- Test Section 1: Dispatch Required Mathematical Functions ---');
  await checkCase('Polynomial: x^2', 'x^2', 'argv', '2x');
  await checkCase('Polynomial: 3x^5 - 4x^2 + 10', '3x^5 - 4x^2 + 10', 'argv', '15x^4 - 8x');
  // (2x+1)^3 -> oracle check against native
  await checkCase('Polynomial: (2x+1)^3', '(2x+1)^3', 'argv');

  await checkCase('Trig: sin(x)', 'sin(x)', 'argv', 'cos(x)');
  await checkCase('Trig: cos(x)', 'cos(x)', 'argv', '-sin(x)');
  await checkCase('Trig: sin(2x) + cos(3x)', 'sin(2x) + cos(3x)', 'argv', '2cos(2x) - 3sin(3x)');
  await checkCase('Trig: sin(cos(x))', 'sin(cos(x))', 'argv', 'cos(cos(x)) * -sin(x)');

  await checkCase('Log: ln(x)', 'ln(x)', 'argv', '1 / x');
  await checkCase('Log: ln(2x + 1)', 'ln(2x + 1)', 'argv', '2 * 1 / (2x + 1)');
  await checkCase('Log: x*ln(x)', 'x*ln(x)', 'argv');

  await checkCase('Quotient: (x+1)/(x-1)', '(x+1)/(x-1)', 'argv', '(x - 1 - (x + 1)) / (x - 1)^2');
  await checkCase('Product: x*sin(x)', 'x*sin(x)', 'argv', 'sin(x) + x * cos(x)');

  await checkCase('Constant: 5', '5', 'argv', '0');
  await checkCase('Constant: 3*4 + 2', '3*4 + 2', 'argv', '0');

  // --- 2. Full Test Matrix (Tier 1 ~ Tier 4) ---
  console.log('\n--- Test Section 2: Comprehensive Math Matrix (49+ cases) ---');
  for (const tc of ALL_MATH_TEST_CASES) {
    await checkCase(`[${tc.id}] ${tc.feature || tc.category || tc.pair || tc.scenario}`, tc.input, tc.mode, tc.expectedOutput);
  }

  // --- 3. Adversarial Edge Cases & Syntactic Stress ---
  console.log('\n--- Test Section 3: Adversarial Edge Cases & Invalid Inputs ---');
  const edgeCases = [
    { name: 'Division by zero direct', input: 'x / 0' },
    { name: 'Zero divided by zero', input: '0 / 0' },
    { name: 'Unclosed paren 1', input: '((((x + 1)' },
    { name: 'Unopened paren', input: 'x + 1))))' },
    { name: 'Consecutive operators', input: 'x + * / - 5' },
    { name: 'Trailing operator', input: 'x +' },
    { name: 'Leading binary operator', input: '* x' },
    { name: 'Unknown functions', input: 'foo(x) + bar(x)' },
    { name: 'Multiple variables', input: 'x + y + z' },
    { name: 'Unicode identifier', input: '미분(x)' },
    { name: 'Special symbols', input: '!@#$%^&*' },
    { name: 'Empty string', input: '' },
    { name: 'Only whitespace', input: '     \t  \n ' },
  ];

  for (const ec of edgeCases) {
    await checkCase(`Adversarial: ${ec.name}`, ec.input, 'argv');
  }

  // --- 4. Deep Nesting & 1MB Stack Stress Test ---
  console.log('\n--- Test Section 4: Deep Nesting & 1MB Stack Stress Testing ---');

  // Nested parens depth 20, 50, 100, 200
  for (const depth of [10, 25, 50, 100, 200]) {
    const nestedExpr = '('.repeat(depth) + 'x + 1' + ')'.repeat(depth);
    await checkCase(`Paren Depth ${depth}`, nestedExpr, 'argv');
  }

  // Nested trig functions depth 5, 10, 20, 30
  for (const depth of [3, 5, 10, 15, 20]) {
    let nestedTrig = 'x';
    for (let i = 0; i < depth; i++) {
      nestedTrig = (i % 2 === 0 ? 'sin(' : 'cos(') + nestedTrig + ')';
    }
    await checkCase(`Trig Depth ${depth}`, nestedTrig, 'argv');
  }

  // Large polynomial with 100 terms
  const terms = [];
  for (let i = 1; i <= 50; i++) {
    terms.push(`${i}x^${i}`);
  }
  const bigPoly = terms.join(' + ');
  await checkCase('Long Polynomial (50 terms)', bigPoly, 'argv');

  console.log('\n==================================================');
  console.log(`TOTAL TESTS: ${totalTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('==================================================\n');

  if (failedTests > 0) {
    console.error('FAILURES:');
    for (const f of failureDetails) {
      console.error(`- [${f.name}] Input: "${f.input}" => Error: ${f.reason}`);
    }
    process.exit(1);
  } else {
    console.log('ALL ADVERSARIAL & EMPIRICAL TESTS PASSED PERFECTLY!');
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
