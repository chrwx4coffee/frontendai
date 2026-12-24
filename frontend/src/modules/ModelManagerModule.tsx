import { useEffect, useState } from 'react';
import { Cpu, Plus, TestTube2, Trash2, RefreshCw, Flame } from 'lucide-react';
import { api } from '../api/client';
import type { ModelProvider } from '../types';

export default function ModelManagerModule() {
  const [models, setModels] = useState<ModelProvider[]>([]);
  const [colab, setColab] = useState<any>(null);
  const [form, setForm] = useState({ name: '', provider_type: 'ollama', model_id: '', base_url: '', api_key: '', priority: 40 });
  const [testResult, setTestResult] = useState<Record<string, string>>({});

  const load = async () => {
    const [m, c] = await Promise.all([api('/api/models'), api('/api/colab/status')]);
    setModels(m.models);
    setColab(c);
  };

  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!form.name.trim() || !form.model_id.trim()) return;
    await api('/api/models', { method: 'POST', body: JSON.stringify(form) });
    setForm({ name: '', provider_type: 'ollama', model_id: '', base_url: '', api_key: '', priority: 40 });
    load();
  };

  const test = async (id: string) => {
    const r = await api(`/api/models/${id}/test`, { method: 'POST' });
    setTestResult((p) => ({ ...p, [id]: r.online ? `OK (${r.latency_ms} ms)` : `Hata: ${r.error}` }));
    load();
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      {/* Google Colab Live Telemetry Card */}
      <div className="ws-card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <span className={`w-2.5 h-2.5 rounded-full ${colab?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <span>Google Colab GPU Worker</span>
            <span className="ws-badge">{colab?.connected ? 'Bağlı' : 'Çevrimdışı (VPS çalışmaya devam ediyor)'}</span>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => api('/api/colab/warmup', { method: 'POST' }).then(load)} className="ws-btn"><Flame className="w-3.5 h-3.5 text-amber-400" />Model Isıt</button>
            <button onClick={load} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" />Yenile</button>
          </div>
        </div>
        {colab?.connected ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-[11px]">
            <div className="p-2 rounded bg-ws-elev border border-ws-border">GPU: {colab.gpu?.name || '-'}</div>
            <div className="p-2 rounded bg-ws-elev border border-ws-border">VRAM: {colab.gpu?.memory_used_mb ?? '-'} / {colab.gpu?.memory_total_mb ?? '-'} MB</div>
            <div className="p-2 rounded bg-ws-elev border border-ws-border">Kullanım: %{colab.gpu?.utilization_percent ?? '-'}</div>
            <div className="p-2 rounded bg-ws-elev border border-ws-border">Gecikme: {colab.latency_ms} ms</div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="text-ws-muted">Colab bağlı değil. Colab notebook içinde <code>colab/start_colab.sh</code> çalıştırın veya şu reverse SSH tünelini açın:</div>
            <pre className="bg-[#0a0c0f] border border-ws-border rounded p-2 font-mono text-[11px] overflow-x-auto text-teal-400">{colab?.tunnel_cmd || ''}</pre>
          </div>
        )}
      </div>

      {/* Add Provider */}
      <div className="ws-card p-3 flex flex-wrap gap-2 items-center">
        <Cpu className="w-4 h-4 text-teal-400" />
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Sağlayıcı adı" className="ws-input" />
        <select value={form.provider_type} onChange={(e) => setForm({ ...form, provider_type: e.target.value })} className="ws-input">
          {['colab', 'ollama', 'llamacpp', 'vllm', 'lmstudio', 'openai', 'external', 'local_gpu'].map((t) => <option key={t}>{t}</option>)}
        </select>
        <input value={form.model_id} onChange={(e) => setForm({ ...form, model_id: e.target.value })} placeholder="Model ID" className="ws-input" />
        <input value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder="Base URL" className="ws-input flex-1 min-w-[180px]" />
        <input type="password" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder="API Key (şifrelenir)" className="ws-input w-36" />
        <button onClick={add} className="ws-btn-primary"><Plus className="w-3.5 h-3.5" />Ekle</button>
      </div>

      {/* Provider Table */}
      <div className="ws-card overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-ws-border text-left text-ws-muted">
              <th className="p-2">Ad / Model</th>
              <th className="p-2">Tür</th>
              <th className="p-2">Quant / Ctx</th>
              <th className="p-2">Durum</th>
              <th className="p-2">Hız / Token</th>
              <th className="p-2">Öncelik</th>
              <th className="p-2 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m.id} className="border-b border-ws-border/60">
                <td className="p-2">
                  <div className="font-semibold">{m.name} {m.is_default && <span className="ws-badge text-teal-400 ml-1">varsayılan</span>}</div>
                  <div className="font-mono text-[10.5px] text-ws-muted">{m.model_id} · {m.base_url}</div>
                  {testResult[m.id] && <div className="text-[10.5px] text-teal-400 font-mono">{testResult[m.id]}</div>}
                </td>
                <td className="p-2"><span className="ws-badge">{m.provider_type}</span></td>
                <td className="p-2 font-mono text-ws-muted">{m.quantization || '-'} / {m.context_window}</td>
                <td className="p-2">{m.last_status} ({m.last_latency_ms}ms)</td>
                <td className="p-2 font-mono text-ws-muted">{m.last_tokens_per_sec} tok/s · {m.total_prompt_tokens + m.total_completion_tokens} tok</td>
                <td className="p-2 font-mono">{m.priority}</td>
                <td className="p-2 text-right space-x-1">
                  <button onClick={() => test(m.id)} className="ws-btn py-0.5"><TestTube2 className="w-3 h-3" />Test</button>
                  <button onClick={() => api(`/api/models/${m.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !m.is_active }) }).then(load)} className="ws-btn py-0.5">{m.is_active ? 'Pasifleştir' : 'Aktifleştir'}</button>
                  <button onClick={() => api(`/api/models/${m.id}`, { method: 'DELETE' }).then(load)} className="ws-btn-danger py-0.5"><Trash2 className="w-3 h-3" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
