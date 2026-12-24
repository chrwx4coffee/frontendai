import React, { useEffect, useState } from 'react';
import {
  Folder, FileText, Upload, FolderPlus, FilePlus, RefreshCw, Grid, List, Terminal,
  Trash2, Star, Download, Archive, ArrowUp, RotateCcw, Eye, Edit3, FolderGit2, X,
} from 'lucide-react';
import { api, fmtBytes } from '../api/client';
import type { FileItem, ModuleKey } from '../types';

interface Props {
  initialPath?: string;
  initialSearch?: string;
  onNavigate: (mod: ModuleKey, payload?: any) => void;
}

export default function FileExplorerModule({ initialPath = '', initialSearch = '', onNavigate }: Props) {
  const [cwd, setCwd] = useState(initialPath);
  const [items, setItems] = useState<FileItem[]>([]);
  const [view, setView] = useState<'list' | 'grid' | 'terminal'>('list');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<{ paths: string[]; mode: 'copy' | 'cut' } | null>(null);
  const [searchQ, setSearchQ] = useState(initialSearch);
  const [searchHits, setSearchHits] = useState<any[] | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [trashItems, setTrashItems] = useState<any[]>([]);
  const [preview, setPreview] = useState<any | null>(null);
  const [propsModal, setPropsModal] = useState<any | null>(null);
  const [versionsModal, setVersionsModal] = useState<{ path: string; versions: any[] } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; item: FileItem } | null>(null);
  const [msg, setMsg] = useState('');

  const loadDir = async (dir = cwd) => {
    setTrashOpen(false);
    setSearchHits(null);
    try {
      const d = await api(`/api/files/list?path=${encodeURIComponent(dir)}`);
      setCwd(d.path);
      setItems(d.items);
      setSelected(new Set());
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    if (initialSearch) {
      doSearch(initialSearch);
    } else {
      loadDir(initialPath);
    }
  }, [initialPath, initialSearch]);

  const doSearch = async (q = searchQ) => {
    if (!q.trim()) { loadDir(cwd); return; }
    const d = await api(`/api/files/search?q=${encodeURIComponent(q.trim())}&root=${encodeURIComponent(cwd)}`);
    setSearchHits(d.matches);
  };

  const loadTrash = async () => {
    setTrashOpen(true);
    const d = await api('/api/files/trash');
    setTrashItems(d.items);
  };

  const goUp = () => {
    if (!cwd) return;
    const parts = cwd.split('/').filter(Boolean);
    parts.pop();
    loadDir(parts.join('/'));
  };

  const createFolder = async () => {
    const name = prompt('Yeni klasör adı:');
    if (!name) return;
    const path = cwd ? `${cwd}/${name}` : name;
    await api('/api/files/folder', { method: 'POST', body: JSON.stringify({ path }) });
    loadDir(cwd);
  };

  const createFile = async () => {
    const name = prompt('Yeni dosya adı:');
    if (!name) return;
    const path = cwd ? `${cwd}/${name}` : name;
    await api('/api/files/write', { method: 'POST', body: JSON.stringify({ path, content: '', create_only: true }) });
    loadDir(cwd);
  };

  const uploadFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    for (const f of Array.from(fileList)) {
      const fd = new FormData();
      fd.append('folder', cwd || 'dosyalarim');
      fd.append('file', f);
      await api('/api/files/upload', { method: 'POST', body: fd });
    }
    loadDir(cwd);
  };

  const openItem = async (item: FileItem) => {
    if (item.is_dir) {
      loadDir(item.path);
      return;
    }
    const d = await api(`/api/files/read?path=${encodeURIComponent(item.path)}`);
    setPreview(d);
  };

  const savePreview = async () => {
    if (!preview) return;
    await api('/api/files/write', { method: 'POST', body: JSON.stringify({ path: preview.path, content: preview.content }) });
    setMsg(`Kaydedildi: ${preview.path}`);
    loadDir(cwd);
  };

  const trashSelected = async (paths: string[]) => {
    for (const p of paths) {
      await api('/api/files/trash', { method: 'POST', body: JSON.stringify({ path: p }) });
    }
    loadDir(cwd);
  };

  const renameItem = async (item: FileItem) => {
    const next = prompt('Yeni ad:', item.name);
    if (!next || next === item.name) return;
    const parent = item.path.includes('/') ? item.path.slice(0, item.path.lastIndexOf('/')) : '';
    const dst = parent ? `${parent}/${next}` : next;
    await api('/api/files/move', { method: 'POST', body: JSON.stringify({ source: item.path, destination: dst }) });
    loadDir(cwd);
  };

  const pasteClipboard = async () => {
    if (!clipboard) return;
    for (const src of clipboard.paths) {
      const name = src.split('/').pop() || 'item';
      const dst = cwd ? `${cwd}/${name}` : name;
      const endpoint = clipboard.mode === 'cut' ? '/api/files/move' : '/api/files/copy';
      await api(endpoint, { method: 'POST', body: JSON.stringify({ source: src, destination: dst }) });
    }
    if (clipboard.mode === 'cut') setClipboard(null);
    loadDir(cwd);
  };

  const zipSelected = async () => {
    const paths = Array.from(selected);
    if (!paths.length) return;
    const name = prompt('ZIP arşiv adı:', 'arsiv.zip');
    if (!name) return;
    const archive_path = cwd ? `${cwd}/${name}` : name;
    await api('/api/files/zip/create', { method: 'POST', body: JSON.stringify({ paths, archive_path }) });
    loadDir(cwd);
  };

  const extractZip = async (item: FileItem) => {
    const dest = cwd ? `${cwd}/${item.name.replace(/\.zip$/i, '')}` : item.name.replace(/\.zip$/i, '');
    await api('/api/files/zip/extract', { method: 'POST', body: JSON.stringify({ archive_path: item.path, destination: dest }) });
    loadDir(cwd);
  };

  const registerAsProject = async (item: FileItem) => {
    const res = await api('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name: item.name, root_path: item.path, kind: item.path.startsWith('egitimlerim/') ? 'education' : 'dev' }),
    });
    setMsg(`Proje kaydedildi: ${res.project.name}`);
    return res.project;
  };

  const workInFolder = async (item: FileItem) => {
    const proj = await registerAsProject(item);
    onNavigate('studio', { projectId: proj.id });
  };

  const openVersions = async (item: FileItem) => {
    const d = await api(`/api/files/versions?path=${encodeURIComponent(item.path)}`);
    setVersionsModal({ path: item.path, versions: d.versions });
  };

  const toggleFav = async (item: FileItem) => {
    await api('/api/files/favorite', { method: 'POST', body: JSON.stringify({ path: item.path, is_favorite: !item.is_favorite }) });
    loadDir(cwd);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    uploadFiles(e.dataTransfer.files);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onClick={() => setCtxMenu(null)}>
      {/* Toolbar */}
      <div className="shrink-0 p-2.5 border-b border-ws-border bg-ws-panel flex flex-wrap items-center gap-1.5">
        <button onClick={goUp} disabled={!cwd || trashOpen} className="ws-btn" title="Üst klasör"><ArrowUp className="w-3.5 h-3.5" /></button>
        <div className="px-2 py-1 rounded bg-ws-bg border border-ws-border font-mono text-[11px] text-ws-muted min-w-[140px]">
          /{trashOpen ? 'çöp-kutusu' : cwd}
        </div>
        <button onClick={createFolder} className="ws-btn"><FolderPlus className="w-3.5 h-3.5" />Klasör</button>
        <button onClick={createFile} className="ws-btn"><FilePlus className="w-3.5 h-3.5" />Dosya</button>
        <label className="ws-btn">
          <Upload className="w-3.5 h-3.5" />Yükle
          <input type="file" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
        </label>
        {selected.size > 0 && (
          <>
            <button onClick={() => setClipboard({ paths: Array.from(selected), mode: 'copy' })} className="ws-btn">Kopyala</button>
            <button onClick={() => setClipboard({ paths: Array.from(selected), mode: 'cut' })} className="ws-btn">Kes</button>
            <button onClick={zipSelected} className="ws-btn"><Archive className="w-3.5 h-3.5" />ZIP</button>
            <button onClick={() => trashSelected(Array.from(selected))} className="ws-btn-danger"><Trash2 className="w-3.5 h-3.5" />Sil ({selected.size})</button>
          </>
        )}
        {clipboard && <button onClick={pasteClipboard} className="ws-btn-primary">Yapıştır ({clipboard.paths.length})</button>}

        <div className="ml-auto flex items-center gap-1.5">
          <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doSearch()} placeholder="Dosya/içerik ara..." className="ws-input w-44" />
          <button onClick={loadTrash} className="ws-btn"><Trash2 className="w-3.5 h-3.5" />Çöp</button>
          <button onClick={() => loadDir(cwd)} className="ws-btn"><RefreshCw className="w-3.5 h-3.5" /></button>
          <div className="flex border border-ws-border rounded overflow-hidden">
            <button onClick={() => setView('grid')} className={`p-1.5 ${view === 'grid' ? 'bg-teal-600 text-white' : 'bg-ws-elev text-ws-muted'}`} title="Grid View"><Grid className="w-3.5 h-3.5" /></button>
            <button onClick={() => setView('list')} className={`p-1.5 ${view === 'list' ? 'bg-teal-600 text-white' : 'bg-ws-elev text-ws-muted'}`} title="List View"><List className="w-3.5 h-3.5" /></button>
            <button onClick={() => setView('terminal')} className={`p-1.5 ${view === 'terminal' ? 'bg-teal-600 text-white' : 'bg-ws-elev text-ws-muted'}`} title="Terminal View"><Terminal className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {msg && (
        <div className="px-3 py-1.5 bg-teal-500/10 border-b border-teal-500/30 text-teal-300 text-xs flex justify-between">
          <span>{msg}</span>
          <button onClick={() => setMsg('')}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {trashOpen ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold">Çöp Kutusu</h3>
              <button onClick={() => loadDir(cwd)} className="ws-btn">Dosyalara Dön</button>
            </div>
            {!trashItems.length && <div className="text-xs text-ws-muted py-6 text-center">Çöp kutusu boş.</div>}
            {trashItems.map((t) => (
              <div key={t.trash_key} className="ws-card px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-mono">{t.original_path}</span>
                <div className="flex gap-1.5">
                  <button onClick={async () => { await api(`/api/files/trash/${encodeURIComponent(t.trash_key)}/restore`, { method: 'POST' }); loadTrash(); }} className="ws-btn"><RotateCcw className="w-3.5 h-3.5" />Geri Yükle</button>
                  <button onClick={async () => { await api(`/api/files/trash/${encodeURIComponent(t.trash_key)}`, { method: 'DELETE' }); loadTrash(); }} className="ws-btn-danger">Kalıcı Sil</button>
                </div>
              </div>
            ))}
          </div>
        ) : searchHits ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold">Arama Sonuçları ({searchHits.length})</h3>
              <button onClick={() => { setSearchHits(null); setSearchQ(''); }} className="ws-btn">Temizle</button>
            </div>
            {searchHits.map((h) => (
              <button key={h.path} onClick={() => openItem({ path: h.path, name: h.name, is_dir: false, size: 0, mime: '', modified_at: '', is_favorite: false, is_archived: false, is_trashed: false })} className="w-full ws-card px-3 py-2 text-left hover:border-teal-500/50">
                <div className="font-mono text-xs text-teal-400">{h.path}</div>
                {h.snippet && <div className="text-[11px] text-ws-muted truncate mt-0.5">{h.snippet}</div>}
              </button>
            ))}
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
            {items.map((it) => (
              <div
                key={it.path}
                onDoubleClick={() => openItem(it)}
                onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, item: it }); }}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    const next = new Set(selected);
                    next.has(it.path) ? next.delete(it.path) : next.add(it.path);
                    setSelected(next);
                  } else {
                    setSelected(new Set([it.path]));
                  }
                }}
                className={`ws-card p-3 flex flex-col items-center text-center gap-1.5 cursor-pointer select-none ${selected.has(it.path) ? 'border-teal-500 bg-teal-500/10' : 'hover:bg-ws-hover'}`}
              >
                {it.is_dir ? <Folder className="w-8 h-8 text-amber-400" /> : <FileText className="w-8 h-8 text-sky-400" />}
                <span className="text-[11px] truncate w-full">{it.name}</span>
              </div>
            ))}
          </div>
        ) : view === 'terminal' ? (
          <div className="ws-card p-3 font-mono text-xs space-y-1 bg-[#0a0c0f]">
            <div className="text-ws-muted mb-2">$ ls -la /{cwd}</div>
            {items.map((it) => (
              <div
                key={it.path}
                onDoubleClick={() => openItem(it)}
                onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, item: it }); }}
                className="flex gap-4 px-1 py-0.5 hover:bg-ws-hover cursor-pointer"
              >
                <span className={it.is_dir ? 'text-amber-400 w-10' : 'text-ws-muted w-10'}>{it.is_dir ? 'DIR' : 'FILE'}</span>
                <span className="w-20 text-right text-ws-muted">{it.is_dir ? '-' : fmtBytes(it.size)}</span>
                <span className="w-40 text-ws-muted">{it.modified_at.slice(0, 16).replace('T', ' ')}</span>
                <span className={it.is_dir ? 'text-amber-300' : 'text-ws-text'}>{it.name}</span>
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-ws-border text-left text-ws-muted">
                <th className="py-1.5 px-2 w-8"></th>
                <th className="py-1.5 px-2">Ad</th>
                <th className="py-1.5 px-2 w-24">Boyut</th>
                <th className="py-1.5 px-2 w-40">Değiştirildi</th>
                <th className="py-1.5 px-2 w-44 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr
                  key={it.path}
                  onDoubleClick={() => openItem(it)}
                  onContextMenu={(e) => { e.preventDefault(); setCtxMenu({ x: e.clientX, y: e.clientY, item: it }); }}
                  className={`border-b border-ws-border/60 hover:bg-ws-hover cursor-pointer ${selected.has(it.path) ? 'bg-teal-500/10' : ''}`}
                >
                  <td className="py-1.5 px-2">
                    <input
                      type="checkbox"
                      checked={selected.has(it.path)}
                      onChange={(e) => {
                        const next = new Set(selected);
                        e.target.checked ? next.add(it.path) : next.delete(it.path);
                        setSelected(next);
                      }}
                    />
                  </td>
                  <td className="py-1.5 px-2 flex items-center gap-2">
                    {it.is_dir ? <Folder className="w-4 h-4 text-amber-400 shrink-0" /> : <FileText className="w-4 h-4 text-sky-400 shrink-0" />}
                    <span>{it.name}</span>
                    {it.is_favorite && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                  </td>
                  <td className="py-1.5 px-2 font-mono text-ws-muted">{it.is_dir ? '-' : fmtBytes(it.size)}</td>
                  <td className="py-1.5 px-2 text-ws-muted font-mono">{it.modified_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="py-1.5 px-2 text-right space-x-1">
                    {it.is_dir && <button onClick={() => workInFolder(it)} className="ws-btn py-0.5 px-1.5" title="Bu klasörde çalış"><FolderGit2 className="w-3 h-3" />Çalış</button>}
                    {!it.is_dir && <button onClick={() => openItem(it)} className="ws-btn py-0.5 px-1.5"><Eye className="w-3 h-3" /></button>}
                    <button onClick={() => toggleFav(it)} className="ws-btn py-0.5 px-1.5"><Star className="w-3 h-3" /></button>
                  </td>
                </tr>
              ))}
              {!items.length && (
                <tr><td colSpan={5} className="py-8 text-center text-ws-muted">Bu klasör boş. Dosya sürükleyip bırakabilir veya yeni dosya/klasör oluşturabilirsiniz.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Right-click context menu */}
      {ctxMenu && (
        <div
          className="fixed z-50 ws-card shadow-xl py-1 w-52 text-xs"
          style={{ left: Math.min(ctxMenu.x, window.innerWidth - 220), top: Math.min(ctxMenu.y, window.innerHeight - 300) }}
          onClick={(e) => e.stopPropagation()}
        >
          {ctxMenu.item.is_dir && (
            <>
              <button onClick={() => { workInFolder(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Klasörde çalış (Studio)</button>
              <button onClick={() => { onNavigate('chat', { folderPath: ctxMenu.item.path }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">AI ile aç</button>
              <button onClick={() => { onNavigate('studio', { terminalPath: ctxMenu.item.path }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Terminalde aç</button>
              <button onClick={() => { registerAsProject(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Proje olarak kaydet</button>
              <div className="border-t border-ws-border my-1" />
            </>
          )}
          {!ctxMenu.item.is_dir && (
            <>
              <button onClick={() => { openItem(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Önizle / Düzenle</button>
              <a href={`/api/files/download?path=${encodeURIComponent(ctxMenu.item.path)}`} className="block px-3 py-1.5 hover:bg-ws-hover"><Download className="w-3 h-3 inline mr-1" />İndir</a>
              {ctxMenu.item.name.toLowerCase().endsWith('.zip') && (
                <button onClick={() => { extractZip(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">ZIP Çıkar</button>
              )}
              <button onClick={() => { openVersions(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Dosya geçmişi</button>
            </>
          )}
          <button onClick={() => { renameItem(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover"><Edit3 className="w-3 h-3 inline mr-1" />Yeniden adlandır</button>
          <button onClick={() => { toggleFav(ctxMenu.item); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Favori değiştir</button>
          <button onClick={async () => { setPropsModal(await api(`/api/files/properties?path=${encodeURIComponent(ctxMenu.item.path)}`)); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-ws-hover">Özellikleri görüntüle</button>
          <div className="border-t border-ws-border my-1" />
          <button onClick={() => { trashSelected([ctxMenu.item.path]); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-rose-500/20 text-rose-400">Çöp kutusuna taşı</button>
        </div>
      )}

      {/* Preview / Quick Edit Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setPreview(null)}>
          <div className="ws-card w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-3 py-2 border-b border-ws-border flex items-center justify-between">
              <span className="font-mono text-xs">{preview.path}</span>
              <div className="flex gap-1.5">
                {!preview.is_binary && <button onClick={savePreview} className="ws-btn-primary">Kaydet</button>}
                <button onClick={() => setPreview(null)} className="ws-btn"><X className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            {preview.is_binary ? (
              <div className="p-6 text-xs text-ws-muted">İkili dosya önizlenemiyor. İndirmek için sağ tıklayın.</div>
            ) : (
              <textarea
                value={preview.content}
                onChange={(e) => setPreview({ ...preview, content: e.target.value })}
                className="flex-1 bg-[#0a0c0f] text-ws-text font-mono text-xs p-3 outline-none resize-none"
              />
            )}
          </div>
        </div>
      )}

      {/* Properties Modal */}
      {propsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setPropsModal(null)}>
          <div className="ws-card w-full max-w-md p-4 space-y-2 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between font-semibold"><span>Özellikler</span><button onClick={() => setPropsModal(null)}><X className="w-4 h-4" /></button></div>
            {Object.entries(propsModal).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-ws-border/50 py-1">
                <span className="text-ws-muted">{k}</span>
                <span className="font-mono">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Versions Modal */}
      {versionsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setVersionsModal(null)}>
          <div className="ws-card w-full max-w-md p-4 space-y-2 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between font-semibold"><span>Sürüm Geçmişi: {versionsModal.path}</span><button onClick={() => setVersionsModal(null)}><X className="w-4 h-4" /></button></div>
            {!versionsModal.versions.length && <p className="text-ws-muted">Önceki sürüm yok.</p>}
            {versionsModal.versions.map((v) => (
              <div key={v.version_id} className="flex items-center justify-between border-b border-ws-border/50 py-1.5">
                <span className="font-mono">{v.created_at.slice(0, 19).replace('T', ' ')} ({fmtBytes(v.size)})</span>
                <button onClick={async () => { await api('/api/files/versions/restore', { method: 'POST', body: JSON.stringify({ path: versionsModal.path, version_id: v.version_id }) }); setVersionsModal(null); setMsg('Sürüm geri yüklendi'); }} className="ws-btn py-0.5">Geri Yükle</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
