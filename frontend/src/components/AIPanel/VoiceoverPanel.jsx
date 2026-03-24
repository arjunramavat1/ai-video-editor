import { useEffect, useState } from 'react';
import * as api from '../../api/client';
import { useEditorStore } from '../../store/editorStore';
import { publicStorageSrc } from '../../utils/mediaUrl';

/**
 * Per-slide narration + ElevenLabs voices.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function VoiceoverPanel({ onToast }) {
  const project = useEditorStore((s) => s.project);
  const slides = project?.slides || [];
  const updateSlide = useEditorStore((s) => s.updateSlide);
  const loadProject = useEditorStore((s) => s.loadProject);
  const [voices, setVoices] = useState([]);
  const [voiceId, setVoiceId] = useState('');
  const [stability, setStability] = useState(50);

  useEffect(() => {
    api
      .getVoices()
      .then((v) => {
        const list = v || [];
        setVoices(list);
        /** Free-tier API only allows premade voices; backend sorts premade first. */
        const premade = list.find((x) => String(x.category || '').toLowerCase() === 'premade');
        const pick = premade || list[0];
        if (pick?.id) setVoiceId(pick.id);
      })
      .catch(() => setVoices([]));
  }, []);

  const genOne = async (slide) => {
    try {
      const res = await api.generateVoice(slide.narration || '', slide.id, {
        voiceId: voiceId || undefined,
        stability: stability / 100,
      });
      updateSlide(slide.id, { audioUrl: res.audioUrl, voicePath: res.audioPath });
      onToast?.({ type: 'success', message: `Voice for ${slide.id}` });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  const genAll = async () => {
    if (!slides.length) return;
    try {
      await api.generateAllVoices(
        slides,
        { voiceId: voiceId || undefined, stability: stability / 100 },
        project?.id
      );
      if (project?.id) {
        const p = await api.loadProject(project.id);
        loadProject(p);
      }
      onToast?.({ type: 'success', message: 'All voices done' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  return (
    <div className="p-2 flex flex-col gap-3 h-full overflow-auto text-sm">
      <div>
        <label className="text-xs text-[#94A3B8]">Voice</label>
        <select
          className="w-full mt-1 input-dark"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          disabled={voices.length === 0}
        >
          {voices.length === 0 ? (
            <option value="">Loading voices…</option>
          ) : (
            voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {String(v.category || '').toLowerCase() === 'premade' ? '' : ` (${v.category || 'non-premade'})`}
              </option>
            ))
          )}
        </select>
      </div>
      <div>
        <label className="text-xs text-[#94A3B8]">Stable ← → Variable ({stability})</label>
        <input type="range" min={0} max={100} value={stability} onChange={(e) => setStability(Number(e.target.value))} className="w-full" />
      </div>
      <button type="button" className="w-full py-1.5 rounded text-xs font-medium" style={{ background: 'var(--accent)' }} onClick={genAll}>
        Generate All
      </button>
      <div className="text-[10px] text-[#64748B]">
        Free API: choose a <strong className="text-[#94A3B8]">premade</strong> voice (no Voice Library). Paid plans can use other voices.
      </div>
      <div className="space-y-2">
        {slides.map((s) => (
          <div key={s.id} className="border border-[#1E1E3F] rounded p-2">
            <div className="text-xs font-medium truncate">{s.content?.title || s.id}</div>
            <textarea
              className="w-full mt-1 bg-[#0D0D1A] border border-[#1E1E3F] rounded px-1 py-1 text-[11px] min-h-[48px]"
              value={s.narration || ''}
              onChange={(e) => updateSlide(s.id, { narration: e.target.value })}
            />
            <div className="flex justify-between items-center mt-1">
              <span className="text-[10px] text-[#64748B]">{(s.narration || '').length} chars</span>
              <button type="button" className="text-[10px] px-2 py-0.5 rounded bg-white/10" onClick={() => genOne(s)}>
                Generate
              </button>
            </div>
            {s.audioUrl && (
              <audio
                controls
                className="w-full h-7 mt-1"
                src={s.audioUrl.startsWith('http') ? s.audioUrl : publicStorageSrc(s.audioUrl)}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
