/**
 * Human-readable terminal summary reporter.
 * Hierarchically breaks down results by Target and Tier.
 */

export function renderSummary(report) {
  const lines = [];
  const divider = '='.repeat(70);
  const subDivider = '-'.repeat(70);

  lines.push('');
  lines.push(divider);
  lines.push('                      FluCxor E2E Test Summary');
  lines.push(divider);

  for (const target of report.targets) {
    lines.push(`Target: ${target.name}`);
    if (target.groups && target.groups.length > 0) {
      for (const group of target.groups) {
        const passedStr = String(group.passed).padStart(3, ' ');
        const totalStr = String(group.total).padEnd(3, ' ');
        const failedStr = group.failed > 0 ? `(${group.failed} failed)` : '(0 failed)';
        const label = group.name.padEnd(34, ' ');
        lines.push(`  ${label} ${passedStr} / ${totalStr} passed ${failedStr}`);
      }
    }
    const subPassed = String(target.passed).padStart(3, ' ');
    const subTotal = String(target.total).padEnd(3, ' ');
    lines.push(`  ${'Subtotal:'.padEnd(34, ' ')} ${subPassed} / ${subTotal} passed`);
    lines.push('');
  }

  lines.push(subDivider);
  const totalDuration = (report.durationMs / 1000).toFixed(2);
  lines.push(
    `Total: ${report.total} tests | Passed: ${report.passed} | Failed: ${report.failed} | Skipped: ${report.skipped || 0} | Duration: ${totalDuration}s`
  );

  if (report.failures && report.failures.length > 0) {
    lines.push(subDivider);
    lines.push(`FAILURES (${report.failures.length}):`);
    report.failures.forEach((f, idx) => {
      lines.push(`  ${idx + 1}) [${f.target || 'Test'}] ${f.id || f.name}:`);
      if (f.input) lines.push(`     Input:    "${f.input}"`);
      if (f.expected) lines.push(`     Expected: "${f.expected}"`);
      if (f.actual !== undefined) lines.push(`     Actual:   "${f.actual}"`);
      if (f.reason) lines.push(`     Reason:   ${f.reason}`);
      if (f.stderr) lines.push(`     Stderr:   ${f.stderr.trim()}`);
      if (f.error) lines.push(`     Error:    ${f.error.message || f.error}`);
      lines.push('');
    });
  }

  lines.push(divider);
  const statusStr = report.failed === 0 ? 'ALL SUITES PASSED (Exit Code: 0)' : 'SUITES FAILED (Exit Code: 1)';
  lines.push(`Status: ${statusStr}`);
  lines.push(divider);
  lines.push('');

  return lines.join('\n');
}
