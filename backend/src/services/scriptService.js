const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

/** Max extra OpenAI calls on 429 before failing (each waits per Retry-After / backoff). */
const OPENAI_429_MAX_RETRIES = 3;

/**
 * Build a clear Error from an OpenAI/axios failure; attach HTTP status for routes.
 * @param {unknown} err
 * @returns {Error & { statusCode?: number }}
 */
function toOpenAIHttpError(err) {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data;
    const detail =
      (typeof data?.error?.message === 'string' && data.error.message) ||
      (typeof data?.message === 'string' && data.message) ||
      null;
    let message;
    if (status === 429) {
      message =
        detail ||
        'OpenAI rate limit reached. Wait a minute, reduce usage, or check billing at https://platform.openai.com';
    } else if (status === 401) {
      message = detail || 'OpenAI API key is missing, invalid, or expired.';
    } else if (status === 403) {
      message = detail || 'OpenAI rejected the request (forbidden). Check API key permissions.';
    } else if (status && status >= 500) {
      message = detail || 'OpenAI service error. Try again shortly.';
    } else {
      message = detail || err.message || 'OpenAI request failed';
    }
    const e = /** @type {Error & { statusCode?: number }} */ (new Error(message));
    if (typeof status === 'number' && status >= 400 && status < 600) {
      e.statusCode = status;
    } else {
      e.statusCode = 502;
    }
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
 * Sleep for OpenAI 429 backoff.
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const SYSTEM_PROMPT = `You are a professional YouTube script writer specializing in tech/AI content.
Generate a complete video script as a JSON object.
Return ONLY valid JSON, no markdown, no explanation.

JSON Schema:
{
  "title": "video title",
  "totalDuration": number (seconds),
  "slides": [
    {
      "id": "uuid",
      "type": "intro|tool|list|fact|outro",
      "order": number,
      "duration": number,
      "content": {
        "title": "string",
        "subtitle": "string (optional)",
        "toolName": "string (for tool type)",
        "category": "string (for tool type)",
        "desc1": "string (for tool type)",
        "desc2": "string (for tool type)",
        "icon": "single capital letter",
        "accentColor": "#hexcolor",
        "points": ["string"] (for list type)
      },
      "animations": { "in": "fadeSlideUp|slideFromLeft|slideFromRight|zoomIn|fadeIn", "out": "fadeOut|slideToLeft|zoomOut" },
      "soundFX": { "onEnter": "whoosh|swipe|pop|ding|null", "onTitle": "pop|ding|null" },
      "narration": "full voiceover text for this slide"
    }
  ],
  "keywords": ["keyword1", "keyword2"] (for Pexels search)
}

Rules:
- Always start with intro slide, end with outro slide
- Tool type slides: use different accentColor for each
- narration: natural speaking voice, 150-180 words per minute rate
- Total slides: 5-10 depending on duration
- Make content engaging, use power words`;

const STRICT_RETRY_SUFFIX =
  '\n\nCRITICAL: Output raw JSON only. No markdown fences. No commentary. Start with { and end with }.';

/**
 * Extract JSON object from model text (handles occasional markdown).
 * @param {string} text
 * @returns {object}
 */
function parseScriptJson(text) {
  const trimmed = String(text).trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object in response');
  }
  const slice = trimmed.slice(start, end + 1);
  return JSON.parse(slice);
}

const ANIM_IN = new Set(['fadeSlideUp', 'slideFromLeft', 'slideFromRight', 'zoomIn', 'fadeIn']);
const ANIM_OUT = new Set(['fadeOut', 'slideToLeft', 'zoomOut']);

/**
 * Map AI script fields (title, points) into tool/list fields used by editor + FFmpeg.
 * @param {object} slide
 * @returns {object}
 */
function normalizeSlideContent(slide) {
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
  return content;
}

/**
 * Ensure each slide has id and soundFX normalized.
 * @param {object} data
 * @returns {object}
 */
