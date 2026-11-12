import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

export interface TerminalHandles {
  write: (text: string) => void;
  clear: () => void;
}

interface TerminalProps {
  onReady: (write: (text: string) => void, clear: () => void) => void;
  onCommand?: (command: string) => void;
}

export function TerminalComponent({ onReady, onCommand }: TerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;
  const historyRef = useRef<string[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let term: Terminal | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let inputBuffer = '';
    const history = historyRef.current;
    let historyIndex = history.length;
    let currentDraft = '';

    const replaceInput = (target: string) => {
      if (!term) return;
      if (inputBuffer.length > 0) {
        term.write('\b \b'.repeat(inputBuffer.length));
      }
      inputBuffer = target;
      term.write(target);
    };

    const frameId = requestAnimationFrame(() => {
      if (disposed || !containerRef.current) return;

      term = new Terminal({
        fontFamily: 'NanumGothicCoding, monospace',
        fontSize: 14,
        lineHeight: 1.4,
        theme: {
          background: '#1d1d1f',
          foreground: '#ffffff',
          cursor: '#0066cc',
          selectionBackground: 'rgba(0, 102, 204, 0.3)',
          black: '#1d1d1f',
          brightBlack: '#7a7a7a',
          white: '#f5f5f7',
          brightWhite: '#ffffff',
          blue: '#0066cc',
          brightBlue: '#2997ff',
        },
        cursorBlink: true,
        convertEol: true,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(containerRef.current);

      const safeFit = () => {
        if (disposed || !term || !containerRef.current) return;
        try {
          if (
            containerRef.current.clientWidth > 0 &&
            containerRef.current.clientHeight > 0
          ) {
            fitAddon.fit();
          }
        } catch {
          // Ignore fit errors before layout completes
        }
      };

      safeFit();
      if (document.fonts?.ready) {
        document.fonts.ready.then(() => safeFit());
      }

      term.onData((data: string) => {
        if (disposed || !term) return;

        // 1. 위쪽 화살표: 이전 명령어 탐색
        if (data === '\x1b[A' || data === '\x1bOA') {
          if (history.length === 0) return;
          if (historyIndex === history.length) {
            currentDraft = inputBuffer;
          }
          if (historyIndex > 0) {
            historyIndex--;
            replaceInput(history[historyIndex]);
          }
          return;
        }

        // 2. 아래쪽 화살표: 다음 명령어 탐색
        if (data === '\x1b[B' || data === '\x1bOB') {
          if (historyIndex < history.length) {
            historyIndex++;
            const target =
              historyIndex === history.length
                ? currentDraft
                : history[historyIndex];
            replaceInput(target);
          }
          return;
        }

        // 3. 기타 ANSI 이스케이프 시퀀스 필터링 (좌/우 화살표, Delete 등 누출 방지)
        if (data.startsWith('\x1b')) {
          return;
        }

        // 4. 문자열 내에 포함된 ANSI 시퀀스 제거 (붙여넣기 방어)
        if (data.includes('\x1b')) {
          data = data.replace(
            /\x1b\[[0-9;?]*[a-zA-Z~]|\x1b[O-Z0-9]/g,
            ''
          );
          if (!data) return;
        }

        // 5. 일반 문자 및 기본 제어 문자 순회
        for (const ch of data) {
          if (ch === '\r' || ch === '\n') {
            term.write('\r\n');
            const cmd = inputBuffer.trim();
            inputBuffer = '';
            currentDraft = '';
            if (cmd.length > 0) {
              if (cmd !== 'clear' && cmd !== 'cls') {
                if (
                  history.length === 0 ||
                  history[history.length - 1] !== cmd
                ) {
                  history.push(cmd);
                }
              }
              historyIndex = history.length;
              onCommandRef.current?.(cmd);
            } else {
              historyIndex = history.length;
            }
          } else if (ch === '\x7f' || ch === '\b') {
            if (inputBuffer.length > 0) {
              inputBuffer = inputBuffer.slice(0, -1);
              term.write('\b \b');
            }
          } else if (ch === '\x03') {
            inputBuffer = '';
            currentDraft = '';
            historyIndex = history.length;
            term.write('^C\r\n');
          } else if (ch === '\x0c') {
            term.write('\x1b[2J\x1b[3J\x1b[H' + inputBuffer);
          } else if (ch >= ' ' && ch !== '\x7f') {
            inputBuffer += ch;
            term.write(ch);
          }
        }
      });

      onReadyRef.current(
        (text: string) => {
          if (!disposed) term?.write(text);
        },
        () => {
          inputBuffer = '';
          currentDraft = '';
          historyIndex = history.length;
          if (!disposed) term?.reset();
        }
      );

      resizeObserver = new ResizeObserver(() => safeFit());
      resizeObserver.observe(containerRef.current);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      term?.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full"
      style={{ height: '380px' }}
    />
  );
}
