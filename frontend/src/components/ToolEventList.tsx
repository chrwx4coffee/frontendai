import { CheckCircle2, Loader2, ShieldBan, AlertCircle, Wrench } from 'lucide-react';

export interface ToolEvt {
  call_id?: string;
  tool: string;
  args?: Record<string, any>;
  status?: 'running' | 'ok' | 'blocked' | 'error';
  duration_ms?: number;
  preview?: string;
}

export default function ToolEventList({ events }: { events?: ToolEvt[] }) {
  if (!events || !events.length) return null;
  return (
    <div className="mb-2 space-y-1">
      {events.map((ev, i) => {
        const st = ev.status || 'ok';
        const label =
          ev.args?.path || ev.args?.url || ev.args?.title || ev.args?.query || '';
        return (
          <details
            key={ev.call_id || `${ev.tool}-${i}`}
            className="rounded border border-ws-border bg-ws-bg/70 px-2 py-1 text-[10.5px] font-mono"
          >
            <summary className="flex items-center gap-1.5 cursor-pointer select-none">
              {st === 'running' && <Loader2 className="w-3 h-3 animate-spin text-teal-400 shrink-0" />}
              {st === 'ok' && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
              {st === 'blocked' && <ShieldBan className="w-3 h-3 text-amber-400 shrink-0" />}
              {st === 'error' && <AlertCircle className="w-3 h-3 text-rose-400 shrink-0" />}
              <Wrench className="w-3 h-3 text-ws-muted shrink-0" />
              <span className="text-teal-300 font-semibold">{ev.tool}</span>
              {label && <span className="text-ws-muted truncate">{String(label)}</span>}
              {ev.duration_ms !== undefined && ev.duration_ms > 0 && (
                <span className="ml-auto text-ws-muted shrink-0">{ev.duration_ms}ms</span>
              )}
            </summary>
            <div className="mt-1 pt-1 border-t border-ws-border/60 text-ws-muted whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
              <div>args: {JSON.stringify(ev.args || {})}</div>
              {ev.preview && <div className="mt-0.5 text-ws-text/80">{ev.preview}</div>}
            </div>
          </details>
        );
      })}
    </div>
  );
}
