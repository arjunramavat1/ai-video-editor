import { baseURL } from '../api/client';

/**
 * Browser URL for `/storage/...` assets. Dev keeps relative paths for the Vite proxy.
 * @param {string} path
 * @returns {string}
 */
export function publicStorageSrc(path) {
  if (!path || typeof path !== 'string') return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  if (import.meta.env.DEV) return p;
  const origin = String(baseURL).replace(/\/$/, '');
  return `${origin}${p}`;
}
