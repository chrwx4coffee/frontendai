import { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { api, fmtBytes } from '../api/client';

export default function SystemMonitorModule() {
  const [snap, setSnap] = useState<any>(null);

  const load = async () => {
    try { setSnap(await api('/api/monitor/system')); } catch { /* ignore */ }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  if (!snap) return <div className="p-6 text-xs text-ws-muted">Sistem metrikleri yükleniyor...</div>;

  const bar = (pct: number, color = 'bg-teal-500') => (
    <div className="h-1.5 w-full rounded bg-ws-elev overflow-hidden mt-1.5">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-sm"><Activity className="w-4 h-4 text-teal-400" />System Monitor (Gerçek Zamanlı)</div>
        <button onClick={load} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" />Yenile</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ws-card p-3">
          <div className="text-ws-muted">CPU ({snap.cpu.cores} çekirdek)</div>
          <div className="text-lg font-semibold font-mono mt-0.5">%{snap.cpu.percent}</div>
          {bar(snap.cpu.percent)}
        </div>
        <div className="ws-card p-3">
          <div className="text-ws-muted">RAM</div>
          <div className="text-lg font-semibold font-mono mt-0.5">%{snap.memory.percent}</div>
          <div className="text-[11px] text-ws-muted font-mono">{fmtBytes(snap.memory.used_bytes)} / {fmtBytes(snap.memory.total_bytes)}</div>
          {bar(snap.memory.percent, 'bg-blue-500')}
        </div>
        <div className="ws-card p-3">
          <div className="text-ws-muted">Disk (/)</div>
          <div className="text-lg font-semibold font-mono mt-0.5">%{snap.disk.percent}</div>
          <div className="text-[11px] text-ws-muted font-mono">{fmtBytes(snap.disk.used_bytes)} / {fmtBytes(snap.disk.total_bytes)}</div>
          {bar(snap.disk.percent, 'bg-amber-500')}
        </div>
        <div className="ws-card p-3">
          <div className="text-ws-muted">GPU (Google Colab)</div>
          <div className="text-sm font-semibold mt-1">{snap.colab_connected ? snap.gpu.name : 'Çevrimdışı'}</div>
          <div className="text-[11px] text-ws-muted font-mono">{snap.colab_connected ? `VRAM: ${snap.gpu.memory_used_mb}/${snap.gpu.memory_total_mb} MB` : 'Ana sunucu aktif'}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
        <div className="ws-card p-3"><div className="text-ws-muted font-sans">Ağ Trafiği</div><div className="mt-1">↑ {fmtBytes(snap.network.tx_bytes_per_sec)}/s · ↓ {fmtBytes(snap.network.rx_bytes_per_sec)}/s</div><div className="text-[11px] text-ws-muted">{snap.network.active_connections} aktif bağlantı</div></div>
        <div className="ws-card p-3"><div className="text-ws-muted font-sans">Ajanlar &amp; Kuyruk</div><div className="mt-1">{snap.platform.working_agents} çalışan ajan</div><div className="text-[11px] text-ws-muted">{snap.platform.queued_tasks} görev kuyrukta</div></div>
        <div className="ws-card p-3"><div className="text-ws-muted font-sans">Token &amp; Gecikme</div><div className="mt-1">{snap.platform.total_prompt_tokens + snap.platform.total_completion_tokens} tok</div><div className="text-[11px] text-ws-muted">Ort API: {snap.platform.avg_api_latency_ms} ms</div></div>
        <div className="ws-card p-3"><div className="text-ws-muted font-sans">Depolama &amp; Lablar</div><div className="mt-1">{fmtBytes(snap.storage.used_bytes)}</div><div className="text-[11px] text-ws-muted">{snap.platform.running_labs} lab çalışıyor</div></div>
      </div>

      <div className="ws-card p-3 space-y-2">
        <div className="font-semibold">Son Sistem / Güvenlik Hata Kayıtları</div>
        {!snap.audit_errors?.length && !snap.recent_errors?.length && <div className="text-ws-muted">Kayıtlı hata yok.</div>}
        {(snap.audit_errors || []).map((e: any, i: number) => (
          <div key={i} className="flex justify-between font-mono text-[11px] border-b border-ws-border/50 py-1">
            <span>[{e.status}] {e.action} — {e.target}</span>
            <span className="text-ws-muted">{e.ts.slice(0, 19).replace('T', ' ')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
