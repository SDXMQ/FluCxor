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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let term: Terminal | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let inputBuffer = '';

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
        for (const ch of data) {
          if (ch === '\r' || ch === '\n') {
            term.write('\r\n');
            const cmd = inputBuffer.trim();
            inputBuffer = '';
            if (cmd.length > 0) {
              onCommandRef.current?.(cmd);
            }
          } else if (ch === '\x7f' || ch === '\b') {
            if (inputBuffer.length > 0) {
              inputBuffer = inputBuffer.slice(0, -1);
              term.write('\b \b');
            }
          } else if (ch === '\x03') {
            inputBuffer = '';
            term.write('^C\r\n');
          } else if (ch >= ' ') {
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
