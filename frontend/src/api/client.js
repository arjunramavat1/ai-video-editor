import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL,
  timeout: 300000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * @param {import('axios').AxiosResponse} res
 */
function unwrap(res) {
  const body = res.data;
  if (body?.success === false) {
    throw new Error(body.error || 'Request failed');
  }
  return body?.data;
}

/**
 * @param {unknown} err
 */
function msg(err) {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error || err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

export async function generateScript(topic, style, duration) {
  try {
    const res = await api.post('/api/script/generate', { topic, style, duration });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function refineScript(script, instruction) {
  try {
    const res = await api.post('/api/script/refine', { script, instruction });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/**
 * Pexels search only (no download). Use with downloadPexelsVideo when user picks a clip.
 * @param {string[]} keywords
 * @param {number} [count]
 * @param {number} [page]
 * @param {string} [orientation] landscape | portrait | square | any
 */
export async function searchVideos(keywords, count, page, orientation) {
  try {
    const res = await api.post('/api/media/search-videos', {
      keywords,
      count,
      ...(page != null && page > 0 ? { page } : {}),
      ...(orientation && orientation !== 'any' ? { orientation } : {}),
    });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/**
 * Download one Pexels file to server storage.
 * @param {string} url
 * @param {string|number} pexelsId
 */
export async function downloadPexelsVideo(url, pexelsId) {
  try {
    const res = await api.post('/api/media/download-video', { url, pexelsId });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/**
 * @param {string[]} keywords
 * @param {number} [count]
 * @param {number} [page]
 * @param {string} [orientation]
 */
export async function fetchVideos(keywords, count, page, orientation) {
  try {
    const res = await api.post('/api/media/fetch-videos', {
      keywords,
      count,
      ...(page != null && page > 0 ? { page } : {}),
      ...(orientation && orientation !== 'any' ? { orientation } : {}),
    });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function generateVoice(text, slideId, options) {
  try {
    const res = await api.post('/api/media/generate-voice', { text, slideId, voiceOptions: options });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/**
 * @param {object[]} slides
 * @param {object} [voiceOptions]
 * @param {string} [projectId] when set, server merges audio paths into project JSON
 */
export async function generateAllVoices(slides, voiceOptions, projectId) {
  try {
    const res = await api.post('/api/media/generate-all-voices', {
      slides,
      voiceOptions,
      ...(projectId ? { projectId } : {}),
    });
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/**
 * @param {string} [projectId]
 * @param {object} [project]
 * @param {{ fps?: number, quality?: string } | null} [exportOptions] forwarded for future / optional backend use
 */
export async function assembleVideo(projectId, project, exportOptions) {
  try {
    const body = project
      ? {
          project,
          ...(exportOptions && typeof exportOptions === 'object' ? { exportOptions } : {}),
        }
      : { projectId };
    const res = await api.post('/api/video/assemble', body);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function getRenderProgress(jobId) {
  try {
    const res = await api.get(`/api/video/progress/${jobId}`);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function cancelRender(jobId) {
  try {
    const res = await api.post(`/api/video/cancel/${jobId}`);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

/** @returns {string} */
export function downloadVideoUrl(projectId) {
  return `${baseURL}/api/video/download/${encodeURIComponent(projectId)}`;
}

export async function saveProject(project) {
  try {
    const res = await api.post('/api/project/save', project);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function loadProject(id) {
  try {
    const res = await api.get(`/api/project/${encodeURIComponent(id)}`);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function listProjects() {
  try {
    const res = await api.get('/api/project/list');
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function deleteProject(id) {
  try {
    const res = await api.delete(`/api/project/${encodeURIComponent(id)}`);
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function getStorageVideos() {
  try {
    const res = await api.get('/api/storage/videos');
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function getStorageAudio() {
  try {
    const res = await api.get('/api/storage/audio');
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export async function getVoices() {
  try {
    const res = await api.get('/api/media/voices');
    return unwrap(res);
  } catch (e) {
    throw new Error(msg(e));
  }
}

export { baseURL };
