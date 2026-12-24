import { useEffect, useState } from 'react';
import { Search, FileText, FolderKanban, MessageSquare, Bot, BookOpen, Settings, X } from 'lucide-react';
import { api } from '../api/client';
import type { ModuleKey } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

export default function CommandPalette({ open, onClose, onNavigate }: Props) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<any>(null);

  useEffect(() => {
    if (!open) { setQ(''); setRes(null); return; }
    const timer = setTimeout(async () => {
      if (!q.trim()) { setRes(null); return; }
      try {
        setRes(await api(`/api/search?q=${encodeURIComponent(q.trim())}`));
      } catch { /* ignore */ }
    }, 180);
    return () => clearTimeout(timer);
  }, [q, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center pt-[12vh] px-4" onClick={onClose}>
      <div className="w-full max-w-xl ws-card shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-ws-border">
          <Search className="w-4 h-4 text-ws-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Dosya, proje, sohbet, ajan, bilgi veya ayar ara..."
            className="flex-1 bg-transparent outline-none text-sm text-ws-text"
          />
          <button onClick={onClose} className="text-ws-muted hover:text-ws-text"><X className="w-4 h-4" /></button>
        </div>
        <div className="max-h-96 overflow-y-auto p-2 space-y-2 text-xs">
          {!res && (
            <div className="p-3 text-ws-muted">Aramak istediğiniz terimi yazın (dosyalar, projeler, konuşmalar, ajanlar, bilgi kütüphanesi, ayarlar).</div>
          )}
          {res?.files?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Dosyalar</div>
              {res.files.map((f: any) => (
                <button key={f.path} onClick={() => { onNavigate('files', { path: f.path }); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <FileText className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span className="truncate font-mono">{f.path}</span>
                </button>
              ))}
            </div>
          )}
          {res?.projects?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Projeler</div>
              {res.projects.map((p: any) => (
                <button key={p.id} onClick={() => { onNavigate(p.kind === 'education' ? 'learning' : 'studio', { projectId: p.id }); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <FolderKanban className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>{p.name}</span>
                  <span className="ml-auto text-ws-muted">{p.kind}</span>
                </button>
              ))}
            </div>
          )}
          {res?.chats?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Konuşmalar</div>
              {res.chats.map((c: any) => (
                <button key={c.id} onClick={() => { onNavigate('chat', { chatId: c.id }); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))}
            </div>
          )}
          {res?.agents?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Ajanlar</div>
              {res.agents.map((a: any) => (
                <button key={a.id} onClick={() => { onNavigate('agents', { agentId: a.id }); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <Bot className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{a.name}</span>
                  <span className="ml-auto text-ws-muted">{a.status}</span>
                </button>
              ))}
            </div>
          )}
          {res?.knowledge?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Bilgi Kütüphanesi</div>
              {res.knowledge.map((k: any) => (
                <button key={k.id} onClick={() => { onNavigate('knowledge', { kbId: k.id }); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{k.title}</span>
                </button>
              ))}
            </div>
          )}
          {res?.settings?.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-ws-muted font-semibold">Ayarlar</div>
              {res.settings.map((s: any) => (
                <button key={s.key} onClick={() => { onNavigate(s.key as ModuleKey); onClose(); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left">
                  <Settings className="w-3.5 h-3.5 text-ws-muted shrink-0" />
                  <span>{s.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
