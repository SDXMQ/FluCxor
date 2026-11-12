import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const srcDir = path.resolve(webDir, '..', 'src');
const outDir = path.resolve(webDir, 'public', 'wasm');
const outFile = path.join(outDir, 'flucxor.js');

function findEmcc() {
  if (process.env.EMCC && fs.existsSync(process.env.EMCC)) {
    return process.env.EMCC;
  }

  const exeName = process.platform === 'win32' ? 'emcc.exe' : 'emcc';
  const batName = process.platform === 'win32' ? 'emcc.bat' : 'emcc';

  const candidates = [
    process.env.EMSDK
      ? path.join(process.env.EMSDK, 'upstream', 'emscripten', exeName)
      : null,
    process.env.EMSDK
      ? path.join(process.env.EMSDK, 'upstream', 'emscripten', batName)
      : null,
    path.join(os.homedir(), 'emsdk', 'upstream', 'emscripten', exeName),
    path.join(os.homedir(), 'emsdk', 'upstream', 'emscripten', batName),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return 'emcc';
}

const cFiles = fs
  .readdirSync(srcDir)
  .filter((file) => file.endsWith('.c'))
  .sort()
  .map((file) => path.join(srcDir, file));

if (cFiles.length === 0) {
  console.error(`No .c source files found in ${srcDir}`);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

const emcc = findEmcc();
const args = [
  ...cFiles,
  '-o',
  outFile,
  '-Wno-implicit-int',
  '-Wno-deprecated-non-prototype',
  '-Wno-deprecated',
  "-sEXPORTED_RUNTIME_METHODS=['callMain','FS']",
  '-sFORCE_FILESYSTEM=1',
  '-sINVOKE_RUN=0',
  '-sEXIT_RUNTIME=1',
  '-sSTACK_SIZE=1048576',
  '-sMODULARIZE=1',
  '-sEXPORT_ES6=1',
  '-sEXPORT_NAME=createFlucxor',
  '-sALLOW_MEMORY_GROWTH=1',
  '-I',
  srcDir,
];

console.log(`[build:wasm] Compiling ${cFiles.map((f) => path.basename(f)).join(', ')} with ${emcc}`);
execFileSync(emcc, args, { stdio: 'inherit', cwd: webDir });
console.log(`[build:wasm] Generated ${path.relative(webDir, outFile)} and flucxor.wasm`);
