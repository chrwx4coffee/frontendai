import { useEffect, useState } from 'react';
import {
  Home, FolderOpen, MessageSquare, Code2, Globe, BookOpen, GraduationCap,
  Container, Bot, GitMerge, ShieldAlert, Blocks, Sparkles, Cpu, Activity,
  Settings, Search, Sun, Moon, LogOut, PanelLeft, PanelRight,
  Folder, Star, Share2, Archive, Trash2, Clock, FolderKanban,
} from 'lucide-react';
import { api, fmtBytes } from './api/client';
import type { ModuleKey, UserInfo } from './types';
import CommandPalette from './components/CommandPalette';
import DashboardModule from './modules/DashboardModule';
import FileExplorerModule from './modules/FileExplorerModule';
import DevStudioModule from './modules/DevStudioModule';
import ChatModule from './modules/ChatModule';
import ResearchModule from './modules/ResearchModule';
import KnowledgeBaseModule from './modules/KnowledgeBaseModule';
import LearningCenterModule from './modules/LearningCenterModule';
import DockerLabModule from './modules/DockerLabModule';
import AgentManagerModule from './modules/AgentManagerModule';
import OrchestratorModule from './modules/OrchestratorModule';
import SecurityWorkspaceModule from './modules/SecurityWorkspaceModule';
import McpSkillsModule from './modules/McpSkillsModule';
import ModelManagerModule from './modules/ModelManagerModule';
import SystemMonitorModule from './modules/SystemMonitorModule';
import SettingsModule from './modules/SettingsModule';

