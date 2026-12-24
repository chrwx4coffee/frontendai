import { useEffect, useState } from 'react';
import { GitMerge, Play, Pause, XCircle, Check, X, RefreshCw } from 'lucide-react';
import { api } from '../api/client';

const COLUMNS = ['backlog', 'queued', 'running', 'waiting_approval', 'completed', 'failed'];

export default function OrchestratorModule() {
  const [plans, setPlans] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [goal, setGoal] = useState('');
  const [view, setView] = useState<'kanban' | 'graph'>('kanban');

  const load = async () => {
    const [pl, ap] = await Promise.all([api('/api/orchestrator/plans'), api('/api/approvals?status=pending')]);
    setPlans(pl.plans);
    setApprovals(ap.approvals);
    if (active) {
      const updated = pl.plans.find((x: any) => x.id === active.id);
      if (updated) setActive(updated);
    } else if (pl.plans[0]) setActive(pl.plans[0]);
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [active?.id]);

  const createPlan = async () => {
    if (!goal.trim()) return;
    const r = await api('/api/orchestrator/plans', { method: 'POST', body: JSON.stringify({ goal: goal.trim(), max_concurrency: 1 }) });
    setGoal('');
    setActive(r.plan);
    load();
  };

  const decide = async (id: string, decision: 'approved' | 'rejected') => {
    await api(`/api/approvals/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision }) });
    load();
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      <div className="ws-card p-3 flex flex-wrap gap-2 items-center">
        <GitMerge className="w-4 h-4 text-teal-400" />
        <input value={goal} onChange={(e) => setGoal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createPlan()} placeholder="Karmaşık proje veya görev hedefini yazın..." className="ws-input flex-1 min-w-[260px]" />
        <button onClick={createPlan} className="ws-btn-primary">Plan Oluştur</button>
        <button onClick={load} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" /></button>
      </div>

      {approvals.length > 0 && (
        <div className="ws-card p-3 border-amber-500/50 space-y-2">
          <div className="font-semibold text-amber-400">Onay Bekleyen İşlemler ({approvals.length})</div>
          {approvals.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-2 px-2.5 py-2 bg-ws-elev rounded border border-ws-border">
              <div>
                <div className="font-medium">{a.title}</div>
                <div className="text-[11px] text-ws-muted">{a.description}</div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => decide(a.id, 'approved')} className="ws-btn-primary py-1"><Check className="w-3.5 h-3.5" />Onayla</button>
                <button onClick={() => decide(a.id, 'rejected')} className="ws-btn-danger py-1"><X className="w-3.5 h-3.5" />Reddet</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select value={active?.id || ''} onChange={(e) => setActive(plans.find((p) => p.id === e.target.value))} className="ws-input">
          {!plans.length && <option value="">Plan yok</option>}
          {plans.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.status})</option>)}
        </select>
        {active && (
          <>
            <button onClick={() => api(`/api/orchestrator/plans/${active.id}/start`, { method: 'POST' }).then(load)} className="ws-btn-primary"><Play className="w-3.5 h-3.5" />Başlat</button>
            <button onClick={() => api(`/api/orchestrator/plans/${active.id}/control/pause`, { method: 'POST' }).then(load)} className="ws-btn"><Pause className="w-3.5 h-3.5" />Duraklat</button>
            <button onClick={() => api(`/api/orchestrator/plans/${active.id}/control/cancel`, { method: 'POST' }).then(load)} className="ws-btn-danger"><XCircle className="w-3.5 h-3.5" />İptal</button>
          </>
        )}
        <div className="ml-auto flex gap-1">
          <button onClick={() => setView('kanban')} className={view === 'kanban' ? 'ws-btn-primary' : 'ws-btn'}>Kanban</button>
          <button onClick={() => setView('graph')} className={view === 'graph' ? 'ws-btn-primary' : 'ws-btn'}>Bağımlılık Grafiği</button>
        </div>
      </div>

      {active && view === 'kanban' && (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
          {COLUMNS.map((col) => {
            const tasks = (active.tasks || []).filter((t: any) => t.status === col);
            return (
              <div key={col} className="ws-card p-2 space-y-2 min-h-[180px]">
                <div className="text-[11px] font-semibold uppercase text-ws-muted flex justify-between">
                  <span>{col}</span><span>{tasks.length}</span>
                </div>
                {tasks.map((t: any) => (
                  <div key={t.id} className="p-2 rounded bg-ws-elev border border-ws-border space-y-1">
                    <div className="font-medium">{t.title}</div>
                    <div className="text-[10px] text-teal-400 font-mono">{t.role_key} · {t.task_key}</div>
                    {t.depends_on?.length > 0 && <div className="text-[10px] text-ws-muted">Bağımlı: {t.depends_on.join(', ')}</div>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {active && view === 'graph' && (
        <div className="ws-card p-4 overflow-x-auto">
          <svg width={Math.max(700, (active.tasks?.length || 1) * 180)} height={220} className="block">
            {(active.tasks || []).map((t: any, idx: number) => {
              const x = 30 + idx * 170;
              const y = 80;
              const deps = (t.depends_on || []).map((dk: string) => (active.tasks || []).findIndex((o: any) => o.task_key === dk)).filter((i: number) => i >= 0);
              return (
                <g key={t.id}>
                  {deps.map((di: number) => (
                    <line key={`${di}-${idx}`} x1={30 + di * 170 + 140} y1={110} x2={x} y2={110} stroke="#14b8a6" strokeWidth="1.5" />
                  ))}
                  <rect x={x} y={y} width={140} height={60} rx={6} fill="#1a1e25" stroke={t.status === 'completed' ? '#10b981' : t.status === 'running' ? '#14b8a6' : '#2f3542'} strokeWidth="1.5" />
                  <text x={x + 10} y={y + 22} fill="#e5e7eb" fontSize="11" fontWeight="600">{t.task_key}: {t.title.slice(0, 14)}</text>
                  <text x={x + 10} y={y + 42} fill="#8b949e" fontSize="10">{t.role_key} · {t.status}</text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
