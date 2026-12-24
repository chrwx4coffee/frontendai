import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { GraduationCap, Plus, Save, Send, Container } from 'lucide-react';
import { api, readSSE } from '../api/client';
import XTermPane from '../components/XTermPane';
import type { ModuleKey } from '../types';

interface Props {
  projectId?: string;
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

export default function LearningCenterModule({ projectId, onNavigate }: Props) {
  const [projects, setProjects] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [tree, setTree] = useState<any[]>([]);
  const [activeFile, setActiveFile] = useState<{ path: string; content: string } | null>(null);
  const [tutorInput, setTutorInput] = useState('');
  const [tutorMsgs, setTutorMsgs] = useState<{ role: string; content: string }[]>([]);
  const [chatId, setChatId] = useState('');

  const load = async () => {
    const d = await api('/api/education/projects');
    setProjects(d.projects);
    const chosen = (projectId && d.projects.find((p: any) => p.id === projectId)) || d.projects[0] || null;
    if (chosen) selectProj(chosen);
  };

  const selectProj = async (p: any) => {
    setActive(p);
    const t = await api(`/api/files/tree?path=${encodeURIComponent(p.root_path)}&depth=4`);
    setTree(t.tree);
    try {
      const readme = await api(`/api/files/read?path=${encodeURIComponent(p.root_path + '/README.md')}`);
      setActiveFile({ path: readme.path, content: readme.content });
    } catch { setActiveFile(null); }
    const nc = await api('/api/chats', { method: 'POST', body: JSON.stringify({ title: `Eğitmen: ${p.name}`, project_id: p.id, system_prompt: `Sen ${p.name} konusu için sabırlı, adım adım teknik eğitim veren bir AI eğitmensin.` }) });
    setChatId(nc.chat.id);
    setTutorMsgs([]);
  };

  useEffect(() => { load(); }, [projectId]);

  const askTutor = async () => {
    if (!tutorInput.trim() || !chatId) return;
    const text = tutorInput.trim();
    setTutorInput('');
    setTutorMsgs((m) => [...m, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
    await readSSE(`/api/chats/${chatId}/message`, { message: text }, (evt, data) => {
      if (evt === 'delta') {
        setTutorMsgs((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', content: copy[copy.length - 1].content + data.text };
          return copy;
        });
      }
    });
  };

  const renderTree = (nodes: any[], depth = 0) =>
    nodes.map((n) => (
      <div key={n.path}>
        <button
          onClick={async () => {
            if (!n.is_dir) {
              const f = await api(`/api/files/read?path=${encodeURIComponent(n.path)}`);
              setActiveFile({ path: f.path, content: f.content });
            }
          }}
          style={{ paddingLeft: 8 + depth * 12 }}
          className={`w-full text-left py-1 px-2 text-[11.5px] rounded hover:bg-ws-hover ${activeFile?.path === n.path ? 'bg-teal-500/15 text-teal-400' : ''}`}
        >
          {n.is_dir ? '▸ ' : ''}{n.name}
        </button>
        {n.is_dir && n.children && renderTree(n.children, depth + 1)}
      </div>
    ));

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="h-10 shrink-0 px-3 border-b border-ws-border bg-ws-panel flex items-center gap-2 text-xs">
        <GraduationCap className="w-4 h-4 text-teal-400" />
        <select value={active?.id || ''} onChange={(e) => { const p = projects.find((x) => x.id === e.target.value); if (p) selectProj(p); }} className="ws-input py-1">
          {!projects.length && <option value="">Eğitim projesi yok</option>}
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={async () => {
          const t = prompt('Eğitim konusu:');
          if (!t) return;
          await api('/api/education/generate', { method: 'POST', body: JSON.stringify({ title: t }) });
          load();
        }} className="ws-btn-primary py-1"><Plus className="w-3.5 h-3.5" />Yeni Eğitim</button>
        {active && (
          <button onClick={() => onNavigate('labs', { labPath: `${active.root_path}/lab`, projectId: active.id })} className="ws-btn py-1"><Container className="w-3.5 h-3.5" />Docker Lab Aç</button>
        )}
        {active?.memory_json?.research_session_id && (
          <span className="ml-auto ws-badge">Araştırma: {active.memory_json.research_session_id.slice(0, 8)}</span>
        )}
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="w-60 shrink-0 border-r border-ws-border bg-ws-panel overflow-y-auto p-1.5">
          {tree.length ? renderTree(tree) : <div className="p-3 text-xs text-ws-muted">Araştırma veya Bilgi Kütüphanesinden bir eğitim projesi oluşturun.</div>}
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          {activeFile && (
            <div className="h-8 px-3 border-b border-ws-border bg-ws-elev flex items-center justify-between text-[11px] font-mono">
              <span>{activeFile.path}</span>
              <button onClick={() => api('/api/files/write', { method: 'POST', body: JSON.stringify(activeFile) })} className="ws-btn py-0.5"><Save className="w-3 h-3" />Kaydet</button>
            </div>
          )}
          <div className="flex-1 min-h-0">
            {activeFile ? (
              <Editor
                height="100%"
                theme="vs-dark"
                language={activeFile.path.endsWith('.py') ? 'python' : activeFile.path.endsWith('.md') ? 'markdown' : 'plaintext'}
                value={activeFile.content}
                onChange={(v) => setActiveFile({ ...activeFile, content: v ?? '' })}
                options={{ fontSize: 12.5, minimap: { enabled: false }, wordWrap: 'on' }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-ws-muted text-xs">Soldan bir eğitim dosyası seçin.</div>
            )}
          </div>
          <div className="h-44 shrink-0 border-t border-ws-border">
            <XTermPane endpoint={active ? `/ws/terminal?project_id=${active.id}` : '/ws/terminal'} />
          </div>
        </div>

        <aside className="w-72 shrink-0 border-l border-ws-border bg-ws-panel flex flex-col">
          <div className="h-8 px-3 border-b border-ws-border flex items-center text-xs font-semibold">AI Eğitmen</div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs">
            {tutorMsgs.map((m, i) => (
              <div key={i} className={`p-2 rounded whitespace-pre-wrap ${m.role === 'user' ? 'bg-teal-600/20 ml-3' : 'bg-ws-elev mr-2'}`}>{m.content}</div>
            ))}
          </div>
          <div className="p-2 border-t border-ws-border flex gap-1.5">
            <input value={tutorInput} onChange={(e) => setTutorInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && askTutor()} placeholder="Bu kodu açıkla..." className="ws-input flex-1" />
            <button onClick={askTutor} className="ws-btn-primary"><Send className="w-3.5 h-3.5" /></button>
          </div>
        </aside>
      </div>
    </div>
  );
}
