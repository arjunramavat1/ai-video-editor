const { spawn } = require('child_process');
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const fileManager = require('../utils/fileManager');

/**
 * Run ffmpeg CLI; optionally track child for cancellation.
 * @param {string[]} args Arguments after `ffmpeg -y`
 * @param {{ ffmpegChild?: import('child_process').ChildProcess | null, logs?: string[] }} [job]
 * @returns {Promise<void>}
 */
function runFfmpeg(args, job) {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ['-y', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (job) {
      job.ffmpegChild = proc;
    }
    let errBuf = '';
    proc.stderr.on('data', (d) => {
      errBuf += d.toString();
      if (job?.logs) {
        const lines = errBuf.split('\n').slice(-3);
        job.logs = lines;
      }
    });
    proc.on('error', (e) => {
      if (job) job.ffmpegChild = null;
      reject(e);
    });
    proc.on('close', (code) => {
      if (job) job.ffmpegChild = null;
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited ${code}: ${errBuf.slice(-1200)}`));
    });
  });
}

/**
 * Escape text for safe inclusion in SVG.
 * @param {string} s
 * @returns {string}
 */
function escapeXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalize hex color for SVG (default accent).
 * @param {string} hex
 * @returns {string}
 */
function hexSvg(hex) {
  const h = (hex || '#7C3AED').trim();
  return /^#[0-9A-Fa-f]{6}$/.test(h) ? h : '#7C3AED';
}

/**
 * Resolve `/storage/<subdir>/file` URL to an absolute path under the storage root (path-safe).
 * @param {string} urlPath
 * @returns {string|null}
 */
function pathFromStorageUrl(urlPath) {
  if (!urlPath || typeof urlPath !== 'string') return null;
  const trimmed = urlPath.trim();
  if (!trimmed.startsWith('/storage/')) return null;
  const segments = trimmed
    .slice('/storage/'.length)
    .split('/')
    .filter((s) => s && s !== '.' && s !== '..')
    .map((s) => decodeURIComponent(s));
  if (segments.length < 2) return null;
  const [subdir, ...rest] = segments;
  const allowed = new Set(['videos', 'audio', 'output', 'temp', 'projects']);
  if (!allowed.has(subdir)) return null;
  const rootResolved = path.resolve(fileManager.getStorageRoot());
  const candidate = path.resolve(rootResolved, subdir, ...rest);
  const rel = path.relative(rootResolved, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return candidate;
}

/**
 * @param {object} slide
 * @returns {boolean}
 */
function slideHasBackgroundVideo(slide) {
  if (!slide) return false;
  if (slide.backgroundVideoPath && String(slide.backgroundVideoPath).trim()) return true;
  const u = slide.backgroundVideoUrl;
  return typeof u === 'string' && u.trim().length > 0;
}

const DEFAULT_ENCODE = { fps: 30, preset: 'fast', crf: '23' };

/**
 * Map UI export settings to x264 / framerate (from Render modal).
 * @param {object} [exportOptions]
 * @returns {{ fps: number, preset: string, crf: string }}
 */
function normalizeEncodeOptions(exportOptions) {
  if (!exportOptions || typeof exportOptions !== 'object') return { ...DEFAULT_ENCODE };
  const fpsN = Number(exportOptions.fps);
  const fps = [24, 30, 60].includes(fpsN) ? fpsN : 30;
  const q = String(exportOptions.quality || 'balanced').toLowerCase();
  let preset = 'fast';
  let crf = '23';
  if (q === 'fast') {
    preset = 'veryfast';
    crf = '26';
  } else if (q === 'high') {
    preset = 'medium';
    crf = '18';
  }
  return { fps, preset, crf };
}

/**
 * Build 1920×1080 slide SVG matching editor visual style.
 * @param {object} slide
 * @returns {string}
 */
function buildSlideSvg(slide) {
  const type = String(slide.type || 'intro').toLowerCase();
  const content = slide.content || {};
  const accent = hexSvg(content.accentColor);
  const accentRgb = accent;
  const bottomBar = `${accent}66`;
  const hasBg = slideHasBackgroundVideo(slide);
  const cardPanel = hasBg ? 'fill="#111127" opacity="0.55"' : 'fill="#131320"';

  if (type === 'intro') {
    const title = escapeXml(content.title || 'Title');
    const sub = escapeXml(content.subtitle || '');
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <rect width="1920" height="1080" fill="#0D0D1A"/>
  <rect x="0" y="0" width="1920" height="6" fill="${accentRgb}"/>
  <rect x="0" y="1074" width="1920" height="6" fill="${bottomBar}"/>
  <rect x="260" y="200" width="1400" height="440" ${cardPanel} rx="4"/>
  <text x="960" y="380" text-anchor="middle" fill="#ffffff" font-size="72" font-family="system-ui,sans-serif" font-weight="700">${title}</text>
  <text x="960" y="460" text-anchor="middle" fill="#94A3B8" font-size="36" font-family="system-ui,sans-serif">${sub}</text>
</svg>`;
  }

  if (type === 'tool' || type === 'list' || type === 'fact') {
    const letter = escapeXml((content.icon || 'T').slice(0, 1));
    const name = escapeXml(content.toolName || content.title || 'Tool');
    const cat = escapeXml(content.category || '');
    const d1 = escapeXml(content.desc1 || '');
    const d2 = escapeXml(content.desc2 || '');
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <rect width="1920" height="1080" fill="#0D0D1A"/>
  <rect x="0" y="0" width="1920" height="6" fill="${accentRgb}"/>
  <rect x="0" y="1074" width="1920" height="6" fill="${bottomBar}"/>
  <rect x="60" y="120" width="500" height="640" ${cardPanel} rx="4"/>
  <rect x="60" y="120" width="500" height="4" fill="${accentRgb}"/>
  <rect x="185" y="180" width="180" height="180" fill="${accentRgb}26" rx="8"/>
  <text x="275" y="305" text-anchor="middle" fill="${accentRgb}" font-size="120" font-family="system-ui,sans-serif" font-weight="700">${letter}</text>
  <text x="80" y="450" fill="#ffffff" font-size="40" font-family="system-ui,sans-serif" font-weight="600">${name}</text>
  <text x="80" y="510" fill="#E2E8F0" font-size="28" font-family="system-ui,sans-serif">${cat}</text>
  <text x="620" y="320" fill="#E2E8F0" font-size="32" font-family="system-ui,sans-serif">${d1}</text>
  <text x="620" y="380" fill="#94A3B8" font-size="28" font-family="system-ui,sans-serif">${d2}</text>
</svg>`;
  }

  const q = escapeXml(content.title || content.question || 'Thanks for watching');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <rect width="1920" height="1080" fill="#0D0D1A"/>
  <rect x="0" y="0" width="1920" height="6" fill="${accentRgb}"/>
  <rect x="0" y="1074" width="1920" height="6" fill="${bottomBar}"/>
  <rect x="360" y="240" width="1200" height="400" ${cardPanel} rx="4"/>
  <text x="960" y="360" text-anchor="middle" fill="#ffffff" font-size="56" font-family="system-ui,sans-serif" font-weight="600">${q}</text>
  <text x="560" y="540" fill="#ef4444" font-size="36" font-family="system-ui,sans-serif" font-weight="700">LIKE</text>
  <text x="900" y="540" fill="#ef4444" font-size="36" font-family="system-ui,sans-serif" font-weight="700">SUBSCRIBE</text>
</svg>`;
}

const SFX_LAVFI = {
  whoosh: 'sine=frequency=600:duration=0.3',
  pop: 'sine=frequency=1200:duration=0.1',
  ding: 'sine=frequency=880:duration=0.2',
  swipe: 'sine=frequency=550:duration=0.28',
  swoosh: 'sine=frequency=300:duration=0.4',
  null: 'anullsrc=r=48000:cl=stereo:d=0.05',
  none: 'anullsrc=r=48000:cl=stereo:d=0.05',
};

/**
 * Generate a short SFX clip to disk.
 * @param {string} type
 * @param {string} outputPath wav path
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function generateSFX(type, outputPath, job) {
  const key = String(type || 'null').toLowerCase();
  const src = SFX_LAVFI[key] || SFX_LAVFI.null;
  const vol =
    key === 'pop'
      ? 'volume=0.5'
      : key === 'ding'
        ? 'volume=0.35,afade=t=out:st=0.1:d=0.1'
        : key === 'whoosh'
          ? 'volume=0.4,afade=t=out:st=0.2:d=0.1'
          : 'volume=0.25';
  const args = [
    '-f',
    'lavfi',
    '-i',
    src,
    '-af',
    vol,
    '-ac',
    '2',
    '-ar',
    '48000',
    outputPath,
  ];
  await runFfmpeg(args, job);
}

/**
 * Render a single slide to MP4 (H.264 + silent AAC stereo).
 * @param {object} slide
 * @param {string} outputPath
 * @param {() => void} [_progressCb]
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function renderSlide(slide, outputPath, _progressCb, job, encode = DEFAULT_ENCODE) {
  const duration = Math.max(0.5, Number(slide.duration) || 5);
  const fadeOutSt = Math.max(0, duration - 0.3);
  const tmp = path.dirname(outputPath);
  await fs.mkdir(tmp, { recursive: true });
  const pngPath = path.join(tmp, `slide-${slide.id || 'x'}.png`);
  const svg = buildSlideSvg(slide);
  await sharp(Buffer.from(svg)).resize(1920, 1080).png().toFile(pngPath);

  const vf = `fade=t=in:st=0:d=0.3,fade=t=out:st=${fadeOutSt}:d=0.3,format=yuv420p`;

  const args = [
    '-loop',
    '1',
    '-i',
    pngPath,
    '-f',
    'lavfi',
    '-i',
    'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-vf',
    vf,
    '-map',
    '0:v:0',
    '-map',
    '1:a',
    '-r',
    String(encode.fps),
    '-t',
    String(duration),
    '-c:v',
    'libx264',
    '-preset',
    encode.preset,
    '-crf',
    encode.crf,
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    outputPath,
  ];
  await runFfmpeg(args, job);
}

/**
 * Build SFX event list from slide soundFX config.
 * @param {object} slide
 * @returns {{ type: string, atTime: number }[]}
 */
function sfxEventsFromSlide(slide) {
  const sfx = slide.soundFX || {};
  const events = [];
  const enter = String(sfx.onEnter || 'null').toLowerCase();
  const title = String(sfx.onTitle || 'null').toLowerCase();
  if (enter && enter !== 'null' && enter !== 'none') {
    events.push({ type: enter, atTime: 0.1 });
  }
  if (title && title !== 'null' && title !== 'none') {
    events.push({ type: title, atTime: 0.8 });
  }
  return events;
}

/**
 * Mix voiceover, SFX, and subtle ambient hum.
 * @param {string | null} voiceoverPath
 * @param {{ type: string, atTime: number }[]} sfxEvents
 * @param {string} outputPath
 * @param {number} duration
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function mixAudioForSlide(voiceoverPath, sfxEvents, outputPath, duration, job) {
  const tmp = path.dirname(outputPath);
  await fs.mkdir(tmp, { recursive: true });
  const humPath = path.join(tmp, `hum-${Date.now()}.wav`);
  await runFfmpeg(
    [
      '-f',
      'lavfi',
      '-i',
      `sine=frequency=80:duration=${duration}`,
      '-af',
      'volume=0.03',
      '-ac',
      '2',
      '-ar',
      '48000',
      humPath,
    ],
    job
  );

  const sfxPaths = [];
  let sidx = 0;
  for (const ev of sfxEvents) {
    const p = path.join(tmp, `sfx-${sidx}.wav`);
    await generateSFX(ev.type, p, job);
    sfxPaths.push({ path: p, ms: Math.round(ev.atTime * 1000) });
    sidx += 1;
  }

  const inputs = [];
  let hasVoice = false;
  if (voiceoverPath) {
    try {
      await fs.access(voiceoverPath);
      inputs.push('-i', voiceoverPath);
      hasVoice = true;
    } catch {
      hasVoice = false;
    }
  }
  if (!hasVoice) {
    inputs.push('-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${duration}`);
  }
  inputs.push('-i', humPath);
  for (const sp of sfxPaths) {
    inputs.push('-i', sp.path);
  }

  let i = 0;
  const voiceOrSilence = `[${i}:a]aformat=sample_fmts=fltp:channel_layouts=stereo:sample_rates=48000,apad=whole_dur=${duration},atrim=0:${duration}[base];`;
  i += 1;
  /** Hum WAV is already gained in generate step; only normalize format here. */
  const humLabel = `[${i}:a]aformat=sample_fmts=fltp:channel_layouts=stereo:sample_rates=48000[hum];`;
  i += 1;
  let graph = voiceOrSilence + humLabel;
  const sfxLabels = [];
  for (let k = 0; k < sfxPaths.length; k += 1) {
    const ms = sfxPaths[k].ms;
    graph += `[${i}:a]aformat=sample_fmts=fltp:channel_layouts=stereo:sample_rates=48000,adelay=${ms}|${ms},volume=0.5[sfx${k}];`;
    sfxLabels.push(`[sfx${k}]`);
    i += 1;
  }
  const nMix = 2 + sfxPaths.length;
  graph += `[base][hum]${sfxLabels.join('')}amix=inputs=${nMix}:duration=first:normalize=0[outa]`;

  const args = [
    ...inputs,
    '-filter_complex',
    graph,
    '-map',
    '[outa]',
    '-t',
    String(duration),
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    outputPath,
  ];
  await runFfmpeg(args, job);
}

/**
 * Mux video and audio into MP4.
 * @param {string} videoPath
 * @param {string} audioPath
 * @param {string} outputPath
 * @param {number} duration
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function addAudioToVideo(videoPath, audioPath, outputPath, duration, job) {
  const args = [
    '-i',
    videoPath,
    '-i',
    audioPath,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-t',
    String(duration),
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    /** Explicit duration avoids ambiguous interaction between -t and -shortest. */
    '-movflags',
    '+faststart',
    outputPath,
  ];
  await runFfmpeg(args, job);
}

