import { useCallback, useMemo, useRef, useEffect } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useEditorStore } from '../../store/editorStore';
import SlideBlock from './SlideBlock';

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function WaveBars({ slideId, width }) {
  const seed = hashStr(slideId || 'x');
  const bars = 24;
  const w = Math.max(width, 60);
  const bw = w / bars;
  return (
    <div className="flex items-end h-8 gap-px opacity-80" style={{ width: w }}>
      {Array.from({ length: bars }).map((_, i) => {
        const h = 6 + ((seed >> (i % 8)) % 22);
        return <div key={i} className="bg-violet-400/60 rounded-sm" style={{ width: Math.max(1, bw - 1), height: h }} />;
      })}
    </div>
  );
}

/**
 * Timeline with ruler, video/audio/SFX rows, playhead.
 */
export default function Timeline() {
  const project = useEditorStore((s) => s.project);
  const slides = project?.slides || [];
  const zoomLevel = useEditorStore((s) => s.zoomLevel);
  const setZoom = useEditorStore((s) => s.setZoom);
  const currentTime = useEditorStore((s) => s.currentTime);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const reorderSlides = useEditorStore((s) => s.reorderSlides);
  const addSlide = useEditorStore((s) => s.addSlide);

  const scrollRef = useRef(null);
  const totalDuration = useMemo(() => slides.reduce((a, s) => a + (Number(s.duration) || 0), 0), [slides]);
  const trackWidth = Math.max(400, totalDuration * zoomLevel + 80);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = useCallback(
    (event) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = slides.findIndex((s) => s.id === active.id);
      const newIndex = slides.findIndex((s) => s.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return;
      reorderSlides(oldIndex, newIndex);
    },
    [slides, reorderSlides]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      const st = useEditorStore.getState();
      if (!st.isPlaying) return;
      const list = st.project?.slides || [];
      const d = list.reduce((a, s) => a + (Number(s.duration) || 0), 0);
      const nt = st.currentTime + 0.05;
      if (nt >= d) {
        st.setPlaying(false);
        st.setCurrentTime(0);
      } else {
        st.setCurrentTime(nt);
        let acc = 0;
        for (const s of list) {
          const sd = Math.max(0.001, Number(s.duration) || 0);
          if (nt < acc + sd) {
            if (st.selectedSlideId !== s.id) {
              st.selectSlide(s.id);
            }
            break;
          }
          acc += sd;
        }
      }
    }, 50);
    return () => clearInterval(id);
  }, [isPlaying]);

  const playheadLeft = currentTime * zoomLevel;

  const onPlayheadPointerDown = (e) => {
    e.preventDefault();
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const update = (clientX) => {
      const x = clientX - rect.left + el.scrollLeft;
      setCurrentTime(Math.max(0, x / zoomLevel));
    };
    update(e.clientX);
    const onMove = (ev) => update(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const tickStep = totalDuration > 120 ? 5 : 1;
  const ticks = Math.ceil(totalDuration / tickStep) + 1;

  return (
    <div className="flex flex-col h-full min-h-0 border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
      <div ref={scrollRef} className="flex-1 overflow-auto relative">
        <div className="relative" style={{ width: trackWidth, minHeight: 200 }}>
          <div className="h-6 border-b flex items-end text-[10px] text-[#64748B] select-none" style={{ borderColor: 'var(--border)', width: trackWidth }}>
            {Array.from({ length: ticks }).map((_, i) => (
              <div key={i} className="shrink-0 border-l pl-1" style={{ width: tickStep * zoomLevel, borderColor: 'var(--border)' }}>
                {i * tickStep}s
              </div>
            ))}
          </div>

          <div className="px-2 py-2 space-y-2">
            <div className="text-[10px] uppercase tracking-wide text-[#64748B]">Video</div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={slides.map((s) => s.id)} strategy={horizontalListSortingStrategy}>
                <div className="flex flex-row gap-1 items-stretch min-h-[56px]">
                  {slides.map((s, i) => (
                    <SlideBlock key={s.id} slide={s} zoom={zoomLevel} index={i} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            <div className="text-[10px] uppercase tracking-wide text-[#64748B]">Audio</div>
            <div className="flex flex-row gap-1">
              {slides.map((s) => (
                <div key={s.id} className="shrink-0 rounded border border-[#1E1E3F] px-1 py-1 bg-black/30" style={{ width: Math.max(60, (Number(s.duration) || 1) * zoomLevel) }}>
                  <WaveBars slideId={s.id} width={(Number(s.duration) || 1) * zoomLevel} />
                </div>
              ))}
            </div>

            <div className="text-[10px] uppercase tracking-wide text-[#64748B]">SFX</div>
            <div className="flex flex-row gap-1 h-6 items-center relative">
              {slides.map((s) => {
                const w = Math.max(60, (Number(s.duration) || 1) * zoomLevel);
                const accent = s.content?.accentColor || '#7C3AED';
                return (
                  <div key={s.id} className="relative shrink-0 h-2" style={{ width: w }}>
                    <span className="absolute left-2 top-0 w-2 h-2 rotate-45" style={{ background: accent }} title="enter" />
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-30 pointer-events-none"
            style={{ left: playheadLeft + 8 }}
          />
          <button
            type="button"
            className="absolute top-0 bottom-0 w-3 z-40 cursor-col-resize opacity-0 hover:opacity-100"
            style={{ left: playheadLeft }}
            onMouseDown={onPlayheadPointerDown}
            aria-label="Seek"
          />
        </div>
      </div>

      <div className="h-10 flex items-center gap-2 px-2 border-t shrink-0" style={{ borderColor: 'var(--border)' }}>
        <button type="button" className="px-2 py-1 rounded text-xs hover:bg-white/5" onClick={() => setZoom(zoomLevel - 4)}>
          −
        </button>
        <span className="text-xs w-14 text-center">{Math.round(zoomLevel)}px/s</span>
        <button type="button" className="px-2 py-1 rounded text-xs hover:bg-white/5" onClick={() => setZoom(zoomLevel + 4)}>
          +
        </button>
        <select
          className="ml-2 bg-[#151530] border border-[#1E1E3F] rounded text-xs px-2 py-1"
          onChange={(e) => addSlide(e.target.value)}
          defaultValue=""
        >
          <option value="" disabled>
            Add slide…
          </option>
          <option value="intro">Intro</option>
          <option value="tool">Tool</option>
          <option value="list">List</option>
          <option value="fact">Fact</option>
          <option value="outro">Outro</option>
        </select>
        <span className="ml-auto text-xs text-[#94A3B8]">Total {totalDuration.toFixed(1)}s</span>
      </div>
    </div>
  );
}
