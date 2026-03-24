import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../api/client';
import { useEditorStore } from '../../store/editorStore';

/**
 * Script generation tab: topic → OpenAI → cards → load / media / voices.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function ScriptGenerator({ onToast }) {
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('Educational');
  const [duration, setDuration] = useState(60);
  const [loading, setLoading] = useState(false);
  const [script, setScript] = useState(null);
  const loadProject = useEditorStore((s) => s.loadProject);
  const project = useEditorStore((s) => s.project);

  const run = async () => {
    if (!topic.trim()) {
      onToast?.({ type: 'error', message: 'Enter a topic' });
      return;
    }
    setLoading(true);
    try {
      const data = await api.generateScript(topic, style, duration);
      setScript(data);
      onToast?.({ type: 'success', message: 'Script ready' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    } finally {
      setLoading(false);
    }
  };

  const loadIntoEditor = async () => {
    if (!script) return;
    const id = `proj-${Date.now()}`;
    const p = {
      id,
      title: script.title || 'AI Script',
      createdAt: new Date().toISOString(),
      totalDuration: script.totalDuration,
      keywords: script.keywords || [],
      slides: script.slides || [],
    };
    try {
      await api.saveProject(p);
      loadProject(p);
      navigate(`/editor/${id}`);
      onToast?.({ type: 'success', message: 'Loaded into editor' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  const fetchMedia = async () => {
    const kw = script?.keywords?.length ? script.keywords : [topic];
    const flat = (Array.isArray(kw) ? kw : [kw]).map((x) => String(x || '').trim()).filter(Boolean);
    if (flat.length === 0) {
      onToast?.({ type: 'error', message: 'Add a topic or generate a script first' });
      return;
    }
    try {
      const list = await api.searchVideos(flat, 8, 1, 'any');
      onToast?.({
        type: 'success',
        message: `Found ${list?.length || 0} clips — use Media tab to assign`,
      });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  const genAllVoices = async () => {
    const slides = project?.slides?.length ? project.slides : script?.slides;
    if (!slides?.length) return;
    try {
      await api.generateAllVoices(slides, {}, project?.id);
      if (project?.id) {
        const p = await api.loadProject(project.id);
        loadProject(p);
      }
      onToast?.({ type: 'success', message: 'Voice batch done' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  return (
    <div className="flex flex-col gap-3 p-2 h-full overflow-auto">
      <textarea
        className="w-full min-h-[80px] bg-[#151530] border border-[#1E1E3F] rounded p-2 text-sm"
        placeholder="e.g. Top 5 AI Tools for Developers in 2025"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
      />
      <label className="text-xs text-[#94A3B8]">Style</label>
      <select className="bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1 text-sm" value={style} onChange={(e) => setStyle(e.target.value)}>
        {['Educational', 'Listicle', 'Tutorial', 'News'].map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <label className="text-xs text-[#94A3B8]">Duration ~{duration}s</label>
      <input type="range" min={30} max={600} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
      <button
        type="button"
        disabled={loading}
        className="w-full py-2 rounded font-medium text-white disabled:opacity-50"
        style={{ background: 'var(--accent)' }}
        onClick={run}
      >
        {loading ? 'Generating…' : '✨ Generate Script'}
      </button>
      {loading && (
        <div className="text-sm text-[#94A3B8] animate-pulse">
          AI is writing your script
          <span className="inline-block animate-bounce">…</span>
        </div>
      )}
      {script?.slides && (
        <>
          <div className="space-y-2 mt-2">
            {script.slides.map((s) => (
              <div key={s.id} className="rounded border border-[#1E1E3F] p-2 text-xs" style={{ borderLeftWidth: 4, borderLeftColor: s.content?.accentColor || '#7C3AED' }}>
                <div className="flex justify-between text-[10px] uppercase text-[#64748B]">
                  <span>{s.type}</span>
                  <span>{s.duration}s</span>
                </div>
                <div className="font-semibold text-sm mt-1">{s.content?.title || s.content?.toolName}</div>
                <p className="text-[#94A3B8] line-clamp-2 mt-1">{s.narration || ''}</p>
              </div>
            ))}
          </div>
          <button type="button" className="w-full py-2 rounded bg-violet-600 text-sm font-medium" onClick={loadIntoEditor}>
            Load into Editor
          </button>
          <div className="flex gap-2">
            <button type="button" className="flex-1 py-1.5 rounded border border-[#1E1E3F] text-xs" onClick={fetchMedia}>
              Search media
            </button>
            <button type="button" className="flex-1 py-1.5 rounded border border-[#1E1E3F] text-xs" onClick={genAllVoices}>
              Generate All Voices
            </button>
          </div>
        </>
      )}
    </div>
  );
}
