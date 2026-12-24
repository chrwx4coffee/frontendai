import { useEffect, useState } from 'react';
import {
  Search, Globe, BookOpen, Lightbulb, Hammer, FolderSearch, RefreshCw,
  Cpu, Wifi, Bot, Container, FolderKanban, MessageSquare, ArrowRight,
} from 'lucide-react';
import { api, fmtBytes } from '../api/client';
import type { ModuleKey } from '../types';

interface Props {
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

const MODES = [
  { key: 'quick', label: 'Araştır', icon: Search },
  { key: 'deep', label: 'Derin araştır', icon: Globe },
  { key: 'learn', label: 'Öğren', icon: BookOpen },
  { key: 'explain', label: 'Açıkla', icon: Lightbulb },
  { key: 'build', label: 'Proje oluştur', icon: Hammer },
  { key: 'search_files', label: 'Dosyalarda ara', icon: FolderSearch },
];

export default function DashboardModule({ onNavigate }: Props) {
  const [data, setData] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [selectedMode, setSelectedMode] = useState('quick');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setData(await api('/api/dashboard'));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 12000);
    return () => clearInterval(id);
  }, []);

  const runCommand = async (mode = selectedMode) => {
    if (!query.trim() || busy) return;
    setBusy(true);
    try {
      if (mode === 'search_files') {
        onNavigate('files', { search: query.trim() });
      } else {
        const res = await api('/api/research/start', {
          method: 'POST',
          body: JSON.stringify({ query: query.trim(), mode }),
        });
        onNavigate('research', { sessionId: res.session.id });
      }
      setQuery('');
    } finally {
      setBusy(false);
    }
  };

  const rs = data?.research_service;
  const colab = data?.colab;

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      {/* Research & Command Center */}
      <div className="ws-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-sm font-semibold text-ws-text">Research &amp; Command Center</h1>
            <p className="text-[11.5px] text-ws-muted">Doğal dil ile araştırma başlatın, bilgi kütüphanesine kaydedin veya eğitim projesi oluşturun.</p>
          </div>
          <button onClick={load} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" />Yenile</button>
        </div>

        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') runCommand(); }}
            placeholder="Örn: CVE-2024-6387 (regreSSHion) güvenlik mekanizmasını araştır ve öğren..."
            className="ws-input flex-1 py-2 text-[13px]"
          />
          <button disabled={busy || !query.trim()} onClick={() => runCommand()} className="ws-btn-primary px-4">
            Başlat <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = selectedMode === m.key;
            return (
              <button
                key={m.key}
                onClick={() => setSelectedMode(m.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border transition ${
                  active
                    ? 'border-teal-500/60 bg-teal-500/15 text-teal-400'
                    : 'border-ws-border bg-ws-elev text-ws-muted hover:text-ws-text'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Infrastructure Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button onClick={() => onNavigate('research')} className="ws-card p-3 text-left hover:border-teal-500/50 transition">
          <div className="flex items-center justify-between text-[11px] text-ws-muted">
            <span>Araştırma Servisi</span>
            <Globe className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-xs">
            <span className={`w-2 h-2 rounded-full ${rs?.searxng_online ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            {rs?.searxng_online ? `SearXNG Çevrimiçi (${rs.enabled_engines} motor)` : 'Çevrimdışı'}
          </div>
          <div className="mt-0.5 text-[11px] text-ws-muted font-mono">
            {rs?.google_disabled ? 'Google kapalı' : 'Google aktif'} · IP: {rs?.vps_egress_ip || '-'}
          </div>
        </button>

        <button onClick={() => onNavigate('models')} className="ws-card p-3 text-left hover:border-teal-500/50 transition">
          <div className="flex items-center justify-between text-[11px] text-ws-muted">
            <span>Google Colab GPU</span>
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-xs">
            <span className={`w-2 h-2 rounded-full ${colab?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {colab?.connected ? (colab?.gpu?.name || 'Bağlı') : 'Bağlı değil (VPS aktif)'}
          </div>
          <div className="mt-0.5 text-[11px] text-ws-muted">
            {data?.models?.filter((m: any) => m.is_active).length || 0} aktif model yapılandırıldı
          </div>
        </button>

        <button onClick={() => onNavigate('knowledge')} className="ws-card p-3 text-left hover:border-teal-500/50 transition">
          <div className="flex items-center justify-between text-[11px] text-ws-muted">
            <span>Bilgi Kütüphanesi</span>
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1.5 font-semibold text-xs">{data?.knowledge_count ?? 0} kayıtlı konu</div>
          <div className="mt-0.5 text-[11px] text-ws-muted">RAG indeksli · kalıcı depolama</div>
        </button>

        <button onClick={() => onNavigate('labs')} className="ws-card p-3 text-left hover:border-teal-500/50 transition">
          <div className="flex items-center justify-between text-[11px] text-ws-muted">
            <span>Docker Labs &amp; Ajanlar</span>
            <Container className="w-3.5 h-3.5" />
          </div>
          <div className="mt-1.5 font-semibold text-xs">
            {data?.running_labs_count ?? 0} lab · {data?.active_agents?.length ?? 0} aktif ajan
          </div>
          <div className="mt-0.5 text-[11px] text-ws-muted">
            Depolama: {fmtBytes(data?.storage?.used_bytes || 0)}
          </div>
        </button>
      </div>

      {/* Main Content Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Recent Projects */}
        <div className="ws-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold flex items-center gap-1.5"><FolderKanban className="w-3.5 h-3.5 text-teal-400" />Son Projeler</h2>
            <button onClick={() => onNavigate('files')} className="text-[11px] text-teal-400 hover:underline">Tümü</button>
          </div>
          {!data?.projects?.length && <p className="text-xs text-ws-muted py-4">Henüz proje yok. Dosya Yöneticisinden veya Araştırma Merkezinden oluşturabilirsiniz.</p>}
          <div className="space-y-1">
            {(data?.projects || []).map((p: any) => (
              <button
                key={p.id}
                onClick={() => onNavigate(p.kind === 'education' ? 'learning' : 'studio', { projectId: p.id })}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-ws-elev hover:bg-ws-hover text-left text-xs"
              >
                <span className="truncate font-medium">{p.name}</span>
                <span className="ws-badge ml-2 shrink-0">{p.kind}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Ongoing Researches */}
        <div className="ws-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold flex items-center gap-1.5"><Wifi className="w-3.5 h-3.5 text-cyan-400" />Araştırmalar</h2>
            <button onClick={() => onNavigate('research')} className="text-[11px] text-teal-400 hover:underline">Tümü</button>
          </div>
          {!data?.recent_researches?.length && <p className="text-xs text-ws-muted py-4">Henüz araştırma kaydı yok.</p>}
          <div className="space-y-1">
            {(data?.recent_researches || []).map((r: any) => (
              <button
                key={r.id}
                onClick={() => onNavigate('research', { sessionId: r.id })}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-ws-elev hover:bg-ws-hover text-left text-xs"
              >
                <span className="truncate">{r.query}</span>
                <span className="ws-badge ml-2 shrink-0">{r.status}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Sessions & Learned Topics */}
        <div className="ws-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-blue-400" />Oturumlar &amp; Öğrenilenler</h2>
            <button onClick={() => onNavigate('chat')} className="text-[11px] text-teal-400 hover:underline">Sohbet</button>
          </div>
          <div className="space-y-1">
            {(data?.active_sessions || []).slice(0, 4).map((c: any) => (
              <button key={c.id} onClick={() => onNavigate('chat', { chatId: c.id })} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-ws-elev hover:bg-ws-hover text-left text-xs">
                <span className="truncate">{c.title}</span>
                <span className="text-[10px] text-ws-muted">sohbet</span>
              </button>
            ))}
            {(data?.recent_knowledge || []).slice(0, 4).map((k: any) => (
              <button key={k.id} onClick={() => onNavigate('knowledge', { kbId: k.id })} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded bg-ws-elev hover:bg-ws-hover text-left text-xs">
                <span className="truncate">{k.title}</span>
                <span className="text-[10px] text-teal-400">bilgi</span>
              </button>
            ))}
            {!data?.active_sessions?.length && !data?.recent_knowledge?.length && (
              <p className="text-xs text-ws-muted py-4">Aktif oturum veya kayıtlı konu yok.</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => onNavigate('files')} className="ws-btn"><FolderKanban className="w-3.5 h-3.5" />Dosya Yöneticisi</button>
        <button onClick={() => onNavigate('studio')} className="ws-btn"><Hammer className="w-3.5 h-3.5" />AI Development Studio</button>
        <button onClick={() => onNavigate('agents')} className="ws-btn"><Bot className="w-3.5 h-3.5" />Agent Management</button>
        <button onClick={() => onNavigate('orchestrator')} className="ws-btn"><ArrowRight className="w-3.5 h-3.5" />Orchestrator</button>
        <button onClick={() => onNavigate('security')} className="ws-btn">Security Workspace</button>
        <button onClick={() => onNavigate('monitor')} className="ws-btn">System Monitor</button>
      </div>
    </div>
  );
}
