import { useCallback, useEffect, useState } from 'react';
import { useEditorStore } from '../../store/editorStore';
import * as api from '../../api/client';
import { publicStorageSrc } from '../../utils/mediaUrl';

const IN_OPTS = [
  { v: 'fadeSlideUp', l: 'Fade Slide Up' },
  { v: 'slideFromLeft', l: 'Slide From Left' },
  { v: 'slideFromRight', l: 'Slide From Right' },
  { v: 'zoomIn', l: 'Zoom In' },
  { v: 'fadeIn', l: 'Fade In' },
];
const OUT_OPTS = [
  { v: 'fadeOut', l: 'Fade Out' },
  { v: 'slideToLeft', l: 'Slide To Left' },
  { v: 'zoomOut', l: 'Zoom Out' },
];

function playSfxPreview(kind) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g);
  g.connect(ctx.destination);
  const now = ctx.currentTime;
  if (kind === 'whoosh') {
    o.frequency.setValueAtTime(600, now);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    o.start(now);
    o.stop(now + 0.3);
  } else if (kind === 'pop') {
    o.frequency.setValueAtTime(1200, now);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    o.start(now);
    o.stop(now + 0.12);
  } else if (kind === 'ding') {
    o.frequency.setValueAtTime(880, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    o.start(now);
    o.stop(now + 0.26);
  } else {
    o.frequency.setValueAtTime(500, now);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    o.start(now);
    o.stop(now + 0.22);
  }
}

function Section({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#1E1E3F] py-2">
      <button type="button" className="w-full flex justify-between text-xs font-semibold text-[#94A3B8] uppercase tracking-wide" onClick={() => setOpen(!open)}>
        {title}
        <span>{open ? '−' : '+'}</span>
      </button>
      {open && <div className="mt-2 space-y-2">{children}</div>}
    </div>
  );
}

/**
 * Right sidebar: edit selected slide.
 * @param {{ onToast?: (t: { type: string, message: string }) => void }} props
 */
