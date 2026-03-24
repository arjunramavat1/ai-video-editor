import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import * as api from '../api/client';
import { useEditorStore } from '../store/editorStore';

/**
 * Home grid of saved projects.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function ProjectsPage({ onToast }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [title, setTitle] = useState('New video');
  const navigate = useNavigate();
  const location = useLocation();
  const loadProject = useEditorStore((s) => s.loadProject);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await api.listProjects();
      setProjects(list || []);
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, [location.pathname, location.key]);

  const open = async (id) => {
    try {
      const p = await api.loadProject(id);
      loadProject(p);
      navigate(`/editor/${id}`);
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this project?')) return;
    try {
      await api.deleteProject(id);
      await refresh();
      onToast?.({ type: 'info', message: 'Deleted' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  const create = async () => {
    const id = `proj-${Date.now()}`;
    const p = {
      id,
      title: title || 'Untitled',
      createdAt: new Date().toISOString(),
      slides: [],
      keywords: [],
    };
    try {
      await api.saveProject(p);
      loadProject(p);
      setModal(false);
      navigate(`/editor/${id}`);
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      <header className="flex items-center justify-between px-8 py-6 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2 text-xl font-bold" style={{ color: 'var(--accent)' }}>
          🎬 VidAI
        </div>
        <button type="button" className="px-4 py-2 rounded-lg text-white font-medium" style={{ background: 'var(--accent)' }} onClick={() => setModal(true)}>
          New Project
        </button>
      </header>
      <main className="p-8">
        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading projects…</p>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-24" style={{ color: 'var(--text-secondary)' }}>
            <span className="text-6xl opacity-40">🎥</span>
            <p>No videos yet</p>
            <button
              type="button"
              className="px-4 py-2 rounded-lg border transition-colors hover:bg-white/5"
              style={{ borderColor: 'var(--border)' }}
              onClick={() => setModal(true)}
            >
              Create your first AI video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border p-4 hover:shadow-lg hover:-translate-y-0.5 transition-transform"
                style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
              >
                <div className="h-28 rounded-lg mb-3" style={{ background: 'linear-gradient(135deg,#7C3AED33,#111127)' }} />
                <h3 className="font-semibold truncate">{p.title}</h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {p.slideCount} slides · {p.createdAt?.slice(0, 10)}
                </p>
                <div className="flex gap-2 mt-3">
                  <button
                    type="button"
                    className="flex-1 py-1.5 rounded text-sm font-medium text-white"
                    style={{ background: 'var(--accent)' }}
                    onClick={() => open(p.id)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded text-sm border text-red-400 hover:bg-white/5"
                    style={{ borderColor: 'var(--border)' }}
                    onClick={() => remove(p.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-[min(400px,90vw)] rounded-xl border p-6" style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}>
            <h2 className="text-lg font-semibold mb-3">New project</h2>
            <input className="w-full input-dark mb-4 py-2 px-3" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded text-sm hover:bg-white/5"
                style={{ color: 'var(--text-secondary)' }}
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <button type="button" className="px-3 py-1.5 rounded text-sm text-white" style={{ background: 'var(--accent)' }} onClick={create}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
