import { memo } from 'react';
import { motion } from 'framer-motion';
import { resolveSlideBackgroundVideoSrc } from '../../utils/slideContent';

/**
 * 16:9 stage with optional full-bleed background video (editor preview).
 * @param {{ slide: object, scale: number, children: import('react').ReactNode }} props
 */
function PreviewStage({ slide, scale, children }) {
  const bgUrl = resolveSlideBackgroundVideoSrc(slide);
  return (
    <div
      className="relative overflow-hidden rounded-md shadow-xl"
      style={{
        width: 1920 * scale,
        height: 1080 * scale,
        background: bgUrl ? '#0a0a12' : 'var(--bg-primary)',
      }}
    >
      {bgUrl ? (
        <video
          key={bgUrl}
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover pointer-events-none"
          style={{ zIndex: 0 }}
          src={bgUrl}
          muted
          loop
          playsInline
          autoPlay
        />
      ) : null}
      <div className="absolute inset-0 z-[1] pointer-events-none">{children}</div>
    </div>
  );
}

/**
 * HTML/CSS preview of one slide (mirrors export styling).
 * @param {{ slide: object, scale: number }} props
 */
function SlidePreview({ slide, scale }) {
  if (!slide) return null;
  const type = (slide.type || 'intro').toLowerCase();
  const c = slide.content || {};
  const accent = c.accentColor || '#7C3AED';
  const hasBgVideo = !!resolveSlideBackgroundVideoSrc(slide);
  /** Solid cards when no video; glass overlay when video shows through */
  const panelStyle = hasBgVideo
    ? {
        background: 'rgba(17, 17, 39, 0.5)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
      }
    : { background: 'var(--bg-card)' };
  const textShadow = hasBgVideo ? '0 2px 8px rgba(0,0,0,0.85), 0 1px 2px rgba(0,0,0,0.9)' : undefined;

  const bar = (
    <>
      <div className="absolute top-0 left-0 right-0 h-1.5" style={{ background: accent }} />
      <div className="absolute bottom-0 left-0 right-0 h-1.5 opacity-40" style={{ background: accent }} />
    </>
  );

  if (type === 'intro') {
    return (
      <PreviewStage slide={slide} scale={scale}>
        {bar}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="absolute rounded"
          style={{
            left: 260 * scale,
            top: 200 * scale,
            width: 1400 * scale,
            height: 440 * scale,
            ...panelStyle,
          }}
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="absolute font-bold text-center px-4"
          style={{
            color: 'var(--text-primary)',
            left: 0,
            right: 0,
            top: 320 * scale,
            fontSize: 72 * scale,
            lineHeight: 1.1,
            textShadow,
          }}
        >
          {c.title || 'Title'}
        </motion.div>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="absolute text-center px-4 w-full"
          style={{
            top: 420 * scale,
            fontSize: 36 * scale,
            color: 'var(--text-secondary)',
            textShadow,
          }}
        >
          {c.subtitle || ''}
        </motion.div>
      </PreviewStage>
    );
  }

  if (type === 'tool' || type === 'list' || type === 'fact') {
    const letter = (c.icon || 'T').slice(0, 1);
    return (
      <PreviewStage slide={slide} scale={scale}>
        {bar}
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          className="absolute rounded"
          style={{
            left: 60 * scale,
            top: 120 * scale,
            width: 500 * scale,
            height: 640 * scale,
            ...panelStyle,
          }}
        />
        <div className="absolute" style={{ left: 60 * scale, top: 120 * scale, width: 500 * scale, height: 4 * scale, background: accent }} />
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="absolute flex items-center justify-center font-bold rounded-lg"
          style={{
            left: 185 * scale,
            top: 180 * scale,
            width: 180 * scale,
            height: 180 * scale,
            background: hasBgVideo ? `${accent}55` : `${accent}26`,
            color: accent,
            fontSize: 120 * scale,
            textShadow: hasBgVideo ? textShadow : undefined,
          }}
        >
          {letter}
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="absolute font-semibold"
          style={{
            left: 80 * scale,
            top: 400 * scale,
            fontSize: 40 * scale,
            maxWidth: 460 * scale,
            color: 'var(--text-primary)',
            textShadow,
          }}
        >
          {c.toolName || c.title || 'Tool'}
        </motion.div>
        <div
          className="absolute text-sm"
          style={{ left: 80 * scale, top: 460 * scale, fontSize: 28 * scale, color: 'var(--text-primary)', textShadow }}
        >
          {c.category || ''}
        </div>
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="absolute"
          style={{ left: 620 * scale, top: 260 * scale, maxWidth: 1200 * scale }}
        >
          {c.desc1 || c.desc2 ? (
            <>
              <div style={{ fontSize: 32 * scale, color: 'var(--text-primary)', textShadow }}>{c.desc1 || ''}</div>
              <div style={{ fontSize: 28 * scale, color: 'var(--text-secondary)', marginTop: 8 * scale, textShadow }}>{c.desc2 || ''}</div>
            </>
          ) : Array.isArray(c.points) && c.points.length > 0 ? (
            <ul className="list-disc pl-5 space-y-1" style={{ fontSize: 28 * scale, color: 'var(--text-primary)', textShadow }}>
              {c.points.map((p, i) => (
                <li key={i}>{String(p ?? '')}</li>
              ))}
            </ul>
          ) : null}
        </motion.div>
      </PreviewStage>
    );
  }

  return (
    <PreviewStage slide={slide} scale={scale}>
      {bar}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="absolute rounded"
        style={{
          left: 360 * scale,
          top: 240 * scale,
          width: 1200 * scale,
          height: 400 * scale,
          ...panelStyle,
        }}
      />
      <div
        className="absolute font-semibold text-center w-full px-8"
        style={{ top: 320 * scale, fontSize: 56 * scale, color: 'var(--text-primary)', textShadow }}
      >
        {c.title || c.question || 'Thanks for watching'}
      </div>
      <div
        className="absolute flex gap-8 font-bold"
        style={{ left: 500 * scale, top: 500 * scale, fontSize: 36 * scale, color: '#ef4444', textShadow }}
      >
        <span>LIKE</span>
        <span>SUBSCRIBE</span>
      </div>
    </PreviewStage>
  );
}

export default memo(SlidePreview);
