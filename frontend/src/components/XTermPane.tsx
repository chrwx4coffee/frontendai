import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { wsUrl } from '../api/client';

interface Props {
  endpoint: string; // e.g. /ws/terminal?project_id=xxx or /api/docker-labs/ws/labid
  heightClass?: string;
}

export default function XTermPane({ endpoint, heightClass = 'h-full' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const term = new Terminal({
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      fontSize: 12,
      cursorBlink: true,
      theme: {
        background: '#0a0c0f',
        foreground: '#e5e7eb',
        cursor: '#14b8a6',
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    setTimeout(() => fit.fit(), 60);

    const ws = new WebSocket(wsUrl(endpoint));
    ws.onopen = () => {
      fit.fit();
      ws.send(JSON.stringify({ __resize: { rows: term.rows, cols: term.cols } }));
    };
    ws.onmessage = (ev) => term.write(ev.data);
    ws.onerror = () => term.writeln('\r\n\x1b[31m[Terminal bağlantısı kurulamadı]\x1b[0m');
    ws.onclose = () => term.writeln('\r\n\x1b[90m[Oturum kapandı]\x1b[0m');

    const disp = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data);
    });
    const onResize = () => {
      fit.fit();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ __resize: { rows: term.rows, cols: term.cols } }));
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      disp.dispose();
      ws.close();
      term.dispose();
    };
  }, [endpoint]);

  return <div ref={containerRef} className={`w-full ${heightClass} bg-[#0a0c0f] p-1 overflow-hidden`} />;
}
