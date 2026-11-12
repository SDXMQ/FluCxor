import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, TIMEOUTS } from '../config.mjs';

/**
 * Extracts clean mathematical result from WASM stdout lines.
 * Filters out interactive headers, banners, and prompts.
 * @param {string} stdout
 * @param {boolean} isInteractive
 * @returns {string}
 */
export function extractWasmResult(stdout, isInteractive) {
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

export class WasmRunner {
  constructor({
    wasmJsPath = PATHS.wasmJs,
    wasmBinaryPath = PATHS.wasmBinary
  } = {}) {
    this.wasmJsPath = wasmJsPath;
    this.wasmBinaryPath = wasmBinaryPath;
    this.factory = null;
    this.compiledModule = null;
    this.initError = null;
  }

  async init() {
    if (this.factory && this.compiledModule) {
      return;
    }

    if (!fs.existsSync(this.wasmJsPath)) {
      this.initError = new Error(`WASM JS file not found: ${this.wasmJsPath}`);
      throw this.initError;
    }
    if (!fs.existsSync(this.wasmBinaryPath)) {
      this.initError = new Error(`WASM binary file not found: ${this.wasmBinaryPath}`);
      throw this.initError;
    }

    const wasmBytes = fs.readFileSync(this.wasmBinaryPath);
    this.compiledModule = await WebAssembly.compile(wasmBytes);

    const fileUrl = pathToFileURL(this.wasmJsPath).href;
    const imported = await import(fileUrl);
    this.factory = imported.default || imported;
  }

  async run({ args = [], stdin = null, timeout = TIMEOUTS.defaultTest } = {}) {
    const startTime = Date.now();

    try {
      if (!this.factory || !this.compiledModule) {
        await this.init();
      }
    } catch (err) {
      return {
        success: false,
        exitCode: -1,
        error: err,
        stdout: '',
        stderr: err.message,
        output: '',
        durationMs: Date.now() - startTime
      };
    }

    const stdoutLines = [];
    const stderrLines = [];

    let stdinBytes = new Uint8Array(0);
    let stdinIndex = 0;
    if (stdin !== null) {
      let inputStr = stdin.endsWith('\n') ? stdin : stdin + '\n';
      if (args.length === 0 && !inputStr.includes('exit') && !inputStr.includes('quit')) {
        inputStr += 'exit\n';
      }
      stdinBytes = new TextEncoder().encode(inputStr);
    }

    const wasmDir = path.dirname(this.wasmBinaryPath);

    let instance;
    try {
      instance = await this.factory({
        locateFile: (file, prefix) => {
          if (file.endsWith('.wasm')) return this.wasmBinaryPath;
          return path.resolve(prefix || wasmDir, file);
        },
        instantiateWasm: (imports, successCallback) => {
          WebAssembly.instantiate(this.compiledModule, imports)
            .then(inst => successCallback(inst))
            .catch(err => {
              stderrLines.push(err.message);
            });
          return {};
        },
        preRun: [
          mod => {
            if (mod.FS?.init) {
              mod.FS.init(
                () => (stdinIndex < stdinBytes.length ? stdinBytes[stdinIndex++] : null),
                null,
                null
              );
            }
          }
        ],
        print: text => stdoutLines.push(text),
        printErr: text => stderrLines.push(text)
      });
    } catch (err) {
      return {
        success: false,
        exitCode: -1,
        error: err,
        stdout: stdoutLines.join('\n'),
        stderr: stderrLines.join('\n') || err.message,
        output: '',
        durationMs: Date.now() - startTime
      };
    }

    const isInteractive = (args.length === 0 && stdin !== null);
    let exitCode = 0;
    let runtimeError = null;

    try {
      instance.callMain([...args]);
    } catch (err) {
      if (err && (err.name === 'ExitStatus' || typeof err.status === 'number')) {
        exitCode = err.status;
      } else {
        runtimeError = err;
      }
    }

    const stdout = stdoutLines.join('\n');
    const stderr = stderrLines.join('\n');
    const durationMs = Date.now() - startTime;

    if (runtimeError) {
      return {
        success: false,
        exitCode: -1,
        error: runtimeError,
        stdout,
        stderr: stderr || runtimeError.message,
        output: '',
        durationMs
      };
    }

    const output = extractWasmResult(stdout, isInteractive);

    return {
      success: exitCode === 0,
      exitCode,
      error: null,
      stdout,
      stderr,
      output,
      durationMs
    };
  }
}