const MODULE_LIST: { key: ModuleKey; label: string; icon: any }[] = [
  { key: 'dashboard', label: 'Ana Ekran', icon: Home },
  { key: 'files', label: 'Dosya Yöneticisi', icon: FolderOpen },
  { key: 'chat', label: 'AI Chat', icon: MessageSquare },
  { key: 'studio', label: 'AI Dev Studio', icon: Code2 },
  { key: 'research', label: 'Research Center', icon: Globe },
  { key: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { key: 'learning', label: 'Learning Center', icon: GraduationCap },
  { key: 'labs', label: 'Docker Lab Manager', icon: Container },
  { key: 'agents', label: 'Agent Management', icon: Bot },
  { key: 'orchestrator', label: 'Orchestrator', icon: GitMerge },
  { key: 'security', label: 'Security Workspace', icon: ShieldAlert },
  { key: 'mcp', label: 'MCP & Tools', icon: Blocks },
  { key: 'skills', label: 'Skills', icon: Sparkles },
  { key: 'models', label: 'Model Manager', icon: Cpu },
  { key: 'monitor', label: 'System Monitor', icon: Activity },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const LEFT_SECTIONS = [
  { label: 'Dosyalarım', path: 'dosyalarim', icon: Folder },
  { label: 'Projelerim', path: 'projelerim', icon: FolderKanban },
  { label: 'Araştırmalarım', path: 'arastirmalarim', icon: Globe },
  { label: 'Eğitimlerim', path: 'egitimlerim', icon: GraduationCap },
  { label: 'Bilgi Kütüphanem', path: 'bilgi-kutuphanem', icon: BookOpen },
  { label: 'Docker Labs', path: 'docker-labs', icon: Container },
  { label: 'Paylaşılanlar', path: 'paylasilan', icon: Share2 },
  { label: 'Arşiv', path: 'arsiv', icon: Archive },
];

export default function App() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeMod, setActiveMod] = useState<ModuleKey>('dashboard');
  const [modPayload, setModPayload] = useState<any>({});
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('ws_theme') !== 'light');
  const [storageStats, setStorageStats] = useState<any>(null);
  const [colabConnected, setColabConnected] = useState(false);

  const loadMe = async () => {
    try {
      const d = await api('/api/auth/me');
      setUser(d.user);
      const [st, cb] = await Promise.all([api('/api/files/stats'), api('/api/colab/status')]);
      setStorageStats(st);
      setColabConnected(Boolean(cb.connected));
    } catch {
      setUser(null);
    } finally {
      setAuthChecked(true);
    }
  };

  useEffect(() => {
    loadMe();
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('light', !dark);
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('ws_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const navigate = (mod: ModuleKey, payload: any = {}) => {
    setActiveMod(mod);
    setModPayload(payload);
  };

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  if (!authChecked) return <div className="h-full flex items-center justify-center text-ws-muted text-xs">Yükleniyor...</div>;
  if (!user) return <div className="h-full flex items-center justify-center text-ws-muted text-xs">Oturum bulunamadı.</div>;

  const activeTitle = MODULE_LIST.find((m) => m.key === activeMod)?.label || 'AI Workspace';

  return (
    <div className="h-full flex flex-col bg-ws-bg text-ws-text overflow-hidden">
      {/* Top Bar */}
      <header className="h-10 shrink-0 px-2.5 border-b border-ws-border bg-ws-panel flex items-center gap-2 select-none">
        <button onClick={() => setLeftOpen((v) => !v)} className="p-1.5 rounded hover:bg-ws-hover text-ws-muted" title="Sol menü"><PanelLeft className="w-4 h-4" /></button>
        <div className="flex items-center gap-1.5 font-semibold text-xs pr-2 border-r border-ws-border">
          <span className="w-2 h-2 rounded-full bg-teal-500" />
          <span>AI Workspace</span>
        </div>
        <span className="text-xs text-ws-muted truncate">{activeTitle}</span>

        <button onClick={() => setPaletteOpen(true)} className="ml-auto flex items-center gap-2 px-2.5 py-1 rounded border border-ws-border bg-ws-bg text-ws-muted hover:text-ws-text text-xs">
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Global Arama...</span>
          <kbd className="text-[10px] font-mono px-1 rounded bg-ws-elev border border-ws-border">Ctrl+K</kbd>
        </button>

        <button onClick={() => navigate('models')} className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded border border-ws-border bg-ws-elev text-[11px]">
          <span className={`w-1.5 h-1.5 rounded-full ${colabConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span>Colab: {colabConnected ? 'Bağlı' : 'Offline'}</span>
        </button>

        <button onClick={() => setDark((d) => !d)} className="p-1.5 rounded hover:bg-ws-hover text-ws-muted" title="Tema">
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <span className="hidden sm:inline text-[11px] text-ws-muted px-1">{user.username}</span>
        <button onClick={logout} className="p-1.5 rounded hover:bg-ws-hover text-ws-muted hover:text-rose-400" title="Çıkış"><LogOut className="w-4 h-4" /></button>
        <button onClick={() => setRightOpen((v) => !v)} className="p-1.5 rounded hover:bg-ws-hover text-ws-muted" title="Modül paneli"><PanelRight className="w-4 h-4" /></button>
      </header>

      {/* Main 3-Pane Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Panel */}
        {leftOpen && (
          <aside className="w-52 shrink-0 border-r border-ws-border bg-ws-panel flex flex-col min-h-0">
            <div className="px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-ws-muted border-b border-ws-border">
              Dosyalar &amp; Projeler
            </div>
            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {LEFT_SECTIONS.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.path}
                    onClick={() => navigate('files', { path: s.path })}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left text-xs text-ws-text/90"
                  >
                    <Icon className="w-3.5 h-3.5 text-ws-muted shrink-0" />
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
              <div className="border-t border-ws-border my-2" />
              <button onClick={() => navigate('files', { path: '' })} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left text-xs text-ws-muted"><Clock className="w-3.5 h-3.5" />Son Kullanılanlar</button>
              <button onClick={() => navigate('files', { path: '' })} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left text-xs text-ws-muted"><Star className="w-3.5 h-3.5" />Favoriler</button>
              <button onClick={() => navigate('files', { path: '' })} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-ws-hover text-left text-xs text-ws-muted"><Trash2 className="w-3.5 h-3.5" />Çöp Kutusu</button>
            </div>
            {storageStats && (
              <div className="p-2.5 border-t border-ws-border text-[10.5px] space-y-1">
                <div className="flex justify-between text-ws-muted">
                  <span>Depolama</span>
                  <span className="font-mono">{fmtBytes(storageStats.used_bytes)}</span>
                </div>
                <div className="h-1 bg-ws-elev rounded overflow-hidden">
                  <div className="h-full bg-teal-500" style={{ width: `${Math.min(100, Math.max(2, (storageStats.used_bytes / storageStats.quota_bytes) * 100))}%` }} />
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Center Active Module */}
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-ws-bg">
          {activeMod === 'dashboard' && <DashboardModule onNavigate={navigate} />}
          {activeMod === 'files' && <FileExplorerModule initialPath={modPayload.path} initialSearch={modPayload.search} onNavigate={navigate} />}
          {activeMod === 'studio' && <DevStudioModule projectId={modPayload.projectId} terminalPath={modPayload.terminalPath} />}
          {activeMod === 'chat' && <ChatModule initialChatId={modPayload.chatId} />}
          {activeMod === 'research' && <ResearchModule initialSessionId={modPayload.sessionId} onNavigate={navigate} />}
          {activeMod === 'knowledge' && <KnowledgeBaseModule initialKbId={modPayload.kbId} onNavigate={navigate} />}
          {activeMod === 'learning' && <LearningCenterModule projectId={modPayload.projectId} onNavigate={navigate} />}
          {activeMod === 'labs' && <DockerLabModule initialLabPath={modPayload.labPath} projectId={modPayload.projectId} />}
          {activeMod === 'agents' && <AgentManagerModule />}
          {activeMod === 'orchestrator' && <OrchestratorModule />}
          {activeMod === 'security' && <SecurityWorkspaceModule />}
          {activeMod === 'mcp' && <McpSkillsModule initialTab="mcp" />}
          {activeMod === 'skills' && <McpSkillsModule initialTab="skills" />}
          {activeMod === 'models' && <ModelManagerModule />}
          {activeMod === 'monitor' && <SystemMonitorModule />}
          {activeMod === 'settings' && <SettingsModule user={user} onRefreshUser={loadMe} />}
        </main>

        {/* Right Application Modules Dock */}
        {rightOpen && (
          <aside className="w-48 shrink-0 border-l border-ws-border bg-ws-panel flex flex-col min-h-0">
            <div className="px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-ws-muted border-b border-ws-border">
              Modüller
            </div>
            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {MODULE_LIST.map((m) => {
                const Icon = m.icon;
                const active = activeMod === m.key;
                return (
                  <button
                    key={m.key}
                    onClick={() => navigate(m.key)}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-xs transition ${
                      active ? 'bg-teal-500/15 text-teal-400 font-medium' : 'text-ws-muted hover:bg-ws-hover hover:text-ws-text'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={navigate} />
    </div>
  );
}
