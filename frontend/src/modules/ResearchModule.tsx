import { useEffect, useState } from 'react';
import { Globe, Play, Pause, XCircle, Plus, Hammer, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';
import type { ModuleKey } from '../types';

interface Props {
  initialSessionId?: string;
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

export default function ResearchModule({ initialSessionId, onNavigate }: Props) {
  const [status, setStatus] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('quick');
  const [sourceUrl, setSourceUrl] = useState('');

  const loadAll = async () => {
    const [st, ls] = await Promise.all([api('/api/research/status'), api('/api/research')]);
    setStatus(st);
    setSessions(ls.sessions);
    const id = initialSessionId || active?.id || ls.sessions[0]?.id;
    if (id) {
      const det = await api(`/api/research/${id}`);
      setActive(det.session);
    }
  };

  useEffect(() => {
    loadAll();
    const t = setInterval(async () => {
      if (active?.id && active.status === 'running') {
        const det = await api(`/api/research/${active.id}`);
        setActive(det.session);
      }
    }, 2500);
    return () => clearInterval(t);
  }, [active?.id, active?.status, initialSessionId]);

  const start = async () => {
    if (!query.trim()) return;
    const res = await api('/api/research/start', { method: 'POST', body: JSON.stringify({ query: query.trim(), mode }) });
    setQuery('');
    setActive(res.session);
    setSessions((p) => [res.session, ...p]);
  };

  const control = async (action: string) => {
    if (!active) return;
    await api(`/api/research/${active.id}/control/${action}`, { method: 'POST' });
    const det = await api(`/api/research/${active.id}`);
    setActive(det.session);
  };

  const addSource = async () => {
    if (!active || !sourceUrl.trim()) return;
    const det = await api(`/api/research/${active.id}/sources`, { method: 'POST', body: JSON.stringify({ url: sourceUrl.trim() }) });
    setActive(det.session);
    setSourceUrl('');
  };

  const toEducation = async () => {
    if (!active) return;
    const res = await api('/api/education/generate', { method: 'POST', body: JSON.stringify({ title: active.query, research_session_id: active.id }) });
    onNavigate('learning', { projectId: res.project.id });
  };

  return (
    <div className="h-full flex overflow-hidden">
      <aside className="w-72 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col">
        <div className="p-2.5 border-b border-ws-border space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-teal-400" />Research Center</span>
            <button onClick={loadAll} className="ws-btn p-1"><RefreshCw className="w-3 h-3" /></button>
          </div>
          {status && (
            <div className="text-[11px] bg-ws-elev border border-ws-border rounded p-2 space-y-0.5 font-mono">
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${status.searxng_online ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                <span>SearXNG: {status.searxng_online ? 'Online' : 'Offline'} ({status.enabled_engines})</span>
              </div>
              <div>Google: <span className={status.google_disabled ? 'text-emerald-400' : 'text-rose-400'}>{status.google_disabled ? 'Devre Dışı' : 'Aktif!'}</span></div>
              <div>Çıkış IP: {status.vps_egress_ip}</div>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {sessions.map((s) => (
            <button key={s.id} onClick={() => setActive(s)} className={`w-full text-left px-2.5 py-2 rounded text-xs ${active?.id === s.id ? 'bg-teal-500/15 border border-teal-500/40' : 'hover:bg-ws-hover border border-transparent'}`}>
              <div className="truncate font-medium">{s.query}</div>
              <div className="flex justify-between text-[10.5px] text-ws-muted mt-0.5">
                <span>{s.mode} · {s.sources?.length || 0} kaynak</span>
                <span>{s.status}</span>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="p-3 border-b border-ws-border bg-ws-panel flex gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && start()} placeholder="Araştırılacak konu, CVE veya teknoloji..." className="ws-input flex-1" />
          <select value={mode} onChange={(e) => setMode(e.target.value)} className="ws-input">
            <option value="quick">Quick Research</option>
            <option value="deep">Deep Research</option>
            <option value="learn">Learn (KB Kaydet)</option>
            <option value="explain">Explain</option>
            <option value="build">Build</option>
            <option value="update">Update Knowledge</option>
            <option value="search_files">Search Files</option>
          </select>
          <button onClick={start} className="ws-btn-primary"><Play className="w-3.5 h-3.5" />Başlat</button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {!active ? (
            <div className="text-ws-muted text-center py-12">Yeni bir araştırma başlatın veya soldan geçmiş bir kaydı seçin.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{active.query}</h2>
                  <div className="text-[11px] text-ws-muted font-mono">
                    ID: {active.id} · Mod: {active.mode} · Durum: {active.status} · Süre: {active.duration_sec}s · Token: {active.tokens_used}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {active.status === 'running' && <button onClick={() => control('pause')} className="ws-btn"><Pause className="w-3.5 h-3.5" />Duraklat</button>}
                  {active.status === 'paused' && <button onClick={() => control('resume')} className="ws-btn-primary"><Play className="w-3.5 h-3.5" />Devam</button>}
                  {['running', 'paused'].includes(active.status) && <button onClick={() => control('cancel')} className="ws-btn-danger"><XCircle className="w-3.5 h-3.5" />İptal</button>}
                  <button onClick={toEducation} className="ws-btn-primary"><Hammer className="w-3.5 h-3.5" />Eğitim Projesine Dönüştür</button>
                </div>
              </div>

              {/* Plan steps */}
              <div className="ws-card p-3 space-y-1.5">
                <div className="font-semibold text-[11px] uppercase tracking-wider text-ws-muted">Araştırma Planı &amp; Adımlar</div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                  {(active.plan || []).map((p: any) => (
                    <div key={p.key} className="px-2.5 py-2 rounded bg-ws-elev border border-ws-border">
                      <div className="font-medium">{p.title}</div>
                      <div className="text-[10.5px] text-teal-400 font-mono mt-0.5">{p.status}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Summary report */}
              <div className="ws-card p-4">
                <div className="font-semibold text-[11px] uppercase tracking-wider text-ws-muted mb-2">Teknik Sentez Raporu</div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-ws-text">{active.summary_markdown || 'İşlem sürüyor...'}</pre>
              </div>

              {/* Verified vs Uncertain */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="ws-card p-3 space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5 text-emerald-400"><ShieldCheck className="w-4 h-4" />Doğrulanmış / Yüksek Güvenilirlikli ({active.verified_facts?.length || 0})</div>
                  {(active.verified_facts || []).map((f: string, i: number) => <div key={i} className="text-[11px] text-ws-muted border-b border-ws-border/40 py-1 break-all">{f}</div>)}
                </div>
                <div className="ws-card p-3 space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5 text-amber-400"><AlertTriangle className="w-4 h-4" />Belirsiz / Doğrulama Önerilen ({active.uncertain_facts?.length || 0})</div>
                  {(active.uncertain_facts || []).map((f: string, i: number) => <div key={i} className="text-[11px] text-ws-muted border-b border-ws-border/40 py-1 break-all">{f}</div>)}
                </div>
              </div>

              {/* Sources & add custom source */}
              <div className="ws-card p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">Kullanılan Kaynaklar ({active.sources?.length || 0})</div>
                  <div className="flex gap-1.5">
                    <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="Ek kaynak URL ekle..." className="ws-input w-64" />
                    <button onClick={addSource} className="ws-btn"><Plus className="w-3.5 h-3.5" />Ekle</button>
                  </div>
                </div>
                <div className="space-y-1">
                  {(active.sources || []).map((src: any, i: number) => (
                    <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-ws-elev border border-ws-border">
                      <a href={src.url} target="_blank" rel="noreferrer" className="text-teal-400 hover:underline truncate">{src.title}</a>
                      <span className="ws-badge shrink-0">{src.source_type} · {src.reliability_score}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