function normalizeScript(data) {
  if (!data.slides || !Array.isArray(data.slides)) {
    throw new Error('Invalid script: missing slides array');
  }
  data.slides = data.slides.map((slide, i) => {
    const animIn = slide.animations?.in;
    const animOut = slide.animations?.out;
    return {
      ...slide,
      id: slide.id || uuidv4(),
      order: typeof slide.order === 'number' ? slide.order : i,
      animations: {
        in: ANIM_IN.has(animIn) ? animIn : 'fadeIn',
        out: ANIM_OUT.has(animOut) ? animOut : 'fadeOut',
      },
      soundFX: {
        onEnter: slide.soundFX?.onEnter ?? 'null',
        onTitle: slide.soundFX?.onTitle ?? 'null',
      },
      content: normalizeSlideContent(slide),
    };
  });
  if (!Array.isArray(data.keywords)) {
    data.keywords = [];
  }
  return data;
}

/**
 * Call OpenAI chat completions.
 * @param {string} userContent
 * @param {{ strict?: boolean }} opts
 * @returns {Promise<string>} assistant message content
 */
async function callOpenAI(userContent, opts = {}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'your_key_here') {
    const e = /** @type {Error & { statusCode?: number }} */ (
      new Error('OPENAI_API_KEY is not configured')
    );
    e.statusCode = 503;
    throw e;
  }
  const body = {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT + (opts.strict ? STRICT_RETRY_SUFFIX : '') },
      { role: 'user', content: userContent },
    ],
    temperature: 0.7,
    response_format: { type: 'json_object' },
  };

  let lastErr;
  for (let attempt = 0; attempt < OPENAI_429_MAX_RETRIES; attempt += 1) {
    try {
      const res = await axios.post(OPENAI_URL, body, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 120000,
      });
      const choice = res.data?.choices?.[0]?.message?.content;
      if (!choice) throw new Error('Empty OpenAI response');
      return choice;
    } catch (err) {
      lastErr = err;
      if (!axios.isAxiosError(err) || err.response?.status !== 429) {
        throw toOpenAIHttpError(err);
      }
      if (attempt >= OPENAI_429_MAX_RETRIES - 1) {
        throw toOpenAIHttpError(err);
      }
      const h = err.response?.headers || {};
      const retryAfterSec = parseInt(
        /** @type {string | undefined} */ (h['retry-after'] || h['Retry-After']),
        10
      );
      const waitMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1000, 60000)
        : Math.min(8000, 1000 * 2 ** attempt);
      console.warn(
        `[ScriptService] OpenAI 429, waiting ${waitMs}ms before retry ${attempt + 2}/${OPENAI_429_MAX_RETRIES}`
      );
      await delay(waitMs);
    }
  }
  throw toOpenAIHttpError(lastErr);
}

/**
 * Generate a full script from topic and options.
 * @param {string} topic
 * @param {{ style?: string, duration?: number }} options
 * @returns {Promise<object>}
 */
async function generateScript(topic, options = {}) {
  const style = options.style || 'Educational';
  const duration = Number(options.duration) || 60;
  const userContent = `Topic: ${topic}
Style: ${style}
Target total video duration: approximately ${duration} seconds.

Produce a JSON object matching the schema. totalDuration should be close to ${duration}.
Include diverse slide types (intro, tools or list, outro).`;

  const raw = await callOpenAI(userContent, { strict: false });
  let parsed;
  try {
    parsed = parseScriptJson(raw);
  } catch (parseErr) {
    console.warn('[ScriptService] First parse failed, retrying API once:', parseErr.message);
    const raw2 = await callOpenAI(userContent + STRICT_RETRY_SUFFIX, { strict: true });
    parsed = parseScriptJson(raw2);
  }
  return normalizeScript(parsed);
}

/**
 * Refine an existing script with natural-language instruction.
 * @param {object} scriptData
 * @param {string} instruction
 * @returns {Promise<object>}
 */
async function refineScript(scriptData, instruction) {
  const userContent = `Current script JSON:\n${JSON.stringify(scriptData)}\n\nInstruction:\n${instruction}\n\nReturn the FULL updated script as a single JSON object with the same schema. Preserve ids where possible.`;
  const raw = await callOpenAI(userContent, { strict: false });
  let parsed;
  try {
    parsed = parseScriptJson(raw);
  } catch (parseErr) {
    console.warn('[ScriptService] Refine parse failed, retrying API once:', parseErr.message);
    const raw2 = await callOpenAI(userContent + STRICT_RETRY_SUFFIX, { strict: true });
    parsed = parseScriptJson(raw2);
  }
  return normalizeScript(parsed);
}

module.exports = {
  generateScript,
  refineScript,
};
