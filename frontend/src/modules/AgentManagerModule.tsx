import { useEffect, useState } from 'react';
import { Bot, Play, Pause, XCircle, RefreshCw, Save } from 'lucide-react';
import { api } from '../api/client';
import type { AgentInfo, ModelProvider } from '../types';

export default function AgentManagerModule() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [models, setModels] = useState<ModelProvider[]>([]);
  const [selected, setSelected] = useState<AgentInfo | null>(null);
  const [promptDraft, setPromptDraft] = useState('');
  const [promptMsg, setPromptMsg] = useState('');
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [a, m] = await Promise.all([api('/api/agents'), api('/api/models')]);
    setAgents(a.agents);
    setModels(m.models);
    if (selected) {
      const u = a.agents.find((x: AgentInfo) => x.id === selected.id);
      if (u) {
        setSelected(u);
        setPromptDraft(u.system_prompt || '');
      }
    } else if (a.agents[0]) {
      setSelected(a.agents[0]);
      setPromptDraft(a.agents[0].system_prompt || '');
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    setPromptDraft(selected?.system_prompt || '');
    setPromptMsg('');
  }, [selected?.id]);

  const savePrompt = async () => {
    if (!selected) return;
    const r = await api(`/api/agents/${selected.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ system_prompt: promptDraft }),
    });
    setSelected(r.agent);
    setAgents((prev) => prev.map((a) => (a.id === r.agent.id ? r.agent : a)));
    setPromptMsg('Sistem promptu kaydedildi.');
    setTimeout(() => setPromptMsg(''), 2500);
  };

  const runAgent = async () => {
    if (!selected || !instruction.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api(`/api/agents/${selected.id}/run`, { method: 'POST', body: JSON.stringify({ instruction: instruction.trim() }) });
      setSelected(r.agent);
      setInstruction('');
      load();
    } finally {
      setBusy(false);
    }
  };

  const ctrl = async (act: string) => {
    if (!selected) return;
    const r = await api(`/api/agents/${selected.id}/control/${act}`, { method: 'POST' });
    setSelected(r.agent);
    load();
  };

  return (
    <div className="h-full flex overflow-hidden">
      <aside className="w-72 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col">
        <div className="p-2.5 border-b border-ws-border flex justify-between items-center text-xs font-semibold">
          <span className="flex items-center gap-1.5"><Bot className="w-3.5 h-3.5 text-teal-400" />Ajanlar ({agents.length})</span>
          <button onClick={load} className="ws-btn p-1"><RefreshCw className="w-3 h-3" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {agents.map((a) => (
            <button key={a.id} onClick={() => setSelected(a)} className={`w-full text-left px-2.5 py-2 rounded text-xs ${selected?.id === a.id ? 'bg-teal-500/15 border border-teal-500/40' : 'hover:bg-ws-hover border border-transparent'}`}>
              <div className="flex items-center justify-between">
                <span className="font-medium truncate">{a.name}</span>
                <span className="ws-badge text-[10px]">{a.status}</span>
              </div>
              <div className="text-[10.5px] text-ws-muted truncate mt-0.5">{a.specialty}</div>
            </button>
          ))}
        </div>
      </aside>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {!selected ? (
          <div className="text-ws-muted">Bir ajan seçin.</div>
        ) : (
          <>
            <div className="ws-card p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">{selected.name} {selected.is_security_agent && <span className="ws-badge text-amber-400 ml-1">İzole Güvenlik Ajanı</span>}</h2>
                <p className="text-ws-muted text-[11.5px]">{selected.specialty}</p>
              </div>
              <div className="flex gap-1.5">
                <select
                  value={selected.model_provider_id || ''}
                  onChange={async (e) => {
                    const r = await api(`/api/agents/${selected.id}`, { method: 'PATCH', body: JSON.stringify({ model_provider_id: e.target.value || null }) });
                    setSelected(r.agent);
                  }}
                  className="ws-input"
                >
                  <option value="">Varsayılan Model</option>
                  {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <button onClick={() => ctrl('pause')} className="ws-btn"><Pause className="w-3.5 h-3.5" />Duraklat</button>
                <button onClick={() => ctrl('cancel')} className="ws-btn-danger"><XCircle className="w-3.5 h-3.5" />İptal</button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="ws-card p-2.5"><div className="text-ws-muted text-[11px]">Durum</div><div className="font-semibold mt-0.5">{selected.status}</div></div>
              <div className="ws-card p-2.5"><div className="text-ws-muted text-[11px]">Token Tüketimi</div><div className="font-semibold font-mono mt-0.5">{selected.total_tokens_used}</div></div>
              <div className="ws-card p-2.5"><div className="text-ws-muted text-[11px]">Toplam Süre</div><div className="font-semibold font-mono mt-0.5">{selected.total_runtime_sec}s</div></div>
              <div className="ws-card p-2.5"><div className="text-ws-muted text-[11px]">Yetkili Araçlar</div><div className="font-mono text-[10.5px] mt-0.5 truncate">{selected.allowed_tools.join(', ') || 'Yok'}</div></div>
            </div>

            <div className="ws-card p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold">System Prompt (Ajan Talimatı)</div>
                <div className="flex items-center gap-2">
                  {promptMsg && <span className="text-[11px] text-emerald-400">{promptMsg}</span>}
                  <button onClick={savePrompt} className="ws-btn-primary py-1"><Save className="w-3.5 h-3.5" />Kaydet</button>
                </div>
              </div>
              <textarea
                rows={4}
                value={promptDraft}
                onChange={(e) => setPromptDraft(e.target.value)}
                placeholder="Bu ajanın sistem talimatını yazın veya boş bırakın..."
                className="ws-input w-full font-mono text-[11.5px] resize-y"
              />
            </div>

            <div className="ws-card p-3 flex gap-2">
              <input value={instruction} onChange={(e) => setInstruction(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runAgent()} placeholder={`${selected.name} ajanına doğrudan talimat ver...`} className="ws-input flex-1" />
              <button onClick={runAgent} disabled={busy} className="ws-btn-primary"><Play className="w-3.5 h-3.5" />{busy ? 'Çalışıyor...' : 'Çalıştır'}</button>
            </div>

            <div className="ws-card p-3 space-y-2">
              <div className="font-semibold">Üretilen Çıktılar ({selected.outputs.length})</div>
              {!selected.outputs.length && <div className="text-ws-muted">Henüz çıktı yok.</div>}
              {selected.outputs.slice().reverse().map((o, i) => (
                <div key={i} className="p-2.5 rounded bg-ws-elev border border-ws-border space-y-1">
                  <div className="flex justify-between text-[10.5px] text-ws-muted font-mono"><span>{o.task}</span><span>{o.model}</span></div>
                  <pre className="whitespace-pre-wrap font-sans text-xs">{o.content}</pre>
                </div>
              ))}
            </div>

            {selected.error_logs.length > 0 && (
              <div className="ws-card p-3 space-y-1 border-rose-500/40">
                <div className="font-semibold text-rose-400">Hata Kayıtları</div>
                {selected.error_logs.map((e, i) => <div key={i} className="text-[11px] font-mono text-rose-300">{e.ts}: {e.error}</div>)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
