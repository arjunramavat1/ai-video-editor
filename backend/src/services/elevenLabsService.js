const fs = require('fs/promises');
const axios = require('axios');
const ffmpeg = require('fluent-ffmpeg');
const fileManager = require('../utils/fileManager');

/**
 * Premade voice (Adam) — works on free API. Rachel (`21m00Tcm4TlvDq8ikWAM`) and many
 * “library” voices are blocked for free-tier API; override with ELEVENLABS_VOICE_ID.
 * @see https://elevenlabs.io/docs/api-reference/text-to-speech
 */
const DEFAULT_VOICE_ID = 'pNInz6obpgDQGcFmaJgB';
const TTS_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';

/**
 * Default TTS model: `eleven_monolingual_v1` / `eleven_multilingual_v1` are deprecated and off the free tier.
 * Override with `ELEVENLABS_MODEL_ID` or `voiceOptions.modelId` (e.g. `eleven_flash_v2_5` for fastest/cheapest).
 */
const DEFAULT_MODEL_ID = 'eleven_multilingual_v2';

/**
 * Normalize API key from env (trailing newlines/spaces in .env cause 401).
 * @param {string | undefined} raw
 * @returns {string}
 */
function normalizeApiKey(raw) {
  if (raw == null || typeof raw !== 'string') return '';
  return raw.trim();
}

/**
 * Model id from env or built-in default.
 * @returns {string}
 */
function resolvedDefaultModelId() {
  const fromEnv = normalizeApiKey(process.env.ELEVENLABS_MODEL_ID);
  return fromEnv || DEFAULT_MODEL_ID;
}

/**
 * Voice id from env or built-in premade default.
 * @returns {string}
 */
function resolvedDefaultVoiceId() {
  const fromEnv = normalizeApiKey(process.env.ELEVENLABS_VOICE_ID);
  return fromEnv || DEFAULT_VOICE_ID;
}

/**
 * Human-readable message from ElevenLabs error response.
 * @param {unknown} data
 * @returns {string | null}
 */
function detailFromResponseData(data) {
  if (data == null) return null;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (Buffer.isBuffer(data)) {
    try {
      const s = data.toString('utf8').trim();
      if (!s) return null;
      const j = JSON.parse(s);
      return detailFromResponseData(j);
    } catch {
      return data.toString('utf8').slice(0, 200) || null;
    }
  }
  if (typeof data === 'object') {
    const d = /** @type {Record<string, unknown>} */ (data);
    if (typeof d.detail === 'string' && d.detail.trim()) return d.detail.trim();
    if (d.detail && typeof d.detail === 'object') {
      const m = /** @type {Record<string, unknown>} */ (d.detail).message;
      if (typeof m === 'string' && m.trim()) return m.trim();
    }
    if (typeof d.message === 'string' && d.message.trim()) return d.message.trim();
  }
  return null;
}

/**
 * @param {unknown} err
 * @returns {Error & { statusCode?: number }}
 */
function toElevenLabsHttpError(err) {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    let data = err.response?.data;
    if (Buffer.isBuffer(data)) {
      try {
        data = JSON.parse(data.toString('utf8'));
      } catch {
        /* keep buffer */
      }
    }
    const detail = detailFromResponseData(data);
    let message;
    const libraryOrTierBlock =
      detail &&
      /library voices?|free users cannot|free tier|upgrade your subscription/i.test(detail);
    if (libraryOrTierBlock) {
      message = `${detail} — Free API: use premade voices only (see Voice list: premade first), or set ELEVENLABS_VOICE_ID in backend/.env.`;
    } else if (status === 401) {
      message =
        detail ||
        'ElevenLabs rejected the API key (401). Set ELEVENLABS_API_KEY in backend/.env to your key from https://elevenlabs.io — no quotes, no extra spaces.';
    } else if (status === 403) {
      message = detail || 'ElevenLabs forbidden (403). Check subscription and API access.';
    } else if (status === 429) {
      message = detail || 'ElevenLabs rate limit (429). Wait and retry or upgrade plan.';
    } else if (status && status >= 500) {
      message = detail || 'ElevenLabs server error. Try again later.';
    } else {
      message = detail || err.message || 'ElevenLabs request failed';
    }
    const e = /** @type {Error & { statusCode?: number }} */ (new Error(message));
    e.statusCode = typeof status === 'number' && status >= 400 && status < 600 ? status : 502;
    return e;
  }
  if (err instanceof Error) {
    const e = /** @type {Error & { statusCode?: number }} */ (err);
    if (e.statusCode == null) e.statusCode = 500;
    return e;
  }
  const e = /** @type {Error & { statusCode?: number }} */ (new Error(String(err)));
  e.statusCode = 500;
  return e;
}

