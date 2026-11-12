/**
 * Test Anything Protocol (TAP) v13 stream reporter.
 */

export function renderTap(report) {
  const lines = [];
  lines.push('TAP version 13');
  lines.push(`1..${report.total}`);

  let testNum = 1;
  for (const result of report.results || []) {
    const status = result.pass ? 'ok' : 'not ok';
    const desc = `[${result.target || 'General'}][${result.group || 'Suite'}] ${result.id || result.name || ''}: ${result.input || ''}`;
    lines.push(`${status} ${testNum} - ${desc}`);

    if (!result.pass) {
      lines.push('  ---');
      lines.push(`  message: ${JSON.stringify(result.reason || 'Test failed')}`);
      if (result.expected !== undefined) lines.push(`  expected: ${JSON.stringify(result.expected)}`);
      if (result.actual !== undefined) lines.push(`  actual: ${JSON.stringify(result.actual)}`);
      if (result.stderr) lines.push(`  stderr: ${JSON.stringify(result.stderr)}`);
      lines.push('  ...');
    }
    testNum++;
  }

  lines.push(`# tests ${report.total}`);
  lines.push(`# pass ${report.passed}`);
  lines.push(`# fail ${report.failed}`);
  if (report.skipped) {
    lines.push(`# skip ${report.skipped}`);
  }

  return lines.join('\n');
}
