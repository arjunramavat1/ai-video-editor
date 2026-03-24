const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fileManager = require('../utils/fileManager');
const ffmpegService = require('../services/ffmpegService');

/** @type {Map<string, object>} */
const jobs = new Map();

/**
 * @param {import('socket.io').Server} io
 * @returns {import('express').Router}
 */
function createVideoRouter(io) {
  const router = express.Router();

  /**
   * POST /api/video/assemble — start background render.
   */
  router.post('/assemble', async (req, res) => {
    try {
      const { projectId, project: bodyProject, exportOptions } = req.body || {};
      let project = bodyProject;
      if (!project && projectId) {
        project = await fileManager.loadProject(projectId);
      }
      if (!project || !project.id) {
        return res.status(400).json({ success: false, error: 'project or projectId required' });
      }
      const projectForRender =
        exportOptions && typeof exportOptions === 'object'
          ? { ...project, exportOptions }
          : project;

      const jobId = uuidv4();
      const job = {
        jobId,
        status: 'started',
        percent: 0,
        step: 'Queued',
        error: null,
        outputPath: null,
        duration: null,
        fileSize: null,
        cancelled: false,
        ffmpegChild: null,
        logs: [],
      };
      jobs.set(jobId, job);

      res.json({ success: true, data: { jobId, status: 'started' } });

      (async () => {
        try {
          job.status = 'rendering';
          const result = await ffmpegService.assembleVideo(projectForRender, jobId, io, job);
          job.status = 'done';
          job.percent = 100;
          job.step = 'Complete';
          job.outputPath = result.outputPath;
          job.duration = result.duration;
          job.fileSize = result.fileSize;
        } catch (e) {
          job.status = job.cancelled ? 'cancelled' : 'error';
          job.error = e.message || String(e);
          job.step = 'Failed';
          console.error('[VideoRoute] assemble', e);
        }
      })();
    } catch (err) {
      console.error('[VideoRoute] assemble setup', err);
      res.status(500).json({ success: false, error: err.message || 'Assemble failed' });
    }
  });

  /**
   * GET /api/video/progress/:jobId
   */
  router.get('/progress/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }
    res.json({
      success: true,
      data: {
        jobId: job.jobId,
        status: job.status,
        percent: job.percent,
        step: job.step,
        error: job.error,
        duration: job.duration,
        fileSize: job.fileSize,
        outputPath: job.outputPath,
        logs: job.logs || [],
      },
    });
  });

  /**
   * GET /api/video/download/:projectId
   */
  router.get('/download/:projectId', async (req, res) => {
    try {
      const safeId = String(req.params.projectId).replace(/[^a-zA-Z0-9-_]/g, '');
      const filePath = fileManager.generatePath('output', `${safeId}.mp4`);
      await fs.access(filePath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', `attachment; filename="${safeId}.mp4"`);
      const st = await fs.stat(filePath);
      res.setHeader('Content-Length', st.size);
      const stream = require('fs').createReadStream(filePath);
      stream.on('error', (e) => {
        console.error('[VideoRoute] download stream', e);
        if (!res.headersSent) {
          res.status(500).json({ success: false, error: 'Failed to read output file' });
        } else {
          res.destroy(e);
        }
      });
      stream.pipe(res);
    } catch {
      res.status(404).json({ success: false, error: 'Output not found' });
    }
  });

  /**
   * POST /api/video/cancel/:jobId
   */
  router.post('/cancel/:jobId', async (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }
    job.cancelled = true;
    if (job.ffmpegChild && typeof job.ffmpegChild.kill === 'function') {
      try {
        job.ffmpegChild.kill('SIGKILL');
      } catch (e) {
        console.warn('[VideoRoute] kill ffmpeg', e);
      }
    }
    job.status = 'cancelled';
    res.json({ success: true, data: { jobId: job.jobId } });
  });

  return router;
}

module.exports = createVideoRouter;