/**
 * Overlay semi-transparent background video.
 * @param {string} basePath
 * @param {string} bgVideoPath
 * @param {string} outputPath
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function overlayBackground(basePath, bgVideoPath, outputPath, job, encode = DEFAULT_ENCODE) {
  const args = [
    '-i',
    basePath,
    '-i',
    bgVideoPath,
    '-filter_complex',
    '[1:v]scale=1920:1080,format=yuva420p,colorchannelmixer=aa=0.25[bg];[0:v][bg]overlay=0:0:format=auto',
    '-c:v',
    'libx264',
    '-preset',
    encode.preset,
    '-crf',
    encode.crf,
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'copy',
    '-movflags',
    '+faststart',
    outputPath,
  ];
  await runFfmpeg(args, job);
}

/**
 * Concatenate segment MP4s with re-encode for compatibility.
 * @param {string[]} segmentPaths
 * @param {string} outputPath
 * @param {object} [job]
 * @returns {Promise<void>}
 */
async function concatSegments(segmentPaths, outputPath, job, encode = DEFAULT_ENCODE) {
  const listPath = path.join(path.dirname(outputPath), `concat-${Date.now()}.txt`);
  const lines = segmentPaths
    .map((p) => `file '${path.resolve(p).replace(/'/g, "'\\''")}'`)
    .join('\n');
  await fs.writeFile(listPath, lines, 'utf8');
  const args = [
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-c:v',
    'libx264',
    '-preset',
    encode.preset,
    '-crf',
    encode.crf,
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(encode.fps),
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    outputPath,
  ];
  await runFfmpeg(args, job);
  await fs.unlink(listPath).catch(() => {});
}