/**
 * Probe audio duration in seconds.
 * @param {string} filePath
 * @returns {Promise<number>}
 */
function probeDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) reject(err);
      else resolve(Number(metadata?.format?.duration) || 0);
    });
  });
}

/**
 * Generate voice MP3 for slide narration.
 * @param {string} text
 * @param {string} slideId
 * @param {object} [options={}]
 * @returns {Promise<{ audioPath: string, audioUrl: string, duration: number, characterCount: number }>}
 */
async function generateVoice(text, slideId, options = {}) {
  const apiKey = normalizeApiKey(process.env.ELEVENLABS_API_KEY);
  if (!apiKey || apiKey === 'your_key_here') {
    const e = /** @type {Error & { statusCode?: number }} */ (
      new Error(
        'ELEVENLABS_API_KEY is not set in backend/.env. Get a key at https://elevenlabs.io and restart the server.'
      )
    );
    e.statusCode = 503;
    throw e;
  }
  const voiceId = options.voiceId || resolvedDefaultVoiceId();
  const safeSlide = String(slideId).replace(/[^a-zA-Z0-9-_]/g, '_');
  const filename = `slide-${safeSlide}.mp3`;
  const dest = fileManager.generatePath('audio', filename);

  const similarityBoost =
    options.similarity_boost ?? options.similarityBoost ?? 0.75;

  const body = {
    text: String(text || ''),
    model_id: options.modelId || resolvedDefaultModelId(),
    voice_settings: {
      stability: options.stability ?? 0.5,
      similarity_boost: similarityBoost,
    },
  };

  let res;
  try {
    res = await axios.post(`${TTS_BASE}/${voiceId}`, body, {
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      responseType: 'arraybuffer',
      timeout: 120000,
    });
  } catch (err) {
    throw toElevenLabsHttpError(err);
  }

  await fs.writeFile(dest, Buffer.from(res.data));
  let duration = 0;
  try {
    duration = await probeDuration(dest);
  } catch (e) {
    console.warn('[ElevenLabsService] ffprobe failed', e.message);
  }

  const characterCount = body.text.length;
  return {
    audioPath: dest,
    audioUrl: `/storage/audio/${encodeURIComponent(filename)}`,
    duration,
    characterCount,
  };
}

/**
 * List available voices (simplified).
 * @returns {Promise<{ id: string, name: string, category: string }[]>}
 */
async function getVoiceList() {
  const apiKey = normalizeApiKey(process.env.ELEVENLABS_API_KEY);
  if (!apiKey || apiKey === 'your_key_here') {
    const e = /** @type {Error & { statusCode?: number }} */ (
      new Error(
        'ELEVENLABS_API_KEY is not set in backend/.env. Get a key at https://elevenlabs.io and restart the server.'
      )
    );
    e.statusCode = 503;
    throw e;
  }
  let res;
  try {
    res = await axios.get('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
      timeout: 30000,
    });
  } catch (err) {
    throw toElevenLabsHttpError(err);
  }
  const voices = res.data?.voices || [];
  const mapped = voices.map((v) => ({
    id: v.voice_id,
    name: v.name,
    category: typeof v.category === 'string' ? v.category : '',
  }));
  /** Premade/default voices first so free-tier API callers pick a working voice by default. */
  mapped.sort((a, b) => {
    const ap = a.category === 'premade' ? 0 : 1;
    const bp = b.category === 'premade' ? 0 : 1;
    if (ap !== bp) return ap - bp;
    return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });
  });
  return mapped;
}

module.exports = {
  generateVoice,
  getVoiceList,
  DEFAULT_VOICE_ID,
};