export default function PropertiesPanel({ onToast }) {
  const project = useEditorStore((s) => s.project);
  const selectedSlideId = useEditorStore((s) => s.selectedSlideId);
  const updateSlide = useEditorStore((s) => s.updateSlide);
  const slide = project?.slides?.find((s) => s.id === selectedSlideId) ?? null;
  const type = (slide?.type || 'intro').toLowerCase();

  const patchContent = useCallback(
    (partial) => {
      if (!slide) return;
      updateSlide(slide.id, { content: { ...slide.content, ...partial } });
    },
    [slide, updateSlide]
  );

  const genVoice = async () => {
    if (!slide) return;
    try {
      const res = await api.generateVoice(slide.narration || '', slide.id, {});
      updateSlide(slide.id, {
        voicePath: res.audioPath,
        audioUrl: res.audioUrl,
        voiceDuration: res.duration,
      });
      onToast?.({ type: 'success', message: 'Voice generated' });
    } catch (e) {
      onToast?.({ type: 'error', message: e.message });
    }
  };

  if (!slide) {
    return (
      <aside
        className="h-full overflow-auto p-3 text-sm border-l shrink-0"
        style={{ width: 280, background: 'var(--bg-panel)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
      >
        No slide selected
      </aside>
    );
  }

  const c = slide.content || {};
  const anim = slide.animations || { in: 'fadeIn', out: 'fadeOut' };
  const animIn = IN_OPTS.some((o) => o.v === anim.in) ? anim.in : 'fadeIn';
  const animOut = OUT_OPTS.some((o) => o.v === anim.out) ? anim.out : 'fadeOut';
  const sfx = slide.soundFX || { onEnter: 'null', onTitle: 'null' };

  return (
    <aside className="h-full overflow-y-auto p-3 text-sm shrink-0 border-l border-[#1E1E3F]" style={{ width: 280, background: 'var(--bg-panel)' }}>
      <Section title="Slide">
        <div className="flex items-center gap-2">
          <span className="text-xs px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">{slide.type}</span>
          <span className="text-[#64748B] text-xs">order {slide.order}</span>
        </div>
        <label className="block text-xs text-[#64748B]">Duration (s)</label>
        <div className="flex gap-1">
          <button type="button" className="px-2 rounded bg-white/5" onClick={() => updateSlide(slide.id, { duration: Math.max(1, (Number(slide.duration) || 5) - 1) })}>
            −
          </button>
          <input
            type="number"
            min={1}
            className="flex-1 input-dark"
            value={Number.isFinite(Number(slide.duration)) ? slide.duration : ''}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') return;
              const n = Number(raw);
              updateSlide(slide.id, { duration: Number.isFinite(n) && n >= 1 ? n : 1 });
            }}
          />
          <button type="button" className="px-2 rounded bg-white/5" onClick={() => updateSlide(slide.id, { duration: (Number(slide.duration) || 5) + 1 })}>
            +
          </button>
        </div>
      </Section>

      <Section title="Content">
        {type === 'tool' || type === 'list' || type === 'fact' ? (
          <>
            <Field
              label={type === 'list' ? 'Title / headline' : 'Tool name'}
              value={c.toolName || c.title || ''}
              onChange={(v) => patchContent({ toolName: v, title: v })}
            />
            <Field label="Category" value={c.category || ''} onChange={(v) => patchContent({ category: v })} />
            <Field label="Icon letter" value={(c.icon || '').slice(0, 1)} onChange={(v) => patchContent({ icon: v.slice(0, 1).toUpperCase() })} />
            <ColorField label="Accent" value={c.accentColor || '#7C3AED'} onChange={(v) => patchContent({ accentColor: v })} />
            <Field
              label="Desc 1"
              value={
                c.desc1 ||
                (Array.isArray(c.points) && c.points[0] != null ? String(c.points[0]) : '') ||
                ''
              }
              onChange={(v) => patchContent({ desc1: v })}
            />
            <Field
              label="Desc 2"
              value={
                c.desc2 ||
                (Array.isArray(c.points) && c.points.length > 1
                  ? c.points
                      .slice(1)
                      .map((p) => String(p ?? '').trim())
                      .filter(Boolean)
                      .join(' · ')
                  : '') ||
                ''
              }
              onChange={(v) => patchContent({ desc2: v })}
            />
            {type === 'list' && (
              <PointsField
                points={Array.isArray(c.points) ? c.points : []}
                onChange={(points) => patchContent({ points })}
              />
            )}
          </>
        ) : type === 'intro' ? (
          <>
            <Field label="Title" value={c.title || ''} onChange={(v) => patchContent({ title: v })} />
            <Field label="Subtitle" value={c.subtitle || ''} onChange={(v) => patchContent({ subtitle: v })} />
            <ColorField label="Accent" value={c.accentColor || '#7C3AED'} onChange={(v) => patchContent({ accentColor: v })} />
          </>
        ) : (
          <>
            <Field label="Question / title" value={c.title || c.question || ''} onChange={(v) => patchContent({ title: v, question: v })} />
            <Field label="CTA" value={c.cta || ''} onChange={(v) => patchContent({ cta: v })} />
            <ColorField label="Accent" value={c.accentColor || '#7C3AED'} onChange={(v) => patchContent({ accentColor: v })} />
          </>
        )}
      </Section>

      <Section title="Animations">
        <label className="text-xs text-[#64748B]">Animate in</label>
        <select
          className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1"
          value={animIn}
          onChange={(e) => updateSlide(slide.id, { animations: { ...anim, in: e.target.value } })}
        >
          {IN_OPTS.map((o) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
        <label className="text-xs text-[#64748B]">Animate out</label>
        <select
          className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1"
          value={animOut}
          onChange={(e) => updateSlide(slide.id, { animations: { ...anim, out: e.target.value } })}
        >
          {OUT_OPTS.map((o) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
      </Section>

      <Section title="Sound FX">
        <label className="text-xs text-[#64748B]">On enter</label>
        <select
          className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1"
          value={sfx.onEnter || 'null'}
          onChange={(e) => updateSlide(slide.id, { soundFX: { ...sfx, onEnter: e.target.value } })}
        >
          {['null', 'whoosh', 'swipe', 'pop', 'ding', 'swoosh'].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <label className="text-xs text-[#64748B]">On title</label>
        <select
          className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1"
          value={sfx.onTitle || 'null'}
          onChange={(e) => updateSlide(slide.id, { soundFX: { ...sfx, onTitle: e.target.value } })}
        >
          {['null', 'pop', 'ding'].map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <button type="button" className="w-full mt-1 py-1 rounded bg-white/5 text-xs" onClick={() => playSfxPreview(sfx.onEnter === 'null' ? 'pop' : sfx.onEnter)}>
          Preview
        </button>
      </Section>

      <Section title="Media">
        <div className="text-xs text-[#64748B]">Voiceover</div>
        {slide.audioUrl || slide.voiceUrl ? (
          <audio
            controls
            className="w-full h-8"
            src={
              (slide.audioUrl || slide.voiceUrl || '').startsWith('http')
                ? slide.audioUrl || slide.voiceUrl
                : publicStorageSrc(slide.audioUrl || slide.voiceUrl)
            }
          />
        ) : (
          <p className="text-xs text-[#64748B]">No audio yet</p>
        )}
        <button type="button" className="w-full py-1.5 rounded text-xs mt-1" style={{ background: 'var(--accent)' }} onClick={genVoice}>
          Generate voice
        </button>
        <label className="block text-xs text-[#64748B] mt-2">Narration</label>
        <textarea
          className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1 text-xs min-h-[64px]"
          value={slide.narration || ''}
          onChange={(e) => updateSlide(slide.id, { narration: e.target.value })}
        />
      </Section>
    </aside>
  );
}

function Field({ label, value, onChange }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (v !== value) onChange(v);
    }, 300);
    return () => clearTimeout(t);
  }, [v, value, onChange]);
  return (
    <label className="block">
      <span className="text-xs text-[#64748B]">{label}</span>
      <input className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1 mt-0.5" value={v} onChange={(e) => setV(e.target.value)} />
    </label>
  );
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="text-xs text-[#64748B]">{label}</span>
      <div className="flex gap-2 mt-0.5">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 p-0 border-0 bg-transparent" />
        <input className="flex-1 bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </label>
  );
}

/**
 * @param {{ points: string[], onChange: (p: string[]) => void }} props
 */
function PointsField({ points, onChange }) {
  const joined = Array.isArray(points) ? points.join('\n') : '';
  const [v, setV] = useState(joined);
  useEffect(() => setV(joined), [joined]);
  useEffect(() => {
    const t = setTimeout(() => {
      const next = v
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (JSON.stringify(next) !== JSON.stringify(Array.isArray(points) ? points : [])) {
        onChange(next);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [v, points, onChange]);
  return (
    <label className="block">
      <span className="text-xs text-[#64748B]">List bullets (one per line)</span>
      <textarea
        className="w-full bg-[#151530] border border-[#1E1E3F] rounded px-2 py-1 mt-0.5 text-xs min-h-[72px]"
        value={v}
        onChange={(e) => setV(e.target.value)}
      />
    </label>
  );
}
