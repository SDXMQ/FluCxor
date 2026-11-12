import { useCallback, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { TerminalComponent } from '@/components/terminal/Terminal';
import { useWasm } from '@/hooks/useWasm';
import { Button } from '@/components/ui/button';
import { Modal, PlusTriggerButton } from '@/components/ui/modal';
import { copy } from '@/lib/copy';

const DEMO_EXPR = '2x^3 + 7 + sin(3x)';

export function DemoSection() {
  const t = copy.ko.demo;
  const { init, run, resetQueue, ready, error } = useWasm();
  const writeRef = useRef<((text: string) => void) | null>(null);
  const clearRef = useRef<(() => void) | null>(null);
  const initCalledRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);

  const printBanner = useCallback((write: (text: string) => void) => {
    write('\x1b[38;2;41;151;255mFluCxor WebAssembly CLI Environment\x1b[0m\r\n');
    write(
      '\x1b[38;2;122;122;122mCompiled with Emscripten (5-Stage Symbolic Differentiation Pipeline, 8 C files)\x1b[0m\r\n\r\n'
    );
  }, []);

  const handleTerminalReady = useCallback(
    (write: (text: string) => void, clear: () => void) => {
      writeRef.current = write;
      clearRef.current = clear;
      printBanner(write);

      if (!initCalledRef.current) {
        initCalledRef.current = true;
        void init((text: string) => {
          writeRef.current?.(text);
        }).then(() => {
          writeRef.current?.(
            '\x1b[38;2;122;122;122m[Ready] Run 클릭 또는 명령어(flucxor, help, clear) 입력\x1b[0m\r\n'
          );
        });
      } else if (ready) {
        write(
          '\x1b[38;2;122;122;122m[Ready] Run 클릭 또는 명령어(flucxor, help, clear) 입력\x1b[0m\r\n'
        );
      }
    },
    [init, printBanner, ready]
  );

  const handleClear = useCallback(() => {
    resetQueue();
    clearRef.current?.();
    if (writeRef.current) {
      printBanner(writeRef.current);
      if (ready) {
        writeRef.current(
          '\x1b[38;2;122;122;122m[Ready] Run 클릭 또는 명령어(flucxor, help, clear) 입력\x1b[0m\r\n'
        );
      }
    }
  }, [printBanner, ready, resetQueue]);

  const handleRun = useCallback(() => {
    void run({
      args: [DEMO_EXPR],
      stdin: DEMO_EXPR,
      onBeforeRun: () => {
        writeRef.current?.(
          `\r\n\x1b[38;2;41;151;255m$ ./flucxor "${DEMO_EXPR}"\x1b[0m\r\n`
        );
      },
    });
  }, [run]);

  const handleCommand = useCallback(
    (rawCommand: string) => {
      const trimmed = rawCommand.trim();
      if (!trimmed) return;

      if (trimmed === 'clear' || trimmed === 'cls') {
        handleClear();
        return;
      }

      if (
        trimmed === 'help' ||
        trimmed === '--help' ||
        trimmed === '-h' ||
        /^(\.\/)?flucxor\s+(--help|-h|help)$/.test(trimmed)
      ) {
        writeRef.current?.(
          '\x1b[38;2;204;204;204m사용 가능한 명령어:\x1b[0m\r\n' +
            '  \x1b[38;2;41;151;255mflucxor [수식]\x1b[0m   C WebAssembly 바이너리 실행 (예: flucxor 2x^3 + 7 + sin(3x))\r\n' +
            '  \x1b[38;2;41;151;255m./flucxor [수식]\x1b[0m C WebAssembly 바이너리 실행\r\n' +
            '  \x1b[38;2;41;151;255m[수식]\x1b[0m           접두사 없이 수식 직접 입력 실행\r\n' +
            '  \x1b[38;2;41;151;255mhelp, --help, -h\x1b[0m 도움말 출력\r\n' +
            '  \x1b[38;2;41;151;255mclear, cls\x1b[0m       터미널 화면 초기화\r\n'
        );
        return;
      }

      if (trimmed === 'flucxor' || trimmed === './flucxor') {
        writeRef.current?.(
          '\x1b[38;2;204;204;204m사용법:\x1b[0m \x1b[38;2;41;151;255mflucxor <수식>\x1b[0m\r\n' +
            '  \x1b[38;2;122;122;122m예시: flucxor 2x^3 + 7 + sin(3x)\x1b[0m\r\n' +
            '  \x1b[38;2;122;122;122m도움말 확인: help 또는 flucxor --help\x1b[0m\r\n'
        );
        return;
      }

      if (trimmed === 'run') {
        handleRun();
        return;
      }

      let expr = trimmed;
      if (/^(\.\/)?flucxor(\s+|$)/.test(trimmed)) {
        expr = trimmed.replace(/^(\.\/)?flucxor\s*/, '');
      }

      // 셸 스타일의 감싸는 따옴표 제거 (따옴표로 인한 C 파서 오류 방지)
      if (
        (expr.startsWith('"') && expr.endsWith('"')) ||
        (expr.startsWith("'") && expr.endsWith("'"))
      ) {
        expr = expr.slice(1, -1).trim();
      }

      if (!expr) {
        writeRef.current?.(
          '\x1b[38;2;204;204;204m사용법:\x1b[0m \x1b[38;2;41;151;255mflucxor <수식>\x1b[0m\r\n'
        );
        return;
      }

      const displayCmd = `$ ./flucxor "${expr}"`;

      void run({
        args: [expr],
        stdin: expr,
        onBeforeRun: () => {
          writeRef.current?.(`\x1b[38;2;41;151;255m${displayCmd}\x1b[0m\r\n`);
        },
      });
    },
    [handleClear, handleRun, run]
  );

  return (
    <section
      id="demo"
      className="w-full bg-[#f5f5f7] text-[#1d1d1f] py-[80px] max-[640px]:py-[48px]"
    >
      <div className="max-w-[980px] mx-auto px-[24px]">
        <div className="max-w-[800px] mx-auto">
          <div className="flex items-center justify-between gap-[16px]">
            <h2 className="typo-display-lg text-[#1d1d1f] m-0">{t.title}</h2>

            <div className="flex items-center gap-[12px]">
              <span className="hidden min-[641px]:inline typo-fine-print text-[#7a7a7a] font-mono">
                {t.sourceFiles}
              </span>
              <PlusTriggerButton
                onClick={() => setModalOpen(true)}
                label="터미널 사용법 및 안내 보기"
              />
            </div>
          </div>

          <div className="mt-[24px] rounded-[18px] overflow-hidden bg-[#1d1d1f] border border-black/[0.08]">
            {/* Terminal Top Bar */}
            <div className="flex items-center justify-between px-[20px] py-[12px] bg-[#252527] border-b border-white/[0.08]">
              <div className="flex items-center gap-[10px]">
                <span
                  className="inline-block w-[8px] h-[8px] rounded-full"
                  style={{
                    backgroundColor: error
                      ? '#ff453a'
                      : ready
                        ? '#2997ff'
                        : '#7a7a7a',
                  }}
                />
                <span className="typo-fine-print text-[#cccccc] font-mono">
                  {error
                    ? t.statusError
                    : ready
                      ? t.statusReady
                      : t.statusLoading}
                </span>
              </div>

              <div className="flex items-center gap-[8px]">
                <Button
                  type="button"
                  variant="utility"
                  size="sm"
                  onClick={handleClear}
                >
                  <RotateCcw className="w-[13px] h-[13px]" />
                  {t.clearButton}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={handleRun}
                  disabled={!ready}
                >
                  <Play className="w-[13px] h-[13px] fill-current" />
                  {t.runButton}
                </Button>
              </div>
            </div>

            {/* xterm.js Container */}
            <div className="p-[16px] bg-[#1d1d1f]">
              <TerminalComponent
                onReady={handleTerminalReady}
                onCommand={handleCommand}
              />
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        eyebrow="WEBASSEMBLY CLI ENVIRONMENT"
        title="터미널 실행 안내 및 사용법"
        theme="light"
      >
        <p className="typo-body text-[#333333] m-0">{t.subtitle}</p>

        <div className="mt-[20px] rounded-[11px] bg-[#f5f5f7] border border-[#e0e0e0] p-[17px] font-mono text-[13px] leading-[1.7] text-[#1d1d1f]">
          <div className="typo-fine-print text-[#7a7a7a] mb-[8px]">
            CLI COMMANDS
          </div>
          <div>
            <span className="text-[#0066cc] font-semibold">flucxor [수식]</span>{' '}
            — C WebAssembly 바이너리 실행 (argv 및 stdin 전달)
          </div>
          <div>
            <span className="text-[#0066cc] font-semibold">help</span> — 도움말
            출력
          </div>
          <div>
            <span className="text-[#0066cc] font-semibold">clear</span> — 터미널
            화면 초기화
          </div>
        </div>

        <div className="mt-[17px] pt-[17px] border-t border-[#e0e0e0]">
          <div className="typo-fine-print text-[#7a7a7a] font-mono mb-[6px]">
            LINKED MODULES: {t.sourceFiles}
          </div>
          <p className="typo-caption text-[#333333] m-0">{t.notice}</p>
        </div>
      </Modal>
    </section>
  );
}
