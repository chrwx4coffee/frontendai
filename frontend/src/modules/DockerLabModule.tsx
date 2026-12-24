import { useEffect, useState } from 'react';
import { Container, Play, Square, RotateCcw, Trash2, Plus, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import XTermPane from '../components/XTermPane';

interface Props {
  initialLabPath?: string;
  projectId?: string;
}

export default function DockerLabModule({ initialLabPath = '', projectId }: Props) {
  const [labs, setLabs] = useState<any[]>([]);
  const [dockerInfo, setDockerInfo] = useState<any>(null);
  const [active, setActive] = useState<any>(null);
  const [logs, setLogs] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [name, setName] = useState('');
  const [image, setImage] = useState('python:3.12-alpine');

  const load = async () => {
    const d = await api('/api/docker-labs');
    setLabs(d.labs);
    setDockerInfo(d.docker);
    if (active) {
      const updated = d.labs.find((l: any) => l.id === active.id);
      if (updated) setActive(updated);
    }
  };

  useEffect(() => { load(); }, []);

  const inspect = async (lab: any) => {
    setActive(lab);
    const [lg, st] = await Promise.all([
      api(`/api/docker-labs/${lab.id}/logs`),
      api(`/api/docker-labs/${lab.id}/stats`),
    ]);
    setLogs(lg.logs);
    setStats(st);
  };

  const create = async () => {
    if (!name.trim()) return;
    await api('/api/docker-labs', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), image_tag: image, lab_path: initialLabPath, project_id: projectId || null }),
    });
    setName('');
    load();
  };

  const action = async (id: string, act: string) => {
    await api(`/api/docker-labs/${id}/${act}`, { method: 'POST' });
    load();
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      <div className="ws-card p-3 flex flex-wrap items-center gap-2">
        <Container className="w-4 h-4 text-teal-400" />
        <span className="font-semibold">Docker Lab Manager</span>
        <span className="ws-badge">{dockerInfo?.available ? `Docker ${dockerInfo.server_version} · ${dockerInfo.network_name}` : 'Docker kapalı'}</span>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Lab adı..." className="ws-input w-40" />
          <input value={image} onChange={(e) => setImage(e.target.value)} className="ws-input w-44 font-mono" />
          <button onClick={create} className="ws-btn-primary"><Plus className="w-3.5 h-3.5" />Oluştur</button>
          <button onClick={load} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div className="text-[11px] text-ws-muted px-1">
        Güvenlik politikası: Tüm eğitim container'ları <code className="text-teal-400">internal=true</code> izole ağında, <code>cap_drop: ALL</code>, <code>no-new-privileges</code>, non-root ve CPU/RAM limitleriyle çalışır. Host dosya sistemi veya Docker soketi bağlanmaz.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {labs.map((l) => (
          <div key={l.id} className={`ws-card p-3 space-y-2 ${active?.id === l.id ? 'border-teal-500/60' : ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold">{l.name}</div>
                <div className="text-[11px] text-ws-muted font-mono">{l.image_tag} · {l.memory_limit_mb}MB · {l.cpu_limit} CPU · {l.status}</div>
              </div>
              <div className="flex gap-1">
                {l.status !== 'running' && <button onClick={() => action(l.id, 'start')} className="ws-btn p-1.5" title="Başlat"><Play className="w-3.5 h-3.5 text-emerald-400" /></button>}
                {l.status === 'running' && <button onClick={() => action(l.id, 'stop')} className="ws-btn p-1.5" title="Durdur"><Square className="w-3.5 h-3.5 text-amber-400" /></button>}
                <button onClick={() => action(l.id, 'reset')} className="ws-btn p-1.5" title="Başlangıç durumuna döndür"><RotateCcw className="w-3.5 h-3.5" /></button>
                <button onClick={async () => { await api(`/api/docker-labs/${l.id}`, { method: 'DELETE' }); load(); }} className="ws-btn-danger p-1.5" title="Sil"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            {l.last_error && <div className="text-rose-400 text-[11px] font-mono">{l.last_error}</div>}
            <button onClick={() => inspect(l)} className="ws-btn w-full justify-center">Loglar, Kaynaklar &amp; Terminal</button>
          </div>
        ))}
        {!labs.length && <div className="ws-card p-6 text-center text-ws-muted col-span-full">Henüz Docker eğitim ortamı oluşturulmadı.</div>}
      </div>

      {active && (
        <div className="ws-card p-3 space-y-2">
          <div className="flex items-center justify-between font-semibold">
            <span>{active.name}</span>
            {stats && <span className="font-mono text-[11px] text-ws-muted">CPU: {stats.cpu_percent}% · RAM: {stats.memory_mb} / {stats.memory_limit_mb} MB</span>}
          </div>
          {active.status === 'running' && (
            <div className="h-56 border border-ws-border rounded overflow-hidden">
              <XTermPane endpoint={`/api/docker-labs/ws/${active.id}`} />
            </div>
          )}
          <pre className="bg-[#0a0c0f] border border-ws-border rounded p-2 text-[11px] font-mono max-h-40 overflow-auto">{logs || 'Log çıktısı yok.'}</pre>
        </div>
      )}
    </div>
  );
}
