import { useEffect, useState } from 'react';
import { Blocks, Plus, Trash2, TestTube2, Power } from 'lucide-react';
import { api } from '../api/client';

export default function McpSkillsModule({ initialTab = 'mcp' }: { initialTab?: 'mcp' | 'skills' }) {
  const [tab, setTab] = useState<'mcp' | 'skills'>(initialTab);
  const [servers, setServers] = useState<any[]>([]);
  const [builtinTools, setBuiltinTools] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [srvForm, setSrvForm] = useState({ name: '', transport: 'sse', url: '', command: '' });
  const [skForm, setSkForm] = useState({ name: '', category: 'development', description: '', version: '1.0.0', content: '' });

  const load = async () => {
    const [m, s] = await Promise.all([api('/api/mcp'), api('/api/skills')]);
    setServers(m.servers);
    setBuiltinTools(m.builtin_tools);
    setSkills(s.skills);
  };

  useEffect(() => { setTab(initialTab); }, [initialTab]);
  useEffect(() => { load(); }, []);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      <div className="flex items-center gap-2 border-b border-ws-border pb-2">
        <Blocks className="w-4 h-4 text-teal-400" />
        <button onClick={() => setTab('mcp')} className={tab === 'mcp' ? 'ws-btn-primary' : 'ws-btn'}>MCP &amp; Tools ({servers.length})</button>
        <button onClick={() => setTab('skills')} className={tab === 'skills' ? 'ws-btn-primary' : 'ws-btn'}>Skills ({skills.length})</button>
      </div>

      {tab === 'mcp' ? (
        <div className="space-y-4">
          <div className="ws-card p-3 flex flex-wrap gap-2">
            <input value={srvForm.name} onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })} placeholder="MCP sunucu adı" className="ws-input" />
            <select value={srvForm.transport} onChange={(e) => setSrvForm({ ...srvForm, transport: e.target.value })} className="ws-input">
              <option value="sse">SSE</option>
              <option value="stdio">stdio</option>
            </select>
            <input value={srvForm.url} onChange={(e) => setSrvForm({ ...srvForm, url: e.target.value })} placeholder="URL (SSE ise)" className="ws-input flex-1 min-w-[180px]" />
            <input value={srvForm.command} onChange={(e) => setSrvForm({ ...srvForm, command: e.target.value })} placeholder="Komut (stdio ise)" className="ws-input" />
            <button onClick={async () => { if (!srvForm.name.trim()) return; await api('/api/mcp', { method: 'POST', body: JSON.stringify(srvForm) }); setSrvForm({ name: '', transport: 'sse', url: '', command: '' }); load(); }} className="ws-btn-primary"><Plus className="w-3.5 h-3.5" />Ekle</button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {servers.map((s) => (
              <div key={s.id} className="ws-card p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold">{s.name}</span>
                    <span className="ws-badge ml-2">{s.transport} · {s.status}</span>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => api(`/api/mcp/${s.id}/test`, { method: 'POST' }).then(load)} className="ws-btn p-1" title="Bağlantı testi"><TestTube2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => api(`/api/mcp/${s.id}/toggle`, { method: 'POST' }).then(load)} className="ws-btn p-1" title="Aktif/Pasif"><Power className="w-3.5 h-3.5" /></button>
                    {s.transport !== 'builtin' && <button onClick={() => api(`/api/mcp/${s.id}`, { method: 'DELETE' }).then(load)} className="ws-btn-danger p-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </div>
                </div>
                <div className="font-mono text-[10.5px] text-ws-muted">{s.url || s.command}</div>
                <div className="flex flex-wrap gap-1">{(s.discovered_tools || []).map((t: string) => <span key={t} className="ws-badge">{t}</span>)}</div>
                {s.last_error && <div className="text-rose-400 text-[11px]">{s.last_error}</div>}
              </div>
            ))}
          </div>

          <div className="ws-card p-3 space-y-1.5">
            <div className="font-semibold">Yerleşik Güvenli Araç Kataloğu</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {builtinTools.map((t) => (
                <div key={t.name} className="p-2 rounded bg-ws-elev border border-ws-border">
                  <div className="font-mono text-teal-400">{t.name}</div>
                  <div className="text-[11px] text-ws-muted">{t.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="ws-card p-3 space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input value={skForm.name} onChange={(e) => setSkForm({ ...skForm, name: e.target.value })} placeholder="Skill adı" className="ws-input" />
              <input value={skForm.category} onChange={(e) => setSkForm({ ...skForm, category: e.target.value })} placeholder="Kategori" className="ws-input" />
              <input value={skForm.version} onChange={(e) => setSkForm({ ...skForm, version: e.target.value })} placeholder="Sürüm" className="ws-input" />
              <button onClick={async () => { if (!skForm.name.trim()) return; await api('/api/skills', { method: 'POST', body: JSON.stringify(skForm) }); setSkForm({ name: '', category: 'development', description: '', version: '1.0.0', content: '' }); load(); }} className="ws-btn-primary justify-center"><Plus className="w-3.5 h-3.5" />Skill Ekle</button>
              <input value={skForm.description} onChange={(e) => setSkForm({ ...skForm, description: e.target.value })} placeholder="Kısa açıklama" className="ws-input md:col-span-4" />
              <textarea rows={3} value={skForm.content} onChange={(e) => setSkForm({ ...skForm, content: e.target.value })} placeholder="Skill içeriği (Markdown talimatları)..." className="ws-input md:col-span-4 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {skills.map((sk) => (
              <div key={sk.id} className="ws-card p-3 space-y-1.5">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-semibold">{sk.name}</span>
                    <span className="ws-badge ml-2">{sk.category} · v{sk.version}</span>
                  </div>
                  <button onClick={() => api(`/api/skills/${sk.id}`, { method: 'DELETE' }).then(load)} className="ws-btn-danger p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <div className="text-ws-muted text-[11px]">{sk.description}</div>
                <pre className="bg-ws-elev border border-ws-border rounded p-2 text-[11px] font-mono whitespace-pre-wrap max-h-36 overflow-auto">{sk.content}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
