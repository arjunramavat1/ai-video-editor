import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';
import SlidePreview from './SlidePreview';

/**
 * Center preview panel with 16:9 container.
 */
export default function VideoCanvas() {
  const project = useEditorStore((s) => s.project);
  const selectedSlideId = useEditorStore((s) => s.selectedSlideId);
  const containerRef = useRef(null);
  const [scale, setScale] = useState(0.35);

  const slide = project?.slides?.find((s) => s.id === selectedSlideId) ?? null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const sw = w / 1920;
      const sh = h / 1080;
      setScale(Math.max(0.15, Math.min(sw, sh) * 0.95));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-0 flex items-center justify-center rounded-lg overflow-hidden"
      style={{ background: '#000', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--border)' }}
    >
      {!slide ? (
        <div className="flex flex-col items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
          <Film className="w-12 h-12 opacity-50" />
          <p>Select a slide to preview</p>
        </div>
      ) : (
        <div className="flex items-center justify-center" style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}>
          <SlidePreview slide={slide} scale={1} />
        </div>
      )}
    </div>
  );
}