/**
 * Resolve voice file path for a slide.
 * @param {object} slide
 * @returns {Promise<string|null>}
 */
async function resolveVoicePath(slide) {
  if (slide.voicePath && typeof slide.voicePath === 'string') {
    try {
      await fs.access(slide.voicePath);
      return slide.voicePath;
    } catch {
      /* fall through */
    }
  }
  const id = slide.id;
  if (!id) return null;
  const rel = fileManager.generatePath('audio', `slide-${String(id).replace(/[^a-zA-Z0-9-_]/g, '_')}.mp3`);
  try {
    await fs.access(rel);
    return rel;
  } catch {
    return null;
  }
}

/**
 * Full pipeline: render slides, mux audio, concat to output MP4.
 * @param {object} project
 * @param {string} jobId
 * @param {import('socket.io').Server} io
 * @param {object} jobRef Mutable job object for cancel + logs
 * @returns {Promise<{ outputPath: string, duration: number, fileSize: number }>}
 */
async function assembleVideo(project, jobId, io, jobRef) {
  const slides = project.slides || [];
  if (slides.length === 0) {
    throw new Error('Project has no slides');
  }
  const encode = normalizeEncodeOptions(project.exportOptions);
  const tempRoot = path.join(fileManager.getStorageRoot(), 'temp', jobId);
  await fs.mkdir(tempRoot, { recursive: true });
  const segments = [];
  let totalDur = 0;
  const n = slides.length;

  for (let i = 0; i < n; i += 1) {
    if (jobRef.cancelled) throw new Error('Render cancelled');
    const slide = slides[i];
    const dur = Math.max(0.5, Number(slide.duration) || 5);
    totalDur += dur;
    const pct = Math.round((i / n) * 85);
    if (jobRef) {
      jobRef.percent = pct;
      jobRef.step = `Rendering slide ${i + 1} of ${n}`;
    }
    io.emit('render_progress', {
      jobId,
      percent: pct,
      step: `Rendering slide ${i + 1} of ${n}`,
      slideId: slide.id,
    });

    const baseVideo = path.join(tempRoot, `seg-v-${i}.mp4`);
    const mixedAudio = path.join(tempRoot, `seg-a-${i}.m4a`);
    const muxed = path.join(tempRoot, `seg-m-${i}.mp4`);

    await renderSlide(slide, baseVideo, () => {}, jobRef, encode);

    const voice = await resolveVoicePath(slide);
    const sfxEv = sfxEventsFromSlide(slide);
    await mixAudioForSlide(voice, sfxEv, mixedAudio, dur, jobRef);

    let videoForMux = baseVideo;
    const bgVideoFsPath =
      slide.backgroundVideoPath ||
      pathFromStorageUrl(slide.backgroundVideoUrl || '');
    if (bgVideoFsPath) {
      try {
        await fs.access(bgVideoFsPath);
        const overlaid = path.join(tempRoot, `seg-ov-${i}.mp4`);
        await overlayBackground(baseVideo, bgVideoFsPath, overlaid, jobRef, encode);
        videoForMux = overlaid;
      } catch {
        /* skip missing bg */
      }
    }

    await addAudioToVideo(videoForMux, mixedAudio, muxed, dur, jobRef);
    segments.push(muxed);
  }

  const outName = `${project.id || jobId}.mp4`;
  const outputPath = fileManager.generatePath('output', outName);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  if (jobRef) {
    jobRef.percent = 90;
    jobRef.step = 'Concatenating segments';
  }
  io.emit('render_progress', { jobId, percent: 90, step: 'Concatenating segments', slideId: null });
  await concatSegments(segments, outputPath, jobRef, encode);

  const st = await fs.stat(outputPath);
  await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});

  if (jobRef) {
    jobRef.percent = 100;
    jobRef.step = 'Complete';
  }
  io.emit('render_progress', { jobId, percent: 100, step: 'Complete', slideId: null });

  return {
    outputPath,
    duration: totalDur,
    fileSize: st.size,
  };
}

module.exports = {
  generateSFX,
  renderSlide,
  mixAudioForSlide,
  addAudioToVideo,
  overlayBackground,
  concatSegments,
  assembleVideo,
};
