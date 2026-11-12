import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { PATHS, TIMEOUTS } from '../config.mjs';

/**
 * Extracts the clean mathematical result string from FluCxor native stdout.
 * Filters out interactive headers, banners, and prompts.
 * @param {string} stdout
 * @param {boolean} isInteractive
 * @returns {string}
 */
export function extractNativeResult(stdout, isInteractive) {
  if (typeof stdout !== 'string') return '';
  if (!isInteractive) {
    return stdout.replace(/\r/g, '').trim();
  }

  const lines = stdout
    .replace(/\r/g, '')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .filter(line => !line.startsWith('===') && !line.startsWith('(종료'))
    .map(line => line.replace(/^(?:>>>\s*flucxor\s*)+/g, '').trim())
    .filter(line => line.length > 0);

  return lines.join('\n');
}

/**
 * Executes the native C executable with arguments or stdin pipe.
 * @param {object} options
 * @param {string} [options.binPath]
 * @param {string[]} [options.args]
 * @param {string|null} [options.stdin]
 * @param {number} [options.timeout]
 * @param {string} [options.cwd]
 * @returns {Promise<{ exitCode: number|null, signal: string|null, stdout: string, stderr: string, output: string, durationMs: number, error: Error|null }>}
 */
export async function runNative({
  binPath = PATHS.nativeBin,
  args = [],
  stdin = null,
  timeout = TIMEOUTS.defaultTest,
  cwd = PATHS.projectRoot
} = {}) {
  const startTime = Date.now();

  return new Promise((resolve) => {
    if (!fs.existsSync(binPath)) {
      return resolve({
        exitCode: -1,
        signal: null,
        stdout: '',
        stderr: `Native binary not found at: ${binPath}`,
        output: '',
        durationMs: Date.now() - startTime,
        error: new Error(`Native binary not found: ${binPath}`)
      });
    }

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let child;

    try {
      child = spawn(binPath, args, {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        shell: false
      });
    } catch (err) {
      return resolve({
        exitCode: -1,
        signal: null,
        stdout: '',
        stderr: err.message,
        output: '',
        durationMs: Date.now() - startTime,
        error: err
      });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore kill error
      }
    }, timeout);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });

    child.on('error', err => {
      clearTimeout(timer);
      resolve({
        exitCode: -1,
        signal: null,
        stdout,
        stderr: stderr || err.message,
        output: '',
        durationMs: Date.now() - startTime,
        error: err
      });
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const durationMs = Date.now() - startTime;
      if (timedOut) {
        return resolve({
          exitCode: -1,
          signal: 'SIGKILL',
          stdout,
          stderr: stderr || `Execution timed out after ${timeout}ms`,
          output: '',
          durationMs,
          error: new Error(`Timed out after ${timeout}ms`)
        });
      }

      const isInteractive = (args.length === 0 && stdin !== null);
      const output = extractNativeResult(stdout, isInteractive);

      resolve({
        exitCode: code,
        signal,
        stdout,
        stderr,
        output,
        durationMs,
        error: null
      });
    });

    // Provide stdin if requested
    if (stdin !== null) {
      let inputStr = stdin.endsWith('\n') ? stdin : stdin + '\n';
      // In interactive mode (no args), append exit command if missing
      if (args.length === 0 && !inputStr.includes('exit') && !inputStr.includes('quit')) {
        inputStr += 'exit\n';
      }
      try {
        child.stdin.write(inputStr);
        child.stdin.end();
      } catch {
        // stream might have closed
      }
    } else {
      child.stdin.end();
    }
  });
}
