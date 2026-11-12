import fs from 'node:fs';
import path from 'node:path';
import { PATHS, TIMEOUTS } from './config.mjs';
import { runNativeSuite } from './suites/native.test.mjs';
import { runWasmSuite } from './suites/wasm.test.mjs';
import { runStaticSuite } from './suites/static.test.mjs';
import { renderSummary } from './reporters/summary.mjs';
import { renderTap } from './reporters/tap.mjs';
import { renderJson } from './reporters/json.mjs';

/**
 * Parses CLI command line arguments.
 * @param {string[]} argv
 * @returns {object}
 */
export function parseArgs(argv) {
  const options = {
    native: false,
    wasm: false,
    static: false,
    tier: 'all',
    filter: null,
    reporter: 'summary',
    bail: false,
    timeout: TIMEOUTS.defaultTest,
    nativeBin: PATHS.nativeBin,
    jsonOut: null,
  };

  let hasTargetFlag = false;

  for (const arg of argv) {
    if (arg === '--native') {
      options.native = true;
      hasTargetFlag = true;
    } else if (arg === '--wasm') {
      options.wasm = true;
      hasTargetFlag = true;
    } else if (arg === '--static') {
      options.static = true;
      hasTargetFlag = true;
    } else if (arg.startsWith('--tier=')) {
      options.tier = arg.split('=')[1];
    } else if (arg.startsWith('--filter=')) {
      options.filter = arg.split('=')[1];
    } else if (arg.startsWith('--reporter=')) {
      options.reporter = arg.split('=')[1].toLowerCase();
    } else if (arg === '--bail') {
      options.bail = true;
    } else if (arg.startsWith('--timeout=')) {
      options.timeout = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--native-bin=')) {
      options.nativeBin = path.resolve(arg.split('=')[1]);
    } else if (arg.startsWith('--json-out=')) {
      options.jsonOut = path.resolve(arg.split('=')[1]);
    }
  }

  // If no target flag was specified, default to running all targets
  if (!hasTargetFlag) {
    options.native = true;
    options.wasm = true;
    options.static = true;
  }

  return options;
}

/**
 * Main Test Orchestrator.
 * @param {object} options
 * @returns {Promise<{ success: boolean, report: object, output: string }>}
 */
export async function runAllTests(options) {
  const startTime = Date.now();
  const targets = [];
  const allResults = [];
  const allFailures = [];

  // 1. Native Target
  if (options.native) {
    const nativeRes = await runNativeSuite({
      tier: options.tier,
      filter: options.filter,
      bail: options.bail,
      binPath: options.nativeBin,
      timeout: options.timeout,
    });
    targets.push(nativeRes);
    allResults.push(...nativeRes.results);
    allFailures.push(...nativeRes.failures);
  }

  // 2. WebAssembly Target
  if (options.wasm && (!options.bail || allFailures.length === 0)) {
    const wasmRes = await runWasmSuite({
      tier: options.tier,
      filter: options.filter,
      bail: options.bail,
      timeout: options.timeout,
    });
    targets.push(wasmRes);
    allResults.push(...wasmRes.results);
    allFailures.push(...wasmRes.failures);
  }

  // 3. Static & Design Compliance Target
  if (options.static && (!options.bail || allFailures.length === 0)) {
    const staticRes = await runStaticSuite({
      bail: options.bail,
    });
    targets.push(staticRes);
    allResults.push(...staticRes.results);
    allFailures.push(...staticRes.failures);
  }

  const total = targets.reduce((acc, t) => acc + t.total, 0);
  const passed = targets.reduce((acc, t) => acc + t.passed, 0);
  const failed = targets.reduce((acc, t) => acc + t.failed, 0);
  const durationMs = Date.now() - startTime;

  const report = {
    timestamp: new Date().toISOString(),
    total,
    passed,
    failed,
    skipped: 0,
    durationMs,
    targets,
    failures: allFailures,
    results: allResults,
  };

  let output = '';
  if (options.reporter === 'tap') {
    output = renderTap(report);
  } else if (options.reporter === 'json') {
    output = renderJson(report);
  } else {
    output = renderSummary(report);
  }

  if (options.jsonOut) {
    fs.writeFileSync(options.jsonOut, renderJson(report), 'utf-8');
  }

  return {
    success: failed === 0,
    report,
    output,
  };
}
