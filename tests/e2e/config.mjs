import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Project root is two levels up from tests/e2e/
export const PROJECT_ROOT = path.resolve(__dirname, '../..');

export function getNativeBinPath() {
  if (process.env.FLUCXOR_BIN) {
    return path.resolve(process.env.FLUCXOR_BIN);
  }
  const isWindows = process.platform === 'win32';
  const binName = isWindows ? 'flucxor.exe' : 'flucxor';
  const defaultPath = path.resolve(PROJECT_ROOT, binName);

  if (fs.existsSync(defaultPath)) {
    return defaultPath;
  }
  // Also check build directory or root
  const altPath = path.resolve(PROJECT_ROOT, 'build', binName);
  if (fs.existsSync(altPath)) {
    return altPath;
  }
  return defaultPath;
}

export const PATHS = {
  projectRoot: PROJECT_ROOT,
  nativeBin: getNativeBinPath(),
  wasmJs: path.resolve(PROJECT_ROOT, 'web', 'public', 'wasm', 'flucxor.js'),
  wasmBinary: path.resolve(PROJECT_ROOT, 'web', 'public', 'wasm', 'flucxor.wasm'),
  webDir: path.resolve(PROJECT_ROOT, 'web'),
  webSrcDir: path.resolve(PROJECT_ROOT, 'web', 'src'),
  packageJson: path.resolve(PROJECT_ROOT, 'web', 'package.json'),
  copyTs: path.resolve(PROJECT_ROOT, 'web', 'src', 'lib', 'copy.ts'),
  githubSection: path.resolve(PROJECT_ROOT, 'web', 'src', 'components', 'sections', 'GitHubSection.tsx'),
  demoSection: path.resolve(PROJECT_ROOT, 'web', 'src', 'components', 'sections', 'DemoSection.tsx'),
  heroSection: path.resolve(PROJECT_ROOT, 'web', 'src', 'components', 'sections', 'HeroSection.tsx'),
  footer: path.resolve(PROJECT_ROOT, 'web', 'src', 'components', 'layout', 'Footer.tsx'),
  button: path.resolve(PROJECT_ROOT, 'web', 'src', 'components', 'ui', 'button.tsx'),
  globalsCss: path.resolve(PROJECT_ROOT, 'web', 'src', 'styles', 'globals.css'),
  useWasm: path.resolve(PROJECT_ROOT, 'web', 'src', 'hooks', 'useWasm.ts'),
};

export const C_SOURCE_FILES = [
  'ast.h',
  'main.c',
  'input.c',
  'parse.c',
  'diff.c',
  'simplify.c',
  'print.c',
  'memory.c'
];

export const TIMEOUTS = {
  defaultTest: 5000,
  build: 60000,
  typecheck: 45000,
};
