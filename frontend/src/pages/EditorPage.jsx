import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Toolbar from '../components/Editor/Toolbar';
import AIPanel from '../components/AIPanel';
import VideoCanvas from '../components/Editor/VideoCanvas';
import PropertiesPanel from '../components/Editor/PropertiesPanel';
import Timeline from '../components/Editor/Timeline';
import RenderModal from '../components/RenderModal';
import Toast from '../components/common/Toast';
import ErrorBoundary from '../components/common/ErrorBoundary';
import { useEditorStore } from '../store/editorStore';
import * as api from '../api/client';

/**
 * @param {EventTarget | null} el
 * @returns {boolean}
 */
function isTypingTarget(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName.toLowerCase();
  if (t === 'input' || t === 'textarea' || t === 'select') return true;
  const h = /** @type {HTMLElement} */ (el);
  return !!h.isContentEditable;
}

/**
 * Main editor grid + shortcuts + project load by route.
 */
function EditorPageInner() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const loadProject = useEditorStore((s) => s.loadProject);
  const project = useEditorStore((s) => s.project);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const selectedSlideId = useEditorStore((s) => s.selectedSlideId);
  const removeSlide = useEditorStore((s) => s.removeSlide);
  const duplicateSlide = useEditorStore((s) => s.duplicateSlide);
  const markSaved = useEditorStore((s) => s.markSaved);

  const [toasts, setToasts] = useState([]);
  const pushToast = useCallback((t) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 3200);
  }, []);

  useEffect(() => {
    document.body.dataset.editorShell = 'true';
    return () => {
      delete document.body.dataset.editorShell;
    };
  }, []);

  useEffect(() => {
    if (!projectId) return;
    (async () => {
      try {
        const p = await api.loadProject(projectId);
        loadProject(p);
      } catch {
        pushToast({ type: 'error', message: 'Could not load project' });
        navigate('/');
      }
    })();
  }, [projectId, loadProject, navigate, pushToast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        e.preventDefault();
        setPlaying(!isPlaying);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (project) {
          api
            .saveProject(project)
            .then(() => {
              markSaved();
              pushToast({ type: 'success', message: 'Saved' });
            })
            .catch((err) => pushToast({ type: 'error', message: err.message }));
        }
      }
      if (e.key === 'Delete' && selectedSlideId && !isTypingTarget(e.target)) {
        removeSlide(selectedSlideId);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedSlideId) {
        e.preventDefault();
        duplicateSlide(selectedSlideId);
      }
      if (e.key === 'Escape') {
        useEditorStore.getState().selectSlide(null);
        useEditorStore.getState().setRenderModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPlaying, setPlaying, project, selectedSlideId, removeSlide, duplicateSlide, markSaved, pushToast]);

  if (!projectId) {
    return (
      <div
        className="h-screen w-screen flex flex-col items-center justify-center gap-4 px-6"
        style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
      >
        <p className="text-sm text-center max-w-md" style={{ color: 'var(--text-secondary)' }}>
          No project in the URL. Open one from the home list or create a new project.
        </p>
        <button
          type="button"
          className="px-4 py-2 rounded-lg text-white font-medium"
          style={{ background: 'var(--accent)' }}
          onClick={() => navigate('/')}
        >
          Go to projects
        </button>
      </div>
    );
  }

  return (
    <div
      className="h-screen w-screen grid"
      style={{
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
        gridTemplateRows: '56px 1fr 200px',
        gridTemplateColumns: '320px 1fr 280px',
        gridTemplateAreas: '"toolbar toolbar toolbar" "aipanel canvas properties" "aipanel timeline timeline"',
      }}
    >
      <div style={{ gridArea: 'toolbar' }}>
        <Toolbar onOpenProjects={() => navigate('/')} onToast={pushToast} />
      </div>
      <div style={{ gridArea: 'aipanel' }} className="min-h-0 overflow-hidden">
        <ErrorBoundary>
          <AIPanel onToast={pushToast} />
        </ErrorBoundary>
      </div>
      <div style={{ gridArea: 'canvas' }} className="min-h-0 p-3 flex flex-col gap-2 overflow-hidden">
        <ErrorBoundary>
          <VideoCanvas />
        </ErrorBoundary>
      </div>
      <div style={{ gridArea: 'properties' }} className="min-h-0 overflow-hidden">
        <ErrorBoundary>
          <PropertiesPanel onToast={pushToast} />
        </ErrorBoundary>
      </div>
      <div style={{ gridArea: 'timeline' }} className="min-h-0 overflow-hidden">
        <ErrorBoundary>
          <Timeline />
        </ErrorBoundary>
      </div>
      <RenderModal onToast={pushToast} />
      <Toast items={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </div>
  );
}

/** Editor wrapped for error isolation (TASK-015). */
export default function EditorPage() {
  return (
    <ErrorBoundary>
      <EditorPageInner />
    </ErrorBoundary>
  );
}
