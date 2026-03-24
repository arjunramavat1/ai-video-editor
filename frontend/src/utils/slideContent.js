import { baseURL } from '../api/client';
import { publicStorageSrc } from './mediaUrl';

const ANIM_IN = ['fadeSlideUp', 'slideFromLeft', 'slideFromRight', 'zoomIn', 'fadeIn'];
const ANIM_OUT = ['fadeOut', 'slideToLeft', 'zoomOut'];

/**
 * Resolves a browser-ready URL for slide background video in the editor preview.
 * Same-origin `/storage/...` is returned as-is so the Vite dev proxy can serve files.
 * @param {object} slide
 * @returns {string|null}
 */
export function resolveSlideBackgroundVideoSrc(slide) {
  let raw = slide?.backgroundVideoUrl;
  if (typeof raw !== 'string' || !raw.trim()) {
    const p = slide?.backgroundVideoPath;
    if (typeof p === 'string' && p.trim()) {
      const base = p.split(/[/\\]/).pop();
      if (base) raw = `/storage/videos/${encodeURIComponent(base)}`;
    }
  }
  if (typeof raw !== 'string') return null;
  const t = raw.trim();
  if (!t) return null;
  if (t.startsWith('http://') || t.startsWith('https://')) return t;
  if (t.startsWith('/')) return publicStorageSrc(t);
  return `${baseURL}${t.startsWith('/') ? t : `/${t}`}`;
}

/**
 * Sync AI/script shape (title, points) into fields the editor, preview, and FFmpeg use.
 * @param {object} slide
 * @returns {object}
 */
export function normalizeSlideForEditor(slide) {
  if (!slide || typeof slide !== 'object') return slide;
  const content = { ...(slide.content || {}) };
  const t = String(slide.type || '').toLowerCase();

  if (t === 'tool' || t === 'list' || t === 'fact') {
    if (!String(content.toolName || '').trim() && String(content.title || '').trim()) {
      content.toolName = String(content.title).trim();
    }
    if (!String(content.title || '').trim() && String(content.toolName || '').trim()) {
      content.title = String(content.toolName).trim();
    }
    if (Array.isArray(content.points) && content.points.length) {
      const lines = content.points.map((p) => String(p ?? '').trim()).filter(Boolean);
      if (!String(content.desc1 || '').trim() && lines[0]) {
        content.desc1 = lines[0];
      }
      if (!String(content.desc2 || '').trim() && lines.length > 1) {
        content.desc2 = lines.slice(1).join(' · ');
      }
    }
  }

  const animations = { in: 'fadeIn', out: 'fadeOut', ...(slide.animations || {}) };
  if (!ANIM_IN.includes(animations.in)) animations.in = 'fadeIn';
  if (!ANIM_OUT.includes(animations.out)) animations.out = 'fadeOut';

  return { ...slide, content, animations };
}
