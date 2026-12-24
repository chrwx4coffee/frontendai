import { useEffect, useRef, useState } from 'react';
import { Plus, Send, Trash2, Minimize2, Settings2, Square } from 'lucide-react';
import { api, readSSE } from '../api/client';
import ToolEventList, { type ToolEvt } from '../components/ToolEventList';
import type { ModelProvider, ProjectInfo } from '../types';

interface Props {
  initialChatId?: string;
}

export default function ChatModule({ initialChatId }: Props) {
  const [chats, setChats] = useState<any[]>([]);
  const [activeId, setActiveId] = useState(initialChatId || '');
  const [chatMeta, setChatMeta] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [models, setModels] = useState<ModelProvider[]>([]);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [showParams, setShowParams] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => () => { esRef.current?.close(); }, []);

  const applyEvent = (evt: string, data: any) => {
    if (evt === 'snapshot') {
      setStatusText(data.status || 'Çalışıyor...');
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') {
          copy.push({ role: 'assistant', content: data.content || '', tool_events: data.tool_events || [] });
        } else {
          copy[copy.length - 1] = {
            ...copy[copy.length - 1],
            content: data.content ?? copy[copy.length - 1].content,
            tool_events: data.tool_events ?? copy[copy.length - 1].tool_events,
          };
        }
        return copy;
      });
    } else if (evt === 'status') {
      setStatusText(data.text || '');
    } else if (evt === 'delta') {
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
        copy[copy.length - 1] = { ...copy[copy.length - 1], content: copy[copy.length - 1].content + data.text };
        return copy;
      });
    } else if (evt === 'tool_start') {
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
        const last = copy[copy.length - 1];
        if ((last.tool_events || []).some((x: ToolEvt) => x.call_id === data.call_id)) return prev;
        copy[copy.length - 1] = {
          ...last,
          tool_events: [...(last.tool_events || []), { call_id: data.call_id, tool: data.tool, args: data.args, status: 'running' }],
        };
        return copy;
      });
    } else if (evt === 'tool_result') {
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
        const last = copy[copy.length - 1];
        const list = [...(last.tool_events || [])];
        const idx = list.findIndex((x: ToolEvt) => x.call_id === data.call_id);
        const updated: ToolEvt = { call_id: data.call_id, tool: data.tool, args: data.args, status: data.status, duration_ms: data.duration_ms, preview: data.preview };
        if (idx >= 0) list[idx] = updated;
        else list.push(updated);
        copy[copy.length - 1] = { ...last, tool_events: list };
        return copy;
      });
    } else if (evt === 'done') {
      setBusy(false);
      setStatusText('');
      if (!data.already_finished) {
        setMessages((prev) => {
          const copy = [...prev];
          if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
          copy[copy.length - 1] = { ...copy[copy.length - 1], ...data };
          return copy;
        });
      }
    } else if (evt === 'error') {
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
        copy[copy.length - 1] = { ...copy[copy.length - 1], content: `Model hatası: ${data.error}` };
        return copy;
      });
    }
  };

  const attachLive = (cid: string) => {
    esRef.current?.close();
    const es = new EventSource(`/api/chats/${cid}/stream`, { withCredentials: true });
    esRef.current = es;
    for (const evtName of ['snapshot', 'status', 'delta', 'tool_start', 'tool_result', 'error', 'done']) {
      es.addEventListener(evtName, (ev: MessageEvent) => {
        try {
          applyEvent(evtName, JSON.parse(ev.data));
          if (evtName === 'done') es.close();
        } catch { /* ignore */ }
      });
    }
    es.onerror = () => es.close();
  };

  const refresh = async () => {
    const [c, m, p] = await Promise.all([api('/api/chats'), api('/api/models'), api('/api/projects')]);
    setChats(c.chats);
    setModels(m.models);
    setProjects(p.projects);
    const targetId = activeId || c.chats[0]?.id;
    if (targetId) openChat(targetId);
  };

  const openChat = async (id: string) => {
    esRef.current?.close();
    setActiveId(id);
    const d = await api(`/api/chats/${id}`);
    setChatMeta(d.chat);
    if (d.active_run?.running) {
      setMessages([
        ...d.messages,
        { role: 'assistant', content: d.active_run.content || '', tool_events: d.active_run.tool_events || [] },
      ]);
      setBusy(true);
      setStatusText(d.active_run.status || 'Çalışıyor...');
      attachLive(id);
    } else {
      setMessages(d.messages);
      setBusy(false);
      setStatusText('');
    }
  };

  useEffect(() => { refresh(); }, []);

  const newChat = async () => {
    esRef.current?.close();
    const d = await api('/api/chats', { method: 'POST', body: JSON.stringify({ title: 'Yeni Sohbet' }) });
    setChats((p) => [d.chat, ...p]);
    setActiveId(d.chat.id);
    setChatMeta(d.chat);
    setMessages([]);
    setBusy(false);
    setStatusText('');
  };

  const delChat = async (id: string) => {
    await api(`/api/chats/${id}`, { method: 'DELETE' });
    const next = chats.filter((c) => c.id !== id);
    setChats(next);
    if (activeId === id) {
      if (next[0]) openChat(next[0].id);
      else { setActiveId(''); setChatMeta(null); setMessages([]); }
    }
  };

  const send = async () => {
    if (!input.trim() || busy) return;
    esRef.current?.close();
    let cid = activeId;
    if (!cid) {
      const d = await api('/api/chats', { method: 'POST', body: JSON.stringify({ title: input.slice(0, 40) }) });
      cid = d.chat.id;
      setActiveId(cid);
      setChatMeta(d.chat);
      setChats((p) => [d.chat, ...p]);
    }
    const text = input.trim();
    setInput('');
    setBusy(true);
    setStatusText('İstek gönderiliyor...');
    setMessages((m) => [...m, { role: 'user', content: text }, { role: 'assistant', content: '', tool_events: [] }]);
    try {
      await readSSE(`/api/chats/${cid}/message`, { message: text }, (evt, data) => applyEvent(evt, data));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (!activeId) return;
    await api(`/api/chats/${activeId}/stop`, { method: 'POST' });
    setStatusText('Durdurma isteği gönderildi...');
  };

  const updateMeta = async (patch: any) => {
    if (!activeId) return;
    const d = await api(`/api/chats/${activeId}`, { method: 'PATCH', body: JSON.stringify(patch) });
    setChatMeta(d.chat);
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Sessions */}
      <aside className="w-60 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col">
        <div className="p-2 border-b border-ws-border flex justify-between items-center">
          <span className="text-xs font-semibold">Sohbet Oturumları</span>
          <button onClick={newChat} className="ws-btn-primary py-1 px-2"><Plus className="w-3 h-3" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {chats.map((c) => (
            <div key={c.id} onClick={() => openChat(c.id)} className={`flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer ${activeId === c.id ? 'bg-teal-500/15 text-teal-400' : 'hover:bg-ws-hover'}`}>
              <span className="truncate">{c.title}</span>
              <Trash2 className="w-3 h-3 text-ws-muted hover:text-rose-400 shrink-0" onClick={(e) => { e.stopPropagation(); delChat(c.id); }} />
            </div>
          ))}
        </div>
      </aside>

      {/* Main chat */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-10 shrink-0 px-3 border-b border-ws-border bg-ws-panel flex items-center gap-2 text-xs">
          <select value={chatMeta?.model_provider_id || ''} onChange={(e) => updateMeta({ model_provider_id: e.target.value || null })} className="ws-input py-1">
            <option value="">Varsayılan Model</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select value={chatMeta?.project_id || ''} onChange={(e) => updateMeta({ project_id: e.target.value || null })} className="ws-input py-1">
            <option value="">Bağımsız Sohbet</option>
            {projects.map((p) => <option key={p.id} value={p.id}>Proje: {p.name}</option>)}
          </select>
          <button onClick={() => activeId && api(`/api/chats/${activeId}/compact`, { method: 'POST' })} className="ws-btn py-1"><Minimize2 className="w-3 h-3" />Context Sıkıştır</button>
          {busy && <button onClick={stop} className="ws-btn-danger py-1"><Square className="w-3 h-3" />Durdur</button>}
          <button onClick={() => setShowParams((s) => !s)} className="ws-btn py-1 ml-auto"><Settings2 className="w-3.5 h-3.5" />Ayarlar</button>
        </div>

        {showParams && chatMeta && (
          <div className="p-2.5 border-b border-ws-border bg-ws-elev grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <input className="ws-input col-span-full" placeholder="Sistem promptu..." value={chatMeta.system_prompt || ''} onChange={(e) => setChatMeta({ ...chatMeta, system_prompt: e.target.value })} onBlur={(e) => updateMeta({ system_prompt: e.target.value })} />
            <label className="flex items-center gap-2">Temp: <input type="number" step="0.1" className="ws-input w-20" defaultValue={chatMeta.temperature ?? 0.3} onBlur={(e) => updateMeta({ temperature: parseFloat(e.target.value) })} /></label>
            <label className="flex items-center gap-2">Top-P: <input type="number" step="0.05" className="ws-input w-20" defaultValue={chatMeta.top_p ?? 0.9} onBlur={(e) => updateMeta({ top_p: parseFloat(e.target.value) })} /></label>
            <label className="flex items-center gap-2">Max Tok: <input type="number" className="ws-input w-24" defaultValue={chatMeta.max_tokens ?? 4096} onBlur={(e) => updateMeta({ max_tokens: parseInt(e.target.value, 10) })} /></label>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {!messages.length && <div className="text-center text-ws-muted text-xs py-10">Mesaj yazarak yeni sohbet başlatın. Bağlı proje ve Bilgi Kütüphanesi (RAG) otomatik eklenir.</div>}
          {messages.map((m, i) => (
            <div key={i} className={`max-w-3xl p-3 rounded border text-xs whitespace-pre-wrap leading-relaxed ${m.role === 'user' ? 'ml-auto bg-teal-600/20 border-teal-500/30' : 'bg-ws-panel border-ws-border'}`}>
              {m.role === 'assistant' && <ToolEventList events={m.tool_events} />}
              <div>{m.content || (busy && i === messages.length - 1 ? (statusText || 'Çalışıyor...') : '')}</div>
              {m.role === 'assistant' && m.model_used && (
                <div className="mt-2 pt-1.5 border-t border-ws-border/60 text-[10.5px] text-ws-muted font-mono">
                  {m.model_used} · {m.prompt_tokens}+{m.completion_tokens} tok · {m.tokens_per_sec} tok/s · {m.latency_ms} ms
                </div>
              )}
            </div>
          ))}
        </div>

        {busy && statusText && (
          <div className="px-3 py-1 border-t border-ws-border bg-ws-elev text-[11px] font-mono text-teal-300 truncate">
            ⚙ {statusText}
          </div>
        )}

        <div className="p-3 border-t border-ws-border bg-ws-panel flex gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Mesajınızı yazın... (Enter: gönder, Shift+Enter: yeni satır)"
            className="ws-input flex-1 resize-none"
          />
          <button onClick={send} disabled={busy} className="ws-btn-primary px-4"><Send className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}
