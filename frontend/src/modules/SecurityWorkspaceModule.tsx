import { useEffect, useState } from 'react';
import { ShieldAlert, Plus, Download, CheckCircle, AlertCircle } from 'lucide-react';
import { api } from '../api/client';

const SEV_COLOR: Record<string, string> = {
  Critical: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
  High: 'text-orange-400 border-orange-500/40 bg-orange-500/10',
  Medium: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
  Low: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
  Informational: 'text-ws-muted border-ws-border bg-ws-elev',
};

export default function SecurityWorkspaceModule() {
  const [projects, setProjects] = useState<any[]>([]);
  const [active, setActive] = useState<any>(null);
  const [findings, setFindings] = useState<any[]>([]);
  const [newAsset, setNewAsset] = useState('');
  const [findingForm, setFindingForm] = useState({ title: '', affected_asset: '', severity: 'Medium', cve_id: '', cwe_id: '', cvss_score: '', description: '', evidence: '', remediation: '', verification_status: 'ai_estimated' });

  const loadProjects = async () => {
    const d = await api('/api/security/projects');
    setProjects(d.projects);
    const chosen = (active && d.projects.find((p: any) => p.id === active.id)) || d.projects[0] || null;
    if (chosen) selectProj(chosen);
  };

  const selectProj = async (p: any) => {
    setActive(p);
    const fd = await api(`/api/security/projects/${p.id}/findings`);
    setFindings(fd.findings);
  };

  useEffect(() => { loadProjects(); }, []);

  const createProj = async () => {
    const name = prompt('Güvenlik değerlendirme proje adı:');
    if (!name) return;
    const r = await api('/api/security/projects', { method: 'POST', body: JSON.stringify({ name, authorized_assets: [] }) });
    await loadProjects();
    selectProj(r.project);
  };

  const addAsset = async () => {
    if (!active || !newAsset.trim()) return;
    const assets = [...(active.authorized_assets || []), { target: newAsset.trim(), type: 'host', owner: 'user' }];
    const r = await api(`/api/security/projects/${active.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: active.name, description: active.description, authorized_assets: assets, scope_rules: active.scope_rules }),
    });
    setActive(r.project);
    setNewAsset('');
  };

  const addFinding = async () => {
    if (!active || !findingForm.title.trim()) return;
    await api(`/api/security/projects/${active.id}/findings`, {
      method: 'POST',
      body: JSON.stringify({
        ...findingForm,
        cvss_score: findingForm.cvss_score ? parseFloat(findingForm.cvss_score) : null,
      }),
    });
    setFindingForm({ title: '', affected_asset: '', severity: 'Medium', cve_id: '', cwe_id: '', cvss_score: '', description: '', evidence: '', remediation: '', verification_status: 'ai_estimated' });
    selectProj(active);
  };

  const toggleVerify = async (f: any) => {
    const nextStatus = f.verification_status === 'verified' ? 'ai_estimated' : 'verified';
    await api(`/api/security/findings/${f.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...f, verification_status: nextStatus }),
    });
    selectProj(active);
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left: Security Projects & Authorized Assets */}
      <aside className="w-72 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col">
        <div className="p-2.5 border-b border-ws-border flex justify-between items-center text-xs font-semibold">
          <span className="flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5 text-rose-400" />Security Workspace</span>
          <button onClick={createProj} className="ws-btn-primary py-1 px-2"><Plus className="w-3 h-3" /></button>
        </div>
        <div className="p-2 space-y-1 border-b border-ws-border max-h-48 overflow-y-auto">
          {projects.map((p) => (
            <button key={p.id} onClick={() => selectProj(p)} className={`w-full text-left px-2.5 py-1.5 rounded text-xs ${active?.id === p.id ? 'bg-teal-500/15 text-teal-400' : 'hover:bg-ws-hover'}`}>
              {p.name}
            </button>
          ))}
          {!projects.length && <div className="text-[11px] text-ws-muted p-2">Yeni değerlendirme projesi oluşturun.</div>}
        </div>
        {active && (
          <div className="p-2.5 flex-1 overflow-y-auto space-y-2 text-xs">
            <div className="font-semibold text-[11px] uppercase text-ws-muted">Yetkilendirilmiş Varlıklar</div>
            <div className="flex gap-1">
              <input value={newAsset} onChange={(e) => setNewAsset(e.target.value)} placeholder="ör: lab.local" className="ws-input flex-1" />
              <button onClick={addAsset} className="ws-btn py-1">+</button>
            </div>
            {(active.authorized_assets || []).map((a: any, i: number) => (
              <div key={i} className="px-2 py-1 rounded bg-ws-elev border border-ws-border font-mono text-[11px]">{a.target}</div>
            ))}
            <div className="text-[10.5px] text-amber-400/90 mt-2">
              Geliştirme dosyaları bu çalışma alanından varsayılan olarak izoledir.
            </div>
          </div>
        )}
      </aside>

      {/* Center: Findings + Reports */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {!active ? (
          <div className="text-ws-muted text-center py-16">Soldan bir güvenlik projesi seçin veya oluşturun.</div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">{active.name}</h2>
                <div className="text-[11px] text-ws-muted">
                  Toplam: {findings.length} · Doğrulanmış: {findings.filter((f) => f.verification_status === 'verified').length} · AI Tahmini: {findings.filter((f) => f.verification_status === 'ai_estimated').length}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['pdf', 'html', 'md', 'json'] as const).map((fmt) => (
                  <a key={fmt} href={`/api/security/projects/${active.id}/report?format=${fmt}`} className="ws-btn">
                    <Download className="w-3.5 h-3.5" />{fmt.toUpperCase()}
                  </a>
                ))}
              </div>
            </div>

            {/* New finding form */}
            <div className="ws-card p-3 space-y-2">
              <div className="font-semibold">Yeni Bulgu Ekle</div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <input value={findingForm.title} onChange={(e) => setFindingForm({ ...findingForm, title: e.target.value })} placeholder="Bulgu başlığı" className="ws-input md:col-span-2" />
                <input value={findingForm.affected_asset} onChange={(e) => setFindingForm({ ...findingForm, affected_asset: e.target.value })} placeholder="Etkilenen varlık" className="ws-input" />
                <select value={findingForm.severity} onChange={(e) => setFindingForm({ ...findingForm, severity: e.target.value })} className="ws-input">
                  {['Critical', 'High', 'Medium', 'Low', 'Informational'].map((s) => <option key={s}>{s}</option>)}
                </select>
                <input value={findingForm.cve_id} onChange={(e) => setFindingForm({ ...findingForm, cve_id: e.target.value })} placeholder="CVE" className="ws-input" />
                <input value={findingForm.cwe_id} onChange={(e) => setFindingForm({ ...findingForm, cwe_id: e.target.value })} placeholder="CWE" className="ws-input" />
                <input value={findingForm.cvss_score} onChange={(e) => setFindingForm({ ...findingForm, cvss_score: e.target.value })} placeholder="CVSS (0-10)" className="ws-input" />
                <select value={findingForm.verification_status} onChange={(e) => setFindingForm({ ...findingForm, verification_status: e.target.value })} className="ws-input">
                  <option value="ai_estimated">AI Tahmini</option>
                  <option value="verified">Doğrulanmış</option>
                  <option value="false_positive">Yanlış Pozitif</option>
                </select>
                <textarea rows={2} value={findingForm.description} onChange={(e) => setFindingForm({ ...findingForm, description: e.target.value })} placeholder="Açıklama" className="ws-input md:col-span-2" />
                <textarea rows={2} value={findingForm.evidence} onChange={(e) => setFindingForm({ ...findingForm, evidence: e.target.value })} placeholder="Kanıt" className="ws-input md:col-span-2" />
                <input value={findingForm.remediation} onChange={(e) => setFindingForm({ ...findingForm, remediation: e.target.value })} placeholder="Çözüm önerisi" className="ws-input md:col-span-3" />
                <button onClick={addFinding} className="ws-btn-primary justify-center">Kaydet</button>
              </div>
            </div>

            {/* Findings Table */}
            <div className="ws-card overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-ws-border text-left text-ws-muted">
                    <th className="p-2">No</th>
                    <th className="p-2">Başlık</th>
                    <th className="p-2">Varlık</th>
                    <th className="p-2">Risk</th>
                    <th className="p-2">Doğrulama</th>
                    <th className="p-2">Durum</th>
                    <th className="p-2 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {findings.map((f) => (
                    <tr key={f.id} className="border-b border-ws-border/60">
                      <td className="p-2 font-mono">{f.finding_number}</td>
                      <td className="p-2 font-medium">{f.title}</td>
                      <td className="p-2 font-mono text-ws-muted">{f.affected_asset}</td>
                      <td className="p-2"><span className={`px-1.5 py-0.5 rounded border text-[10.5px] ${SEV_COLOR[f.severity] || ''}`}>{f.severity}</span></td>
                      <td className="p-2">
                        {f.verification_status === 'verified' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400"><CheckCircle className="w-3.5 h-3.5" />Doğrulanmış</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-400"><AlertCircle className="w-3.5 h-3.5" />{f.verification_status === 'false_positive' ? 'Yanlış Pozitif' : 'AI Tahmini'}</span>
                        )}
                      </td>
                      <td className="p-2 text-ws-muted">{f.remediation_status}</td>
                      <td className="p-2 text-right">
                        <button onClick={() => toggleVerify(f)} className="ws-btn py-0.5">{f.verification_status === 'verified' ? 'Geri Al' : 'Doğrula'}</button>
                      </td>
                    </tr>
                  ))}
                  {!findings.length && <tr><td colSpan={7} className="p-6 text-center text-ws-muted">Henüz bulgu yok.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
