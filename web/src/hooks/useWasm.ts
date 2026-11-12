import { useRef, useState, useCallback } from 'react';

interface FlucxorFS {
  init: (
    input?: (() => number | null) | null,
    output?: ((c: number) => void) | null,
    error?: ((c: number) => void) | null
  ) => void;
}

interface FlucxorModule {
  callMain: (args?: string[]) => number;
  FS?: FlucxorFS;
}

type FlucxorFactory = (options: {
  locateFile?: (path: string, prefix: string) => string;
  instantiateWasm?: (
    imports: WebAssembly.Imports,
    successCallback: (instance: WebAssembly.Instance) => void
  ) => WebAssembly.Exports | Record<string, never>;
  preRun?: Array<(mod: FlucxorModule) => void>;
  print?: (text: string) => void;
  printErr?: (text: string) => void;
}) => Promise<FlucxorModule>;

export interface RunWasmOptions {
  args?: string[];
  stdin?: string;
  onBeforeRun?: () => void;
}

export interface ExitStatusLike {
  name?: string;
  status?: number;
  message?: string;
}

export function isExitStatus(err: unknown): err is ExitStatusLike {
  return (
    typeof err === 'object' &&
    err !== null &&
    (('status' in err && typeof (err as { status: unknown }).status === 'number') ||
      ('name' in err && (err as { name: unknown }).name === 'ExitStatus'))
  );
}

function resolvePublicUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  let docUrl = document.baseURI;
  try {
    const parsed = new URL(docUrl);
    const lastSegment = parsed.pathname.split('/').pop() ?? '';
    if (!parsed.pathname.endsWith('/') && !lastSegment.includes('.')) {
      parsed.pathname += '/';
      docUrl = parsed.href;
    }
  } catch {
    // Fallback to raw document.baseURI
  }
  const baseHref = new URL(base, docUrl).href;
  return new URL(relativePath, baseHref).href;
}

export function useWasm() {
  const factoryRef = useRef<FlucxorFactory | null>(null);
  const compiledWasmRef = useRef<WebAssembly.Module | null>(null);
  const moduleRef = useRef<FlucxorModule | null>(null);
  const onStdoutRef = useRef<((text: string) => void) | null>(null);
  const runQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const genRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createInstance = useCallback(
    async (stdinText?: string): Promise<FlucxorModule> => {
      const factory = factoryRef.current;
      if (!factory) {
        throw new Error('WASM factory is not initialized');
      }

      const compiledWasm = compiledWasmRef.current;
      const normalizedStdin =
        stdinText !== undefined
          ? stdinText.endsWith('\n')
            ? stdinText
            : `${stdinText}\n`
          : '';
      const stdinBytes = new TextEncoder().encode(normalizedStdin);
      let stdinIndex = 0;

      return await factory({
        locateFile: (file: string) =>
          file.endsWith('.wasm') ? resolvePublicUrl(`wasm/${file}`) : file,
        instantiateWasm: compiledWasm
          ? (imports, successCallback) => {
              void WebAssembly.instantiate(compiledWasm, imports).then(
                (instance) => {
                  successCallback(instance);
                }
              );
              return {};
            }
          : undefined,
        preRun: [
          (mod: FlucxorModule) => {
            if (mod.FS?.init) {
              mod.FS.init(
                () =>
                  stdinIndex < stdinBytes.length
                    ? stdinBytes[stdinIndex++]
                    : null,
                null,
                null
              );
            }
          },
        ],
        print: (text: string) => onStdoutRef.current?.(text + '\r\n'),
        printErr: (text: string) =>
          onStdoutRef.current?.('\x1b[31m' + text + '\x1b[0m\r\n'),
      });
    },
    []
  );

  const init = useCallback(
    async (onStdout: (text: string) => void) => {
      onStdoutRef.current = onStdout;
      try {
        const wasmJsUrl = resolvePublicUrl('wasm/flucxor.js');
        const wasmBinUrl = resolvePublicUrl('wasm/flucxor.wasm');

        const [mod, wasmResponse] = await Promise.all([
          import(/* @vite-ignore */ wasmJsUrl) as Promise<{
            default: FlucxorFactory;
          }>,
          fetch(wasmBinUrl, { credentials: 'same-origin' }),
        ]);

        if (!wasmResponse.ok) {
          throw new Error(
            `Failed to fetch flucxor.wasm (${wasmResponse.status})`
          );
        }

        const wasmBytes = await wasmResponse.arrayBuffer();
        compiledWasmRef.current = await WebAssembly.compile(wasmBytes);
        factoryRef.current = mod.default;
        moduleRef.current = await createInstance();
        setError(null);
        setReady(true);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Failed to load WebAssembly module';
        setError(message);
        onStdout(`\x1b[31m[WASM Error] ${message}\x1b[0m\r\n`);
      }
    },
    [createInstance]
  );

  const run = useCallback(
    (options?: RunWasmOptions): Promise<void> => {
      if (!factoryRef.current) return Promise.resolve();
      const enqueueGen = genRef.current;

      const task = runQueueRef.current.then(async () => {
        if (enqueueGen !== genRef.current || !factoryRef.current) {
          return;
        }
        try {
          const args = options?.args ?? [];
          const hasCustomStdin =
            options?.stdin !== undefined && options.stdin.length > 0;

          let instance: FlucxorModule | null = null;
          if (!hasCustomStdin && moduleRef.current) {
            instance = moduleRef.current;
            moduleRef.current = null;
          } else {
            moduleRef.current = null;
            instance = await createInstance(options?.stdin);
          }

          if (enqueueGen !== genRef.current) {
            return;
          }

          options?.onBeforeRun?.();
          instance.callMain(args);
        } catch (err) {
          if (isExitStatus(err)) {
            if (err.status === 0) {
              // Clean exit from Emscripten runtime (exit(0) / return 0)
              return;
            }
            const message =
              err.message || `Process terminated with exit(${err.status})`;
            onStdoutRef.current?.(
              `\x1b[31m[Execution Error] ${message}\x1b[0m\r\n`
            );
            return;
          }

          const message =
            err instanceof Error
              ? err.message
              : 'Failed to execute WebAssembly module';
          onStdoutRef.current?.(
            `\x1b[31m[Execution Error] ${message}\x1b[0m\r\n`
          );
        } finally {
          if (enqueueGen === genRef.current) {
            try {
              moduleRef.current = await createInstance();
            } catch {
              // Silently handle pre-warm failure; next run will create instance on demand
            }
          }
        }
      });

      runQueueRef.current = task;
      return task;
    },
    [createInstance]
  );

  const resetQueue = useCallback(() => {
    genRef.current += 1;
  }, []);

  return { init, run, resetQueue, ready, error };
}
