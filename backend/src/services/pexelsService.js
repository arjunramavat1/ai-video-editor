const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');
const fileManager = require('../utils/fileManager');

const PEXELS_SEARCH = 'https://api.pexels.com/videos/search';

/**
 * Pick the best video file for editing (prefer wide HD).
 * @param {object} v Pexels video object
 * @returns {object|undefined}
 */
function pickBestVideoFile(v) {
  const files = v.video_files || [];
  return (
    files.find((x) => x.width >= 1920 && x.link) ||
    files.find((x) => x.width >= 1280 && x.link) ||
    files.find((x) => x.quality === 'hd' && x.link) ||
    files.find((x) => x.quality === 'sd' && x.link) ||
    files.find((x) => x.link) ||
    undefined
  );
}

/**
 * True if dimensions are usable in the 1920×1080 pipeline (relaxed so we return more variety).
 * @param {object} file
 * @returns {boolean}
 */
function isReasonableSize(file) {
  if (!file) return false;
  const w = file.width || 0;
  const h = file.height || 0;
  if (w >= 1920 || (w >= 1280 && h >= 720)) return true;
  if (w >= 960 && h >= 540) return true;
  return w >= 640 && h >= 360;
}

/**
 * Map Pexels video + chosen file to our DTO.
 * @param {object} v
 * @param {object} file
 * @returns {object}
 */
function mapPexelsVideo(v, file) {
  return {
    id: String(v.id),
    pexelsId: v.id,
    url: file?.link || '',
    localPath: null,
    width: file?.width || 0,
    height: file?.height || 0,
    duration: v.duration || 0,
    thumbnail: v.image || v.video_pictures?.[0]?.picture || '',
    downloaded: false,
  };
}

/**
 * Search Pexels and return metadata (optionally download).
 * Fetches a larger page from Pexels then ranks by resolution so we don't end up with only 1–2 hits.
 * @param {string[]} keywords
 * @param {number} [count=5]
 * @param {{ page?: number, orientation?: string }} [options] orientation: landscape | portrait | square | any (omit param)
 * @returns {Promise<object[]>}
 */
async function searchVideos(keywords, count = 5, options = {}) {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey || apiKey === 'your_key_here') {
    throw new Error('PEXELS_API_KEY is not configured');
  }
  const query = Array.isArray(keywords) ? keywords.join(' ') : String(keywords);
  const need = Math.min(Math.max(1, Number(count) || 5), 15);
  const page = Math.max(1, Math.min(Number(options.page) || 1, 500));
  /** Pexels video search typically caps per_page at 15; use max page fill then rank. */
  const perPage = Math.min(15, Math.max(need, 10));

  const params = {
    query,
    per_page: perPage,
    page,
  };
  const orient = String(options.orientation || 'landscape').toLowerCase();
  if (orient === 'landscape' || orient === 'portrait' || orient === 'square') {
    params.orientation = orient;
  }

  const res = await axios.get(PEXELS_SEARCH, {
    headers: { Authorization: apiKey },
    params,
    timeout: 30000,
  });
  const raw = res.data?.videos || [];

  const candidates = [];
  for (const v of raw) {
    const file = pickBestVideoFile(v);
    if (!file?.link) continue;
    const w = file.width || 0;
    const h = file.height || 0;
    if (w < 480 || h < 270) continue;
    const score = (isReasonableSize(file) ? 1000000 : 0) + w * h;
    candidates.push({ v, file, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const picked = [];
  for (const { v, file } of candidates) {
    if (seen.has(v.id)) continue;
    seen.add(v.id);
    picked.push(mapPexelsVideo(v, file));
    if (picked.length >= need) break;
  }

  if (picked.length < need) {
    for (const v of raw) {
      if (picked.length >= need) break;
      if (seen.has(v.id)) continue;
      const file = pickBestVideoFile(v);
      if (!file?.link) continue;
      seen.add(v.id);
      picked.push(mapPexelsVideo(v, file));
    }
  }

  return picked.slice(0, need);
}

/**
 * Download video to storage/videos; emit socket progress.
 * @param {string} videoUrl
 * @param {string} filename
 * @param {import('socket.io').Server | null} io
 * @returns {Promise<string>} local absolute path
 */
async function downloadVideo(videoUrl, filename, io = null) {
  if (!videoUrl) throw new Error('videoUrl required');
  const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_') || `video-${Date.now()}.mp4`;
  const dest = fileManager.generatePath('videos', safeName);
  try {
    await fs.access(dest);
    console.log('[PexelsService] Cache hit', safeName);
    return dest;
  } catch {
    /* download */
  }
  const res = await axios.get(videoUrl, {
    responseType: 'stream',
    timeout: 300000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
  const total = parseInt(res.headers['content-length'] || '0', 10);
  let received = 0;
  const { createWriteStream } = require('fs');
  const write = createWriteStream(dest);
  await new Promise((resolve, reject) => {
    res.data.on('data', (chunk) => {
      received += chunk.length;
      if (io && total > 0) {
        const percent = Math.min(100, Math.round((received / total) * 100));
        io.emit('media_progress', { type: 'video_download', percent, filename: safeName });
      }
    });
    res.data.pipe(write);
    write.on('finish', resolve);
    write.on('error', reject);
    res.data.on('error', reject);
  });
  if (io) {
    io.emit('media_progress', { type: 'video_download', percent: 100, filename: safeName });
  }
  return dest;
}

/**
 * List downloaded videos with basic metadata.
 * @returns {Promise<object[]>}
 */
async function getDownloadedVideos() {
  const dir = path.join(fileManager.getStorageRoot(), 'videos');
  let names = [];
  try {
    names = await fs.readdir(dir);
  } catch {
    return [];
  }
  const list = [];
  for (const name of names) {
    if (!/\.(mp4|webm|mov)$/i.test(name)) continue;
    const full = path.join(dir, name);
    try {
      const st = await fs.stat(full);
      list.push({
        filename: name,
        path: full,
        url: `/storage/videos/${encodeURIComponent(name)}`,
        size: st.size,
        mtime: st.mtime.toISOString(),
      });
    } catch {
      /* skip */
    }
  }
  list.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
  return list;
}

module.exports = {
  searchVideos,
  downloadVideo,
  getDownloadedVideos,
};
