import express from 'express';
import { generateConfigFromEnglish, analyzePerformanceAndRecommend, chatWithAgent } from '../services/aiService.js';

const router = express.Router();

// Chat with routing assistant
router.post('/chat', async (req, res) => {
  try {
    const { prompt, capability } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required.' });

    const response = await chatWithAgent(prompt, capability);
    res.json(response);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Translate English to JSON config
router.post('/generate-config', async (req, res) => {
  try {
    const { prompt, capability } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt instruction is required.' });

    const response = await generateConfigFromEnglish(prompt, capability);
    res.json(response);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analyze current metrics and logs for anomaly & strategy advice
router.post('/analyze', async (req, res) => {
  try {
    const { capability } = req.body;
    const response = await analyzePerformanceAndRecommend(capability);
    res.json(response);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
