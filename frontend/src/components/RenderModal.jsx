import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEditorStore } from '../store/editorStore';
import { useRenderPipeline } from '../hooks/useRenderPipeline';
import * as api from '../api/client';

/**
 * Full-screen render flow: checklist → progress → done / error.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function RenderModal({ onToast }) {
  const open = useEditorStore((s) => s.renderModalOpen);
  const setRenderModalOpen = useEditorStore((s) => s.setRenderModalOpen);
  const project = useEditorStore((s) => s.project);
  const renderJob = useEditorStore((s) => s.renderJob);
  const resetRenderJob = useEditorStore((s) => s.resetRenderJob);
  const { startRender, cancelRender, progress, error } = useRenderPipeline();

  const [phase, setPhase] = useState('check');
  const [elapsed, setElapsed] = useState(0);
  const [fps, setFps] = useState('30');
  const [quality, setQuality] = useState('balanced');

  const slides = project?.slides || [];
  const checklist = useMemo(() => {
    const hasSlides = slides.length > 0;
    const hasContent = slides.every((s) => (s.content?.title || s.content?.toolName || '').length > 0);
    const withVoice = slides.filter((s) => s.audioUrl || s.voicePath || s.voiceUrl).length;
    return { hasSlides, hasContent, withVoice, total: slides.length };
  }, [slides]);

  useEffect(() => {
    if (!open) {
      setPhase('check');
      resetRenderJob();
    }
  }, [open, resetRenderJob]);

  useEffect(() => {
    if (phase !== 'render') return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [phase]);

  if (!open) return null;

  const close = () => {
    setRenderModalOpen(false);
    setPhase('check');
  };

  const onStart = async () => {
    if (!project) return;
    setPhase('render');
    try {
      await startRender(project, { fps: Number(fps) || 30, quality });
      setPhase('done');
      onToast?.({ type: 'success', message: 'Render finished' });
    } catch (e) {
      const msg = e?.message || 'Render failed';
      if (msg === 'Cancelled') {
        setPhase('check');
      } else {
        setPhase('error');
        onToast?.({ type: 'error', message: msg });
      }
    }
  };

  const download = () => {
    if (!project) return;
    window.open(api.downloadVideoUrl(project.id), '_blank');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-[min(480px,92vw)] rounded-xl border border-[#1E1E3F] p-6 shadow-2xl" style={{ background: 'var(--bg-panel)' }}>
        <AnimatePresence mode="wait">
          {phase === 'check' && (
            <motion.div key="check" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              <h2 className="text-lg font-semibold">Ready to Render?</h2>
              <ul className="text-sm space-y-2 text-[#94A3B8]">
                <li>{checklist.hasSlides ? '✅' : '❌'} Slides ({slides.length})</li>
                <li>{checklist.hasContent ? '✅' : '❌'} Content filled</li>
                <li>
                  {checklist.withVoice === checklist.total && checklist.total ? '✅' : '⚠️'} Voiceovers ({checklist.withVoice}/{checklist.total})
                </li>
                <li>✅ Local storage (disk space — manage manually)</li>
              </ul>
              <div className="text-xs text-[#64748B] space-y-1">
                <div className="font-medium text-[#94A3B8]">Export settings</div>
                <label className="flex gap-2 items-center">
                  <span>FPS</span>
                  <select className="bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1" value={fps} onChange={(e) => setFps(e.target.value)}>
                    <option value="24">24</option>
                    <option value="30">30</option>
                    <option value="60">60</option>
                  </select>
                </label>
                <label className="flex gap-2 items-center">
                  <span>Quality</span>
                  <select className="bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1" value={quality} onChange={(e) => setQuality(e.target.value)}>
                    <option value="fast">Fast</option>
                    <option value="balanced">Balanced</option>
                    <option value="high">High</option>
                  </select>
                </label>
                <p className="text-[10px]">Resolution is fixed at 1920×1080 in Phase 1 pipeline.</p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="px-3 py-1.5 rounded text-sm hover:bg-white/5" onClick={close}>
                  Cancel
                </button>
                <button type="button" className="px-3 py-1.5 rounded text-sm text-white" style={{ background: 'var(--accent)' }} onClick={onStart}>
                  Start Render →
                </button>
              </div>
            </motion.div>
          )}

          {phase === 'render' && (
            <motion.div key="render" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 text-center">
              <div className="text-4xl font-bold text-violet-400">{progress.percent ?? 0}%</div>
              <p className="text-sm text-[#94A3B8]">{progress.step || 'Rendering…'}</p>
              <p className="text-xs text-[#64748B]">Elapsed {elapsed}s</p>
              <button
                type="button"
                className="text-sm text-red-400"
                onClick={async () => {
                  await cancelRender();
                  setPhase('check');
                }}
              >
                Cancel
              </button>
            </motion.div>
          )}

          {phase === 'done' && (
            <motion.div key="done" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-4 text-center">
              <div className="text-5xl">✅</div>
              <h2 className="text-lg font-semibold">Video Ready!</h2>
              <p className="text-xs text-[#94A3B8]">Output saved on server under storage/output/</p>
              <div className="flex flex-col gap-2">
                <button type="button" className="py-2 rounded text-sm font-medium text-white bg-emerald-600" onClick={download}>
                  Download MP4
                </button>
                <button type="button" className="py-1.5 rounded text-xs border border-[#1E1E3F]" onClick={() => setPhase('check')}>
                  Render Again
                </button>
                <button type="button" className="py-1.5 rounded text-xs hover:bg-white/5" onClick={close}>
                  Close
                </button>
              </div>
            </motion.div>
          )}

          {phase === 'error' && (
            <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
              <div className="text-3xl text-center">❌</div>
              <p className="text-sm text-red-400 text-center">{error || renderJob.error || 'Render failed'}</p>
              <div className="flex justify-center gap-2">
                <button type="button" className="px-3 py-1.5 rounded text-sm border border-[#1E1E3F]" onClick={() => setPhase('check')}>
                  Try Again
                </button>
                <button type="button" className="px-3 py-1.5 rounded text-sm" onClick={close}>
                  Close
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
