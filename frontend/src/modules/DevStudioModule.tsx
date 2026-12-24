import { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Save, GitBranch, FolderTree, Sparkles, Terminal, Plus, X, RefreshCw, Send, Square,
} from 'lucide-react';
import { api, readSSE } from '../api/client';
import XTermPane from '../components/XTermPane';
import ToolEventList, { type ToolEvt } from '../components/ToolEventList';
import type { ModelProvider, ProjectInfo } from '../types';

interface Props {
  projectId?: string;
  terminalPath?: string;
}

function guessLang(path: string): string {
  const ext = (path.split('.').pop() || '').toLowerCase();
  const map: Record<string, string> = { py: 'python', ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript', json: 'json', md: 'markdown', html: 'html', css: 'css', yml: 'yaml', yaml: 'yaml', sh: 'shell', sql: 'sql' };
  return map[ext] || 'plaintext';
}

export default function DevStudioModule({ projectId: initProjId, terminalPath }: Props) {
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [models, setModels] = useState<ModelProvider[]>([]);
  const [selectedModelId, setSelectedModelId] = useState('');
  const [activeProj, setActiveProj] = useState<ProjectInfo | null>(null);
  const activeProjRef = useRef<ProjectInfo | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const [tree, setTree] = useState<any[]>([]);
  const [leftTab, setLeftTab] = useState<'files' | 'git' | 'context'>('files');
  const [tabs, setTabs] = useState<{ path: string; content: string; dirty: boolean }[]>([]);
  const [activeTabPath, setActiveTabPath] = useState('');
  const [gitInfo, setGitInfo] = useState<{ status: string; diff: string; log: string }>({ status: '', diff: '', log: '' });
  const [indexData, setIndexData] = useState<any>(null);
  const [bottomTab, setBottomTab] = useState<'terminal' | 'output' | 'git'>('terminal');
  const [termCount, setTermCount] = useState(1);
  const [outputLog, setOutputLog] = useState('');
  // Right AI panel
  const [chatId, setChatId] = useState('');
  const [messages, setMessages] = useState<{ role: string; content: string; tool_events?: ToolEvt[] }[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [statusText, setStatusText] = useState('');

  useEffect(() => {
    activeProjRef.current = activeProj;
  }, [activeProj]);

  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  const refreshProjectTree = async (proj: ProjectInfo) => {
    const t = await api(`/api/files/tree?path=${encodeURIComponent(proj.root_path)}&depth=5`);
    setTree(t.tree);
    setIndexData(await api(`/api/projects/${proj.id}/index`));
  };

  const refreshGit = async (proj: ProjectInfo) => {
    const [gs, gd, gl] = await Promise.all([
      api(`/api/projects/${proj.id}/git/status`),
      api(`/api/projects/${proj.id}/git/diff`),
      api(`/api/projects/${proj.id}/git/log`),
    ]);
    setGitInfo({ status: gs.stdout || gs.stderr, diff: gd.stdout, log: gl.stdout });
  };

  const applyChatEvent = async (evt: string, data: any) => {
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
        const exists = (last.tool_events || []).some((x) => x.call_id === data.call_id);
        if (exists) return prev;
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
        const idx = list.findIndex((x) => x.call_id === data.call_id);
        const updated: ToolEvt = { call_id: data.call_id, tool: data.tool, args: data.args, status: data.status, duration_ms: data.duration_ms, preview: data.preview };
        if (idx >= 0) list[idx] = updated;
        else list.push(updated);
        copy[copy.length - 1] = { ...last, tool_events: list };
        return copy;
      });
      setOutputLog((l) => l + `\n[${data.tool}] ${data.status} (${data.duration_ms}ms) ${data.args?.path || data.args?.url || ''}`);
      const proj = activeProjRef.current;
      if (proj && (data.tool === 'fs_write' || data.tool === 'fs_edit') && data.status === 'ok') {
        await refreshProjectTree(proj);
        const rawPath = String(data.args?.path || '').replace(/^\.\//, '');
        const fullPath = rawPath.startsWith(proj.root_path) ? rawPath : `${proj.root_path}/${rawPath}`;
        setTabs((prev) => {
          if (!prev.some((t) => t.path === fullPath)) return prev;
          api(`/api/files/read?path=${encodeURIComponent(fullPath)}`).then((fd) => {
            setTabs((cur) => cur.map((t) => (t.path === fullPath ? { ...t, content: fd.content, dirty: false } : t)));
          }).catch(() => {});
          return prev;
        });
      }
    } else if (evt === 'done') {
      setAiBusy(false);
      setStatusText('');
      if (!data.already_finished) {
        setMessages((prev) => {
          const copy = [...prev];
          if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
          copy[copy.length - 1] = {
            ...copy[copy.length - 1],
            content: data.content ?? copy[copy.length - 1].content,
            tool_events: data.tool_events ?? copy[copy.length - 1].tool_events,
          };
          return copy;
        });
      }
      const proj = activeProjRef.current;
      if (proj) refreshProjectTree(proj).catch(() => {});
    } else if (evt === 'error') {
      setMessages((prev) => {
        const copy = [...prev];
        if (!copy.length || copy[copy.length - 1].role !== 'assistant') return prev;
        copy[copy.length - 1] = { ...copy[copy.length - 1], content: `Hata: ${data.error}` };
        return copy;
      });
    }
  };

  const attachLiveStream = (cid: string) => {
    esRef.current?.close();
    const es = new EventSource(`/api/chats/${cid}/stream`, { withCredentials: true });
    esRef.current = es;
    for (const evtName of ['snapshot', 'status', 'delta', 'tool_start', 'tool_result', 'error', 'done']) {
      es.addEventListener(evtName, (ev: MessageEvent) => {
        try {
          const payload = JSON.parse(ev.data);
          applyChatEvent(evtName, payload);
          if (evtName === 'done') {
            es.close();
          }
        } catch { /* ignore */ }
      });
    }
    es.onerror = () => {
      es.close();
    };
  };

  const loadProjects = async () => {
    const [d, md] = await Promise.all([api('/api/projects'), api('/api/models')]);
    setProjects(d.projects);
    setModels(md.models || []);
    const coder = (md.models || []).find((m: ModelProvider) => m.model_id === 'qwen-coder' && m.is_active);
    if (coder && !selectedModelId) setSelectedModelId(coder.id);
    const chosen = (initProjId && d.projects.find((p: ProjectInfo) => p.id === initProjId)) || d.projects[0] || null;
    if (chosen) selectProject(chosen);
  };

  const selectProject = async (p: ProjectInfo) => {
    esRef.current?.close();
    setActiveProj(p);
    activeProjRef.current = p;
    await Promise.all([refreshProjectTree(p), refreshGit(p)]);
    const chats = await api(`/api/chats?project_id=${p.id}`);
    if (chats.chats.length) {
      const c = await api(`/api/chats/${chats.chats[0].id}`);
      setChatId(c.chat.id);
      if (c.active_run?.running) {
        setMessages([
          ...c.messages,
          { role: 'assistant', content: c.active_run.content || '', tool_events: c.active_run.tool_events || [] },
        ]);
        setAiBusy(true);
        setStatusText(c.active_run.status || 'Çalışıyor...');
        attachLiveStream(c.chat.id);
      } else {
        setMessages(c.messages);
        setAiBusy(false);
        setStatusText('');
      }
    } else {
      const nc = await api('/api/chats', { method: 'POST', body: JSON.stringify({ title: `${p.name} Studio`, project_id: p.id }) });
      setChatId(nc.chat.id);
      setMessages([]);
      setAiBusy(false);
      setStatusText('');
    }
  };

  useEffect(() => { loadProjects(); }, [initProjId]);

  const openFile = async (relPath: string) => {
    const existing = tabs.find((t) => t.path === relPath);
    if (existing) { setActiveTabPath(relPath); return; }
    const d = await api(`/api/files/read?path=${encodeURIComponent(relPath)}`);
    setTabs((prev) => [...prev, { path: relPath, content: d.content, dirty: false }]);
    setActiveTabPath(relPath);
  };

  const saveActive = async () => {
    const tab = tabs.find((t) => t.path === activeTabPath);
    if (!tab) return;
    await api('/api/files/write', { method: 'POST', body: JSON.stringify({ path: tab.path, content: tab.content }) });
    setTabs((prev) => prev.map((t) => (t.path === tab.path ? { ...t, dirty: false } : t)));
    setOutputLog((l) => l + `\n[Kaydedildi] ${tab.path}`);
  };

  const sendAi = async () => {
    if (!aiInput.trim() || !chatId || aiBusy) return;
    esRef.current?.close();
    const text = aiInput.trim();
    setAiInput('');
    setAiBusy(true);
    setStatusText('İstek gönderiliyor...');
    setMessages((m) => [...m, { role: 'user', content: text }, { role: 'assistant', content: '', tool_events: [] }]);
    try {
      await readSSE(
        `/api/chats/${chatId}/message`,
        { message: text, model_provider_id: selectedModelId || undefined },
        async (evt, data) => {
          await applyChatEvent(evt, data);
        }
      );
    } catch (err: any) {
      setMessages((prev) => {
        const copy = [...prev];
        if (copy.length && copy[copy.length - 1].role === 'assistant') {
          copy[copy.length - 1] = { ...copy[copy.length - 1], content: `Bağlantı kesildi (arka planda devam ediyor olabilir): ${err.message}` };
        }
        return copy;
      });
    } finally {
      setAiBusy(false);
    }
  };

  const stopAi = async () => {
    if (!chatId) return;
    await api(`/api/chats/${chatId}/stop`, { method: 'POST' });
    setStatusText('Durdurma isteği gönderildi...');
  };

  const activeTab = tabs.find((t) => t.path === activeTabPath);

  const renderTree = (nodes: any[], depth = 0) =>
    nodes.map((n) => (
      <div key={n.path}>
        <button
          onClick={() => !n.is_dir && openFile(n.path)}
          className={`w-full text-left py-1 px-2 text-[11.5px] rounded hover:bg-ws-hover flex items-center gap-1.5 ${activeTabPath === n.path ? 'bg-teal-500/15 text-teal-400' : ''}`}
          style={{ paddingLeft: 8 + depth * 12 }}
        >
          <span className="truncate">{n.is_dir ? '▸ ' : ''}{n.name}</span>
        </button>
        {n.is_dir && n.children && renderTree(n.children, depth + 1)}
      </div>
    ));

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top project strip */}
      <div className="h-9 shrink-0 px-2.5 border-b border-ws-border bg-ws-panel flex items-center gap-2 text-xs">
        <select
          value={activeProj?.id || ''}
          onChange={(e) => { const p = projects.find((x) => x.id === e.target.value); if (p) selectProject(p); }}
          className="ws-input py-1"
        >
          {!projects.length && <option value="">Proje yok</option>}
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.root_path})</option>)}
        </select>
        <select
          value={selectedModelId}
          onChange={(e) => setSelectedModelId(e.target.value)}
          className="ws-input py-1 ml-auto"
          title="AI Modeli Seç"
        >
          <option value="">Varsayılan Model</option>
          {models.filter((m) => m.is_active).map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <button onClick={saveActive} disabled={!activeTab} className="ws-btn-primary py-1"><Save className="w-3.5 h-3.5" />Kaydet</button>
        <button onClick={() => activeProj && Promise.all([refreshProjectTree(activeProj), refreshGit(activeProj)])} className="ws-btn py-1" title="Dosya ve git durumunu yenile"><RefreshCw className="w-3.5 h-3.5" /></button>
        <button onClick={async () => {
          const name = prompt('Yeni proje adı:');
          if (!name) return;
          const r = await api('/api/projects', { method: 'POST', body: JSON.stringify({ name, kind: 'dev' }) });
          await loadProjects();
          selectProject(r.project);
        }} className="ws-btn py-1"><Plus className="w-3.5 h-3.5" />Yeni Proje</button>
      </div>

      {/* Main 3-column workbench */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left pane */}
        <aside className="w-60 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col min-h-0">
          <div className="flex border-b border-ws-border text-[11px]">
            <button onClick={() => setLeftTab('files')} className={`flex-1 py-1.5 ${leftTab === 'files' ? 'border-b-2 border-teal-500 text-teal-400' : 'text-ws-muted'}`}><FolderTree className="w-3 h-3 inline mr-1" />Dosya</button>
            <button onClick={() => setLeftTab('git')} className={`flex-1 py-1.5 ${leftTab === 'git' ? 'border-b-2 border-teal-500 text-teal-400' : 'text-ws-muted'}`}><GitBranch className="w-3 h-3 inline mr-1" />Git</button>
            <button onClick={() => setLeftTab('context')} className={`flex-1 py-1.5 ${leftTab === 'context' ? 'border-b-2 border-teal-500 text-teal-400' : 'text-ws-muted'}`}>Bağlam</button>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 text-xs">
            {leftTab === 'files' && (tree.length ? renderTree(tree) : <div className="p-2 text-ws-muted">Dosya yok</div>)}
            {leftTab === 'git' && (
              <div className="space-y-2 p-1">
                <pre className="text-[11px] font-mono whitespace-pre-wrap text-ws-muted">{gitInfo.status || 'Temiz veya git deposu değil.'}</pre>
                <div className="flex gap-1">
                  <button onClick={async () => { if (!activeProj) return; await api(`/api/projects/${activeProj.id}/git/init`, { method: 'POST' }); await refreshGit(activeProj); }} className="ws-btn py-1">Git Init</button>
                  <button onClick={async () => { if (!activeProj) return; const m = prompt('Commit mesajı:'); if (!m) return; await api(`/api/projects/${activeProj.id}/git/commit`, { method: 'POST', body: JSON.stringify({ message: m }) }); await refreshGit(activeProj); }} className="ws-btn py-1">Commit</button>
                </div>
              </div>
            )}
            {leftTab === 'context' && indexData && (
              <div className="space-y-2 p-1 text-[11px]">
                <div><span className="text-ws-muted">Dosya sayısı:</span> {indexData.file_count}</div>
                <div><span className="text-ws-muted">Diller:</span> {JSON.stringify(indexData.languages)}</div>
                {indexData.sensitive_excluded?.length > 0 && (
                  <div className="text-amber-400">Hariç tutulan hassas dosyalar: {indexData.sensitive_excluded.join(', ')}</div>
                )}
                <div className="font-semibold mt-2">Bağımlılıklar</div>
                {(indexData.dependencies || []).map((d: any) => (
                  <div key={d.file} className="ws-card p-1.5">
                    <div className="font-mono text-teal-400">{d.file}</div>
                    <div className="text-ws-muted">{d.packages.slice(0, 8).join(', ')}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Editor + Bottom Panel */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="h-8 shrink-0 bg-ws-elev border-b border-ws-border flex items-center px-1 gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <div
                key={t.path}
                onClick={() => setActiveTabPath(t.path)}
                className={`px-2.5 py-1 rounded text-[11px] flex items-center gap-1.5 cursor-pointer ${activeTabPath === t.path ? 'bg-ws-bg text-teal-400 border border-ws-border' : 'text-ws-muted hover:text-ws-text'}`}
              >
                <span>{t.path.split('/').pop()}{t.dirty ? ' •' : ''}</span>
                <X className="w-3 h-3 hover:text-rose-400" onClick={(e) => { e.stopPropagation(); setTabs((p) => p.filter((x) => x.path !== t.path)); }} />
              </div>
            ))}
          </div>
          <div className="flex-1 min-h-0">
            {activeTab ? (
              <Editor
                height="100%"
                theme="vs-dark"
                language={guessLang(activeTab.path)}
                value={activeTab.content}
                onChange={(val) => setTabs((prev) => prev.map((t) => (t.path === activeTab.path ? { ...t, content: val ?? '', dirty: true } : t)))}
                options={{ fontSize: 12.5, minimap: { enabled: false }, wordWrap: 'on', fontFamily: '"JetBrains Mono", monospace' }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-ws-muted text-xs">Düzenlemek için soldaki ağaçtan bir dosya seçin.</div>
            )}
          </div>

          {/* Bottom panel */}
          <div className="h-48 shrink-0 border-t border-ws-border bg-ws-panel flex flex-col min-h-0">
            <div className="h-7 shrink-0 border-b border-ws-border px-2 flex items-center gap-3 text-[11px]">
              <button onClick={() => setBottomTab('terminal')} className={bottomTab === 'terminal' ? 'text-teal-400 font-semibold' : 'text-ws-muted'}><Terminal className="w-3 h-3 inline mr-1" />Terminal ({termCount})</button>
              <button onClick={() => setBottomTab('output')} className={bottomTab === 'output' ? 'text-teal-400 font-semibold' : 'text-ws-muted'}>Output</button>
              <button onClick={() => setBottomTab('git')} className={bottomTab === 'git' ? 'text-teal-400 font-semibold' : 'text-ws-muted'}>Git Logs</button>
              <button onClick={() => setTermCount((c) => c + 1)} className="ml-auto text-ws-muted hover:text-ws-text">+ Terminal</button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {bottomTab === 'terminal' && (
                <XTermPane
                  endpoint={activeProj ? `/ws/terminal?project_id=${activeProj.id}` : `/ws/terminal?path=${encodeURIComponent(terminalPath || '')}`}
                />
              )}
              {bottomTab === 'output' && <pre className="p-2 text-[11px] font-mono overflow-auto h-full">{outputLog || 'Çıktı yok.'}</pre>}
              {bottomTab === 'git' && <pre className="p-2 text-[11px] font-mono overflow-auto h-full">{gitInfo.log || 'Commit kaydı yok.'}</pre>}
            </div>
          </div>
        </div>

        {/* Right AI Panel */}
        <aside className="w-80 shrink-0 border-l border-ws-border bg-ws-panel flex flex-col min-h-0">
          <div className="h-8 shrink-0 px-2.5 border-b border-ws-border flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-teal-400" />Proje AI Asistanı</span>
            {aiBusy && (
              <button onClick={stopAi} className="ws-btn-danger py-0.5 px-1.5 text-[10px]"><Square className="w-2.5 h-2.5" />Durdur</button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs">
            {messages.map((m, i) => (
              <div key={i} className={`p-2 rounded whitespace-pre-wrap ${m.role === 'user' ? 'bg-teal-600/20 border border-teal-500/30 ml-4' : 'bg-ws-elev border border-ws-border mr-2'}`}>
                {m.role === 'assistant' && <ToolEventList events={m.tool_events} />}
                {m.content || (aiBusy && i === messages.length - 1 ? (statusText || 'Çalışıyor...') : '')}
              </div>
            ))}
          </div>
          {aiBusy && statusText && (
            <div className="px-2.5 py-1 border-t border-ws-border bg-ws-elev text-[10.5px] font-mono text-teal-300 truncate">
              ⚙ {statusText}
            </div>
          )}
          <div className="p-2 border-t border-ws-border flex gap-1.5">
            <input value={aiInput} onChange={(e) => setAiInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendAi()} placeholder="Proje hakkında sor..." className="ws-input flex-1" />
            <button onClick={sendAi} disabled={aiBusy} className="ws-btn-primary"><Send className="w-3.5 h-3.5" /></button>
          </div>
        </aside>
      </div>
    </div>
  );
}
