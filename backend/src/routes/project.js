const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fileManager = require('../utils/fileManager');

const router = express.Router();

/**
 * POST /api/project/save — persist full project JSON.
 */
router.post('/save', async (req, res) => {
  try {
    const body = req.body || {};
    const id = body.id || uuidv4();
    await fileManager.saveProject(id, { ...body, id, createdAt: body.createdAt || new Date().toISOString() });
    const saved = await fileManager.loadProject(id);
    res.json({ success: true, data: saved });
  } catch (err) {
    console.error('[ProjectRoute] save', err);
    res.status(500).json({ success: false, error: err.message || 'Save failed' });
  }
});

/**
 * GET /api/project/list — summary list for UI.
 */
router.get('/list', async (req, res) => {
  try {
    const all = await fileManager.listProjects();
    const list = all.map((p) => ({
      id: p.id,
      title: p.title || 'Untitled',
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      slideCount: Array.isArray(p.slides) ? p.slides.length : 0,
    }));
    res.json({ success: true, data: list });
  } catch (err) {
    console.error('[ProjectRoute] list', err);
    res.status(500).json({ success: false, error: err.message || 'List failed' });
  }
});

/**
 * GET /api/project/:id — load one project.
 */
router.get('/:id', async (req, res) => {
  try {
    const project = await fileManager.loadProject(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    res.json({ success: true, data: project });
  } catch (err) {
    console.error('[ProjectRoute] get', err);
    res.status(500).json({ success: false, error: err.message || 'Load failed' });
  }
});

/**
 * DELETE /api/project/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const removed = await fileManager.deleteProject(req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    res.json({ success: true, data: { id: req.params.id } });
  } catch (err) {
    console.error('[ProjectRoute] delete', err);
    res.status(500).json({ success: false, error: err.message || 'Delete failed' });
  }
});

module.exports = router;
