import { useEffect, useState } from 'react';
import { Shield, KeyRound, HardDrive, FileText, Download } from 'lucide-react';
import { api, fmtBytes } from '../api/client';
import type { UserInfo } from '../types';

export default function SettingsModule({ user, onRefreshUser }: { user: UserInfo; onRefreshUser: () => void }) {
  const [tab, setTab] = useState<'security' | 'audit' | 'backups' | 'users'>('security');
  const [audit, setAudit] = useState<any[]>([]);
  const [backups, setBackups] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [msg, setMsg] = useState('');

  const loadTab = async (t = tab) => {
    if (t === 'audit') setAudit((await api('/api/audit-logs?limit=150')).logs);
    if (t === 'backups' && user.role === 'admin') setBackups((await api('/api/backups')).backups);
    if (t === 'users' && user.role === 'admin') setUsers((await api('/api/users')).users);
  };

  useEffect(() => { loadTab(); }, [tab]);

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs">
      <div className="flex flex-wrap gap-2 border-b border-ws-border pb-2">
        <button onClick={() => setTab('security')} className={tab === 'security' ? 'ws-btn-primary' : 'ws-btn'}><KeyRound className="w-3.5 h-3.5" />Güvenlik &amp; 2FA</button>
        <button onClick={() => setTab('audit')} className={tab === 'audit' ? 'ws-btn-primary' : 'ws-btn'}><FileText className="w-3.5 h-3.5" />Denetim Kayıtları</button>
        {user.role === 'admin' && <button onClick={() => setTab('backups')} className={tab === 'backups' ? 'ws-btn-primary' : 'ws-btn'}><HardDrive className="w-3.5 h-3.5" />Yedekleme</button>}
        {user.role === 'admin' && <button onClick={() => setTab('users')} className={tab === 'users' ? 'ws-btn-primary' : 'ws-btn'}><Shield className="w-3.5 h-3.5" />Kullanıcılar</button>}
      </div>

      {msg && <div className="px-3 py-2 rounded bg-teal-500/10 border border-teal-500/30 text-teal-300">{msg}</div>}

      {tab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="ws-card p-4 space-y-2.5">
            <h3 className="font-semibold">Şifre Değiştir</h3>
            <input type="password" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} placeholder="Mevcut şifre" className="ws-input w-full" />
            <input type="password" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} placeholder="Yeni şifre (en az 8 karakter)" className="ws-input w-full" />
            <button onClick={async () => {
              try {
                await api('/api/auth/password', { method: 'POST', body: JSON.stringify(pwForm) });
                setMsg('Şifre güncellendi. Güvenlik için yeniden giriş yapabilirsiniz.');
                setPwForm({ current_password: '', new_password: '' });
              } catch (e: any) { setMsg(e.message); }
            }} className="ws-btn-primary">Güncelle</button>
          </div>

          <div className="ws-card p-4 space-y-2.5">
            <h3 className="font-semibold">İki Faktörlü Doğrulama (TOTP 2FA)</h3>
            <div>Durum: <span className={user.totp_enabled ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>{user.totp_enabled ? 'Aktif' : 'Pasif'}</span></div>
            {!user.totp_enabled && !totpSetup && (
              <button onClick={async () => setTotpSetup(await api('/api/auth/2fa/setup', { method: 'POST' }))} className="ws-btn-primary">2FA Kurulumunu Başlat</button>
            )}
            {totpSetup && (
              <div className="space-y-2">
                <div className="text-ws-muted">Authenticator uygulamanıza şu anahtarı ekleyin:</div>
                <pre className="p-2 rounded bg-ws-elev font-mono select-all">{totpSetup.secret}</pre>
                <div className="flex gap-2">
                  <input value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="6 haneli kod" className="ws-input flex-1" />
                  <button onClick={async () => {
                    await api('/api/auth/2fa/verify', { method: 'POST', body: JSON.stringify({ code: totpCode }) });
                    setTotpSetup(null); setTotpCode(''); setMsg('2FA etkinleştirildi.'); onRefreshUser();
                  }} className="ws-btn-primary">Doğrula</button>
                </div>
              </div>
            )}
            {user.totp_enabled && (
              <div className="flex gap-2">
                <input value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="Kapatmak için TOTP kodu" className="ws-input flex-1" />
                <button onClick={async () => {
                  await api('/api/auth/2fa/disable', { method: 'POST', body: JSON.stringify({ code: totpCode }) });
                  setTotpCode(''); setMsg('2FA kapatıldı.'); onRefreshUser();
                }} className="ws-btn-danger">Kapat</button>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="ws-card overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-ws-border text-left text-ws-muted">
                <th className="p-2">Zaman</th><th className="p-2">Kullanıcı</th><th className="p-2">İşlem</th><th className="p-2">Hedef</th><th className="p-2">Durum</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id} className="border-b border-ws-border/50 font-mono text-[11px]">
                  <td className="p-2 text-ws-muted">{a.created_at.slice(0, 19).replace('T', ' ')}</td>
                  <td className="p-2">{a.agent_name || a.username}</td>
                  <td className="p-2">{a.action}</td>
                  <td className="p-2 truncate max-w-xs">{a.target}</td>
                  <td className="p-2">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'backups' && (
        <div className="space-y-3">
          <button onClick={async () => { await api('/api/backups/create', { method: 'POST' }); loadTab('backups'); }} className="ws-btn-primary">Yeni Yedek Oluştur</button>
          <div className="ws-card divide-y divide-ws-border/60">
            {backups.map((b) => (
              <div key={b.name} className="p-3 flex items-center justify-between font-mono">
                <span>{b.name} ({fmtBytes(b.size)})</span>
                <a href={`/api/backups/${encodeURIComponent(b.name)}`} className="ws-btn"><Download className="w-3.5 h-3.5" />İndir</a>
              </div>
            ))}
            {!backups.length && <div className="p-4 text-ws-muted">Henüz yedek alınmadı.</div>}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="ws-card divide-y divide-ws-border/60">
          {users.map((u) => (
            <div key={u.id} className="p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold">{u.username} <span className="ws-badge ml-1">{u.role}</span></div>
                <div className="text-[11px] text-ws-muted">{u.email} · 2FA: {u.totp_enabled ? 'Aktif' : 'Pasif'}</div>
              </div>
              <span className="ws-badge">{u.is_active ? 'Aktif' : 'Pasif'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
