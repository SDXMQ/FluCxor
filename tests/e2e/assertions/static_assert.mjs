import fs from 'node:fs';
import path from 'node:path';

/**
 * Recursively retrieves all files in a directory matching specific extensions.
 * @param {string} dir
 * @param {string[]} exts
 * @returns {string[]}
 */
export function getAllFiles(dir, exts = ['.ts', '.tsx', '.css', '.json', '.html', '.mjs', '.js']) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllFiles(fullPath, exts));
    } else if (exts.includes(path.extname(entry.name))) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Scans a list of files for forbidden regular expression patterns.
 * @param {string[]} files
 * @param {{ pattern: RegExp, name: string }[]} patterns
 * @returns {{ file: string, line: number, name: string, snippet: string }[]}
 */
export function scanForForbiddenPatterns(files, patterns) {
  const violations = [];

  for (const file of files) {
    let content = '';
    try {
      content = fs.readFileSync(file, 'utf-8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const { pattern, name } of patterns) {
        if (pattern.test(line)) {
          violations.push({
            file,
            line: idx + 1,
            name,
            snippet: line.trim()
          });
        }
      }
    });
  }

  return violations;
}

/**
 * Checks whether all expected substrings are contained within the given content.
 * @param {string} content
 * @param {string[]} expectedSubstrings
 * @returns {{ allPresent: boolean, missing: string[] }}
 */
export function checkContainsSubstrings(content, expectedSubstrings) {
  const missing = expectedSubstrings.filter(sub => !content.includes(sub));
  return {
    allPresent: missing.length === 0,
    missing
  };
}
