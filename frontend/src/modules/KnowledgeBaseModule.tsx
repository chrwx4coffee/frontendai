import { useEffect, useState } from 'react';
import { BookOpen, Plus, RefreshCw, Trash2, Hammer, MessageSquare, Save } from 'lucide-react';
import { api } from '../api/client';
import type { ModuleKey } from '../types';

interface Props {
  initialKbId?: string;
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

export default function KnowledgeBaseModule({ initialKbId, onNavigate }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('');

  const load = async (query = q) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (scope) params.set('scope', scope);
    const d = await api(`/api/knowledge?${params.toString()}`);
    setItems(d.items);
    const target = (initialKbId && d.items.find((x: any) => x.id === initialKbId)) || (active && d.items.find((x: any) => x.id === active.id)) || d.items[0] || null;
    setActive(target);
  };

  useEffect(() => { load(); }, [scope]);

  const createItem = async () => {
    const title = prompt('Konu başlığı:');
    if (!title) return;
    const d = await api('/api/knowledge', { method: 'POST', body: JSON.stringify({ title, category: 'general', scope: 'global', content_markdown: `# ${title}\n` }) });
    setItems((p) => [d.item, ...p]);
    setActive(d.item);
  };

  const saveActive = async () => {
    if (!active) return;
    const d = await api(`/api/knowledge/${active.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: active.title,
        category: active.category,
        content_markdown: active.content_markdown,
        user_notes: active.user_notes,
      }),
    });
    setActive(d.item);
    load();
  };

  const convertToEdu = async () => {
    if (!active) return;
    const r = await api('/api/education/generate', { method: 'POST', body: JSON.stringify({ title: active.title, knowledge_item_id: active.id }) });
    onNavigate('learning', { projectId: r.project.id });
  };

  const startChat = async () => {
    if (!active) return;
    const c = await api('/api/chats', { method: 'POST', body: JSON.stringify({ title: `Bilgi: ${active.title}`, knowledge_item_id: active.id }) });
    onNavigate('chat', { chatId: c.chat.id });
  };

  return (
    <div className="h-full flex overflow-hidden">
      <aside className="w-72 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col">
        <div className="p-2.5 border-b border-ws-border space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-teal-400" />Knowledge Base</span>
            <button onClick={createItem} className="ws-btn-primary py-1 px-2"><Plus className="w-3 h-3" /></button>
          </div>
          <div className="flex gap-1">
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="RAG arama..." className="ws-input flex-1" />
            <select value={scope} onChange={(e) => setScope(e.target.value)} className="ws-input">
              <option value="">Tümü</option>
              <option value="global">Genel</option>
              <option value="project">Proje</option>
            </select>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {items.map((it) => (
            <button key={it.id} onClick={() => setActive(it)} className={`w-full text-left px-2.5 py-2 rounded text-xs ${active?.id === it.id ? 'bg-teal-500/15 border border-teal-500/40' : 'hover:bg-ws-hover border border-transparent'}`}>
              <div className="truncate font-medium">{it.title}</div>
              <div className="flex justify-between text-[10.5px] text-ws-muted mt-0.5">
                <span>{it.category} · {it.scope}</span>
                <span>güven {it.reliability_score}</span>
              </div>
            </button>
          ))}
          {!items.length && <div className="p-4 text-xs text-ws-muted text-center">Kayıtlı bilgi yok. Araştırma modülü ile öğrenilen konular buraya kaydedilir.</div>}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {!active ? (
          <div className="flex-1 flex items-center justify-center text-ws-muted text-xs">Düzenlemek veya incelemek için bir konu seçin.</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input value={active.title} onChange={(e) => setActive({ ...active, title: e.target.value })} className="ws-input font-semibold text-sm flex-1 min-w-[200px]" />
              <div className="flex flex-wrap gap-1.5">
                <button onClick={saveActive} className="ws-btn-primary"><Save className="w-3.5 h-3.5" />Kaydet</button>
                <button onClick={startChat} className="ws-btn"><MessageSquare className="w-3.5 h-3.5" />Sohbet Başlat</button>
                <button onClick={convertToEdu} className="ws-btn"><Hammer className="w-3.5 h-3.5" />Eğitim Projesine Dönüştür</button>
                <button onClick={async () => { const r = await api(`/api/knowledge/${active.id}/refresh`, { method: 'POST' }); onNavigate('research', { sessionId: r.research_session_id }); }} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" />Yeniden Araştır</button>
                <button onClick={async () => { await api(`/api/knowledge/${active.id}`, { method: 'DELETE' }); load(''); }} className="ws-btn-danger"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea rows={16} value={active.content_markdown} onChange={(e) => setActive({ ...active, content_markdown: e.target.value })} className="ws-input font-mono text-xs resize-y" placeholder="Teknik içerik (Markdown)..." />
              <div className="space-y-3">
                <div className="ws-card p-3 space-y-1.5">
                  <div className="font-semibold text-ws-muted">Kaynaklar ({active.sources?.length || 0})</div>
                  {(active.sources || []).map((s: any, i: number) => (
                    <a key={i} href={s.url} target="_blank" rel="noreferrer" className="block text-teal-400 hover:underline truncate">{s.title || s.url}</a>
                  ))}
                </div>
                <div className="ws-card p-3 space-y-1.5">
                  <div className="font-semibold text-ws-muted">Kullanıcı Notları</div>
                  <textarea rows={6} value={active.user_notes || ''} onChange={(e) => setActive({ ...active, user_notes: e.target.value })} className="ws-input w-full resize-none" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
