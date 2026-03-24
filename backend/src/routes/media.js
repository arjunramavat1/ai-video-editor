const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const pexelsService = require('../services/pexelsService');
const elevenLabsService = require('../services/elevenLabsService');
const fileManager = require('../utils/fileManager');

/**
 * Create media + storage API routers (needs Socket.io for download progress).
 * @param {import('socket.io').Server | null} io
 * @returns {{ mediaRouter: import('express').Router, storageRouter: import('express').Router }}
 */
function createMediaRoutes(io) {
  const mediaRouter = express.Router();
  const storageRouter = express.Router();

  /**
   * POST /api/media/search-videos — Pexels metadata only (no download).
   */
  mediaRouter.post('/search-videos', async (req, res) => {
    try {
      const { keywords, count, page, orientation } = req.body || {};
      const kw = Array.isArray(keywords) ? keywords : keywords ? [keywords] : [];
      if (kw.length === 0) {
        return res.status(400).json({ success: false, error: 'keywords required' });
      }
      const n = Math.min(Number(count) || 12, 15);
      const pg = Math.max(1, Math.min(Number(page) || 1, 500));
      const results = await pexelsService.searchVideos(kw, n, { page: pg, orientation });
      res.json({ success: true, data: results });
    } catch (err) {
      console.error('[MediaRoute] search-videos', err);
      res.status(500).json({ success: false, error: err.message || 'Search failed' });
    }
  });

  /**
   * POST /api/media/download-video — download one Pexels file to storage/videos.
   */
  mediaRouter.post('/download-video', async (req, res) => {
    try {
      const { url, pexelsId } = req.body || {};
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ success: false, error: 'url required' });
      }
      const id = pexelsId != null ? String(pexelsId) : `vid-${Date.now()}`;
      const name = `pexels-${id.replace(/[^a-zA-Z0-9-_]/g, '')}.mp4`;
      const localPath = await pexelsService.downloadVideo(url, name, io);
      res.json({
        success: true,
        data: {
          localPath,
          pexelsId: id,
          url: `/storage/videos/${encodeURIComponent(path.basename(localPath))}`,
          downloaded: true,
        },
      });
    } catch (err) {
      console.error('[MediaRoute] download-video', err);
      res.status(500).json({ success: false, error: err.message || 'Download failed' });
    }
  });

  /**
   * POST /api/media/fetch-videos
   */
  mediaRouter.post('/fetch-videos', async (req, res) => {
    try {
      const { keywords, count } = req.body || {};
      const kw = Array.isArray(keywords) ? keywords : keywords ? [keywords] : [];
      if (kw.length === 0) {
        return res.status(400).json({ success: false, error: 'keywords required' });
      }
      const n = Math.min(Number(count) || 5, 15);
      const page = Math.max(1, Math.min(Number(req.body.page) || 1, 500));
      const orientation = req.body.orientation;
      let results = await pexelsService.searchVideos(kw, n, { page, orientation });
      if (results.length === 0) {
        return res.json({ success: true, data: [] });
      }
      const out = [];
      for (const v of results) {
        const name = `pexels-${v.pexelsId}.mp4`;
        try {
          const localPath = await pexelsService.downloadVideo(v.url, name, io);
          out.push({
            ...v,
            localPath,
            downloaded: true,
            url: `/storage/videos/${encodeURIComponent(path.basename(localPath))}`,
          });
        } catch (e) {
          console.error('[MediaRoute] download', e);
          out.push({ ...v, error: e.message });
        }
      }
      res.json({ success: true, data: out });
    } catch (err) {
      console.error('[MediaRoute] fetch-videos', err);
      res.status(500).json({ success: false, error: err.message || 'Fetch failed' });
    }
  });

  /**
   * POST /api/media/generate-voice
   */
  mediaRouter.post('/generate-voice', async (req, res) => {
    try {
      const { text, slideId, voiceOptions } = req.body || {};
      if (!slideId) {
        return res.status(400).json({ success: false, error: 'slideId required' });
      }
      const result = await elevenLabsService.generateVoice(text || '', slideId, voiceOptions || {});
      res.json({ success: true, data: result });
    } catch (err) {
      const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
      console.error('[MediaRoute] generate-voice', err.message || err);
      res.status(status).json({ success: false, error: err.message || 'Voice generation failed' });
    }
  });

  /**
   * POST /api/media/generate-all-voices
   */
  mediaRouter.post('/generate-all-voices', async (req, res) => {
    try {
      const { slides, voiceOptions, projectId } = req.body || {};
      if (!Array.isArray(slides)) {
        return res.status(400).json({ success: false, error: 'slides array required' });
      }
      const results = [];
      for (const slide of slides) {
        const id = slide.id || slide.slideId;
        const text = slide.narration || '';
        if (!id) continue;
        try {
          const r = await elevenLabsService.generateVoice(text, id, voiceOptions || {});
          results.push({ slideId: id, ...r });
        } catch (e) {
          results.push({ slideId: id, error: e.message });
        }
      }
      if (projectId && typeof projectId === 'string') {
        const safeId = String(projectId).replace(/[^a-zA-Z0-9-_]/g, '');
        const proj = await fileManager.loadProject(safeId);
        if (proj && Array.isArray(proj.slides)) {
          for (const r of results) {
            if (!r.slideId || r.error) continue;
            const idx = proj.slides.findIndex((s) => s.id === r.slideId);
            if (idx >= 0) {
              proj.slides[idx] = {
                ...proj.slides[idx],
                audioUrl: r.audioUrl,
                voicePath: r.audioPath,
                voiceDuration: r.duration,
              };
            }
          }
          await fileManager.saveProject(safeId, proj);
        }
      }
      res.json({ success: true, data: results });
    } catch (err) {
      console.error('[MediaRoute] generate-all-voices', err);
      res.status(500).json({ success: false, error: err.message || 'Batch voice failed' });
    }
  });

  /**
   * GET /api/media/voices
   */
  mediaRouter.get('/voices', async (req, res) => {
    try {
      const voices = await elevenLabsService.getVoiceList();
      res.json({ success: true, data: voices });
    } catch (err) {
      const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
      console.error('[MediaRoute] voices', err.message || err);
      res.status(status).json({ success: false, error: err.message || 'Voices list failed' });
    }
  });

  /**
   * GET /api/storage/videos
   */
  storageRouter.get('/videos', async (req, res) => {
    try {
      const list = await pexelsService.getDownloadedVideos();
      res.json({ success: true, data: list });
    } catch (err) {
      console.error('[MediaRoute] storage videos', err);
      res.status(500).json({ success: false, error: err.message || 'List failed' });
    }
  });

  /**
   * GET /api/storage/audio
   */
  storageRouter.get('/audio', async (req, res) => {
    try {
      const dir = path.join(fileManager.getStorageRoot(), 'audio');
      let names = [];
      try {
        names = await fs.readdir(dir);
      } catch {
        return res.json({ success: true, data: [] });
      }
      const list = [];
      for (const name of names) {
        if (!/\.mp3$/i.test(name)) continue;
        const full = path.join(dir, name);
        try {
          const st = await fs.stat(full);
          list.push({
            filename: name,
            path: full,
            url: `/storage/audio/${encodeURIComponent(name)}`,
            size: st.size,
            mtime: st.mtime.toISOString(),
          });
        } catch {
          /* skip */
        }
      }
      list.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
      res.json({ success: true, data: list });
    } catch (err) {
      console.error('[MediaRoute] storage audio', err);
      res.status(500).json({ success: false, error: err.message || 'List failed' });
    }
  });

  return { mediaRouter, storageRouter };
}

module.exports = createMediaRoutes;
