import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, Square, SkipBack } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import * as api from '../../api/client';

function formatTime(sec) {
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Top toolbar: playback, project actions, AI / render entry points.
 * @param {{ onOpenProjects?: () => void, onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function Toolbar({ onOpenProjects, onToast }) {
  const navigate = useNavigate();
  const project = useEditorStore((s) => s.project);
  const isDirty = useEditorStore((s) => s.isDirty);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const setProject = useEditorStore((s) => s.setProject);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const setAiPanelTab = useEditorStore((s) => s.setAiPanelTab);
  const setRenderModalOpen = useEditorStore((s) => s.setRenderModalOpen);
  const markSaved = useEditorStore((s) => s.markSaved);
  const loadProject = useEditorStore((s) => s.loadProject);

  const [editingTitle, setEditingTitle] = useState(false);
  const slides = project?.slides || [];
  const totalDur = slides.reduce((a, s) => a + (Number(s.duration) || 0), 0);

  const disabled = !project;

  const handleSave = async () => {
    if (!project) return;
    try {
      await api.saveProject(project);
      markSaved();
      onToast?.({ type: 'success', message: 'Project saved' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  return (
    <header
      className="h-14 flex items-center px-3 gap-3 border-b shrink-0 text-[var(--text-primary)]"
      style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xl" aria-hidden>
          🎬
        </span>
        <span className="font-bold text-lg" style={{ color: 'var(--accent)' }}>
          VidAI
        </span>
        <div className="w-px h-6 mx-1" style={{ background: 'var(--border)' }} />
        {editingTitle ? (
          <input
            className="bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1 text-sm max-w-[200px]"
            value={project?.title || ''}
            disabled={disabled}
            onChange={(e) => setProject({ title: e.target.value })}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(e) => e.key === 'Enter' && setEditingTitle(false)}
            autoFocus
          />
        ) : (
          <button
            type="button"
            disabled={disabled}
            className="text-left text-sm font-medium truncate max-w-[200px] hover:opacity-80 disabled:opacity-40"
            onClick={() => setEditingTitle(true)}
          >
            {project?.title || 'No project'}
          </button>
        )}
        {isDirty && <span className="w-2 h-2 rounded-full bg-amber-400" title="Unsaved" />}
      </div>

      <div className="flex-1 flex items-center justify-center gap-2">
        <button
          type="button"
          disabled={disabled}
          className="p-2 rounded hover:bg-white/5 disabled:opacity-40"
          onClick={() => setCurrentTime(0)}
          aria-label="Rewind"
        >
          <SkipBack className="w-5 h-5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          className="p-3 rounded-full hover:bg-white/5 disabled:opacity-40"
          onClick={() => setPlaying(!isPlaying)}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7" />}
        </button>
        <button
          type="button"
          disabled={disabled}
          className="p-2 rounded hover:bg-white/5 disabled:opacity-40"
          onClick={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
          aria-label="Stop"
        >
          <Square className="w-5 h-5" />
        </button>
        <span className="text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {formatTime(currentTime)} / {formatTime(totalDur)}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          className="px-3 py-1.5 rounded text-sm hover:bg-white/5"
          onClick={async () => {
            const id = `proj-${Date.now()}`;
            const p = {
              id,
              title: 'Untitled',
              createdAt: new Date().toISOString(),
              slides: [],
              keywords: [],
            };
            try {
              await api.saveProject(p);
              loadProject(p);
              navigate(`/editor/${id}`);
              onToast?.({ type: 'info', message: 'New project' });
            } catch (e) {
              onToast?.({ type: 'error', message: e.message });
            }
          }}
        >
          New Project
        </button>
        <button type="button" className="px-3 py-1.5 rounded text-sm hover:bg-white/5" onClick={onOpenProjects}>
          Open
        </button>
        <button
          type="button"
          disabled={disabled}
          className="px-3 py-1.5 rounded text-sm border border-[#1E1E3F] hover:bg-white/5 disabled:opacity-40"
          onClick={handleSave}
        >
          Save
        </button>
        <div className="w-px h-6 mx-1" style={{ background: 'var(--border)' }} />
        <button
          type="button"
          disabled={disabled}
          className="px-3 py-1.5 rounded text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
          onClick={() => setAiPanelTab(0)}
        >
          ✨ Generate Script
        </button>
        <button
          type="button"
          disabled={disabled}
          className="px-3 py-1.5 rounded text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40"
          onClick={() => setRenderModalOpen(true)}
        >
          ▶ Render
        </button>
      </div>
    </header>
  );
}
