import { memo, useCallback, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useEditorStore } from '../../store/editorStore';

/**
 * One sortable timeline clip.
 * @param {{ slide: object, zoom: number, index: number }} props
 */
function SlideBlock({ slide, zoom, index }) {
  const selectedSlideId = useEditorStore((s) => s.selectedSlideId);
  const selectSlide = useEditorStore((s) => s.selectSlide);
  const updateSlide = useEditorStore((s) => s.updateSlide);
  const removeSlide = useEditorStore((s) => s.removeSlide);
  const duplicateSlide = useEditorStore((s) => s.duplicateSlide);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slide.id });
  const dur = Number(slide.duration) || 1;
  const widthPx = Math.max(60, dur * zoom);
  const accent = slide.content?.accentColor || '#7C3AED';
  const selected = selectedSlideId === slide.id;
  const [menuOpen, setMenuOpen] = useState(false);
  const [resizing, setResizing] = useState(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    width: widthPx,
    minWidth: 60,
    height: 56,
    background: `${accent}33`,
    borderLeft: `3px solid ${accent}`,
    boxShadow: selected ? `0 0 0 2px ${accent}` : undefined,
    opacity: isDragging ? 0.85 : 1,
  };

  const onResizeDown = useCallback(
    (e) => {
      e.stopPropagation();
      e.preventDefault();
      setResizing(true);
      const startX = e.clientX;
      const startDur = dur;
      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const next = Math.max(1, startDur + dx / zoom);
        updateSlide(slide.id, { duration: Math.round(next * 10) / 10 });
      };
      const onUp = () => {
        setResizing(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [dur, slide.id, updateSlide, zoom]
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative shrink-0 rounded cursor-pointer flex items-stretch group"
      onClick={() => selectSlide(slide.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuOpen(true);
      }}
    >
      <button
        type="button"
        className="px-1 flex items-center text-white/40 hover:text-white/80"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <div className="flex-1 py-1 pr-2 min-w-0 flex flex-col justify-center">
        <div className="text-xs font-medium text-white/90 truncate">
          {index + 1}. {slide.content?.title || slide.content?.toolName || slide.type}
        </div>
        <div className="text-[10px] opacity-70">{dur}s</div>
      </div>
      <button
        type="button"
        className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/10"
        onMouseDown={onResizeDown}
        aria-label="Resize duration"
      />
      {menuOpen && (
        <>
          <button type="button" className="fixed inset-0 z-40" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div
            className="absolute z-50 top-full mt-1 right-0 rounded border text-sm py-1 min-w-[140px] shadow-lg"
            style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              className="w-full text-left px-3 py-1.5 hover:bg-white/5"
              onClick={() => {
                duplicateSlide(slide.id);
                setMenuOpen(false);
              }}
            >
              Duplicate
            </button>
            <button
              type="button"
              className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-red-400"
              onClick={() => {
                removeSlide(slide.id);
                setMenuOpen(false);
              }}
            >
              Delete
            </button>
          </div>
        </>
      )}
      {resizing && <div className="absolute inset-0 pointer-events-none ring-1 ring-white/30 rounded" />}
    </div>
  );
}

export default memo(SlideBlock);
