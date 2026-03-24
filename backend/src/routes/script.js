const express = require('express');
const scriptService = require('../services/scriptService');

const router = express.Router();

/**
 * POST /api/script/generate
 * Body: { topic, style?, duration? }
 */
router.post('/generate', async (req, res) => {
  try {
    const { topic, style, duration } = req.body || {};
    if (!topic || typeof topic !== 'string') {
      return res.status(400).json({ success: false, error: 'topic is required' });
    }
    const script = await scriptService.generateScript(topic, { style, duration });
    res.json({ success: true, data: script });
  } catch (err) {
    console.error('[ScriptRoute] generate', err);
    const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
    res.status(status).json({ success: false, error: err.message || 'Generation failed' });
  }
});

/**
 * POST /api/script/refine
 * Body: { script, instruction }
 */
router.post('/refine', async (req, res) => {
  try {
    const { script, instruction } = req.body || {};
    if (
      script === null ||
      typeof script !== 'object' ||
      Array.isArray(script) ||
      typeof instruction !== 'string' ||
      !instruction.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: 'script (object) and non-empty instruction (string) are required',
      });
    }
    const updated = await scriptService.refineScript(script, instruction);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('[ScriptRoute] refine', err);
    const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
    res.status(status).json({ success: false, error: err.message || 'Refine failed' });
  }
});

module.exports = router;
