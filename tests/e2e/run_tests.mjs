#!/usr/bin/env node
import { parseArgs, runAllTests } from './runner.mjs';

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { success, output } = await runAllTests(options);

  console.log(output);
  process.exit(success ? 0 : 1);
}

main().catch(err => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
