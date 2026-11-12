import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATHS, TIMEOUTS } from '../config.mjs';
import { runNative } from '../adapters/native.mjs';
import { assertMathResult } from '../assertions/math_assert.mjs';
import {
  TIER1_FEATURE_COVERAGE,
  TIER2_BOUNDARY_CASES,
  TIER3_CROSS_FEATURE,
  TIER4_APPLICATION_SCENARIOS,
  ALL_MATH_TEST_CASES
} from '../fixtures/math_matrix.mjs';

/**
 * Runs a single math test case using the Native adapter.
 * @param {object} testCase
 * @param {object} [options]
 * @returns {Promise<{ pass: boolean, id: string, tier: number, name: string, input: string, expected: string, actual: string, reason?: string, stderr?: string, durationMs: number }>}
 */
export async function runSingleNativeCase(testCase, {
  binPath = PATHS.nativeBin,
  timeout = TIMEOUTS.defaultTest
} = {}) {
  let args = [];
  let stdin = null;

  if (testCase.mode === 'argv' || testCase.mode === 'argv-single') {
    args = [testCase.input];
  } else if (testCase.mode === 'argv-multi') {
    // Split on space for multi-arg invocation
    args = testCase.input.split(' ');
  } else if (testCase.mode === 'stdin' || testCase.mode === 'stdin-pipe') {
    args = [];
    stdin = testCase.input;
  } else {
    args = [testCase.input];
  }

  const res = await runNative({ binPath, args, stdin, timeout });

  if (res.error) {
    return {
      pass: false,
      id: testCase.id,
      tier: testCase.tier,
      name: testCase.feature || testCase.category || testCase.pair || testCase.scenario || testCase.id,
      input: testCase.input,
      expected: testCase.expectedOutput,
      actual: res.output,
      reason: res.error.message,
      stderr: res.stderr,
      durationMs: res.durationMs
    };
  }

  const mathRes = assertMathResult(res.output, testCase.expectedOutput);
  const exitCodeMatches = (res.exitCode === (testCase.exitCode ?? 0));

  let reason = '';
  if (!mathRes.pass) {
    reason = mathRes.reason;
  } else if (!exitCodeMatches) {
    reason = `Exit code mismatch: expected ${testCase.exitCode ?? 0}, got ${res.exitCode}`;
  }

  return {
    pass: mathRes.pass && exitCodeMatches,
    id: testCase.id,
    tier: testCase.tier,
    name: testCase.feature || testCase.category || testCase.pair || testCase.scenario || testCase.id,
    input: testCase.input,
    expected: testCase.expectedOutput,
    actual: res.output,
    reason: reason || undefined,
    stderr: res.stderr,
    durationMs: res.durationMs
  };
}

/**
 * Runs the entire native test suite and returns structured results.
 */
export async function runNativeSuite({
  tier = 'all',
  filter = null,
  bail = false,
  binPath = PATHS.nativeBin,
  timeout = TIMEOUTS.defaultTest
} = {}) {
  let cases = ALL_MATH_TEST_CASES;

  if (tier && tier !== 'all') {
    const selectedTiers = String(tier)
      .split(',')
      .map(t => Number(t.trim()))
      .filter(n => !isNaN(n));
    cases = cases.filter(c => selectedTiers.includes(c.tier));
  }

  if (filter) {
    const regex = new RegExp(filter, 'i');
    cases = cases.filter(c => regex.test(c.id) || regex.test(c.input) || regex.test(c.feature || ''));
  }

  const results = [];
  const failures = [];

  for (const testCase of cases) {
    const result = await runSingleNativeCase(testCase, { binPath, timeout });
    result.target = 'Native';
    results.push(result);

    if (!result.pass) {
      failures.push(result);
      if (bail) break;
    }
  }

  // Calculate tier breakdown
  const tiers = [
    { tier: 1, name: 'Tier 1 (Feature Coverage)' },
    { tier: 2, name: 'Tier 2 (Boundary & Corner Cases)' },
    { tier: 3, name: 'Tier 3 (Cross-Feature Comb)' },
    { tier: 4, name: 'Tier 4 (Application Scenarios)' }
  ];

  const groups = tiers.map(t => {
    const tierResults = results.filter(r => r.tier === t.tier);
    const passed = tierResults.filter(r => r.pass).length;
    const failed = tierResults.filter(r => !r.pass).length;
    return {
      name: t.name,
      tier: t.tier,
      total: tierResults.length,
      passed,
      failed
    };
  }).filter(g => g.total > 0);

  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;

  return {
    name: `Native C Binary (${path.basename(binPath)})`,
    total: results.length,
    passed,
    failed,
    groups,
    results,
    failures
  };
}

// Node test runner integration: automatically register tests if run via `node --test` or directly
const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
const isNodeTest = process.execArgv.includes('--test') || isDirectRun;

if (isNodeTest) {
  test('Native Suite: Tier 1 Feature Coverage', async (t) => {
    for (const testCase of TIER1_FEATURE_COVERAGE) {
      await t.test(`[${testCase.id}] ${testCase.feature}: "${testCase.input}" -> "${testCase.expectedOutput}"`, async () => {
        const res = await runSingleNativeCase(testCase);
        assert.equal(res.pass, true, res.reason || `Test ${testCase.id} failed`);
      });
    }
  });

  test('Native Suite: Tier 2 Boundary & Corner Cases', async (t) => {
    for (const testCase of TIER2_BOUNDARY_CASES) {
      await t.test(`[${testCase.id}] ${testCase.category}: "${testCase.input}" -> "${testCase.expectedOutput}"`, async () => {
        const res = await runSingleNativeCase(testCase);
        assert.equal(res.pass, true, res.reason || `Test ${testCase.id} failed`);
      });
    }
  });

  test('Native Suite: Tier 3 Cross-Feature Combinations', async (t) => {
    for (const testCase of TIER3_CROSS_FEATURE) {
      await t.test(`[${testCase.id}] ${testCase.pair}: "${testCase.input}" -> "${testCase.expectedOutput}"`, async () => {
        const res = await runSingleNativeCase(testCase);
        assert.equal(res.pass, true, res.reason || `Test ${testCase.id} failed`);
      });
    }
  });

  test('Native Suite: Tier 4 Application Scenarios', async (t) => {
    for (const testCase of TIER4_APPLICATION_SCENARIOS) {
      await t.test(`[${testCase.id}] ${testCase.scenario}: "${testCase.input}" -> "${testCase.expectedOutput}"`, async () => {
        const res = await runSingleNativeCase(testCase);
        assert.equal(res.pass, true, res.reason || `Test ${testCase.id} failed`);
      });
    }
  });
}
