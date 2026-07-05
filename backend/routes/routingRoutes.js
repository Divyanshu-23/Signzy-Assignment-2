import express from 'express';
import RoutingConfig from '../models/RoutingConfig.js';
import Log from '../models/Log.js';
import { routeRequest } from '../services/routingService.js';

const router = express.Router();

// POST route request (Unified entry point for clients)
router.post('/route', async (req, res) => {
  try {
    const { capability, payload, requirements } = req.body;
    
    if (!capability) {
      return res.status(400).json({ error: 'Capability is required (e.g. PAN_VERIFICATION)' });
    }
    
    const result = await routeRequest(capability, payload || {}, requirements || {});
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET all routing configs
router.get('/configs', async (req, res) => {
  try {
    const configs = await RoutingConfig.find({});
    res.json(configs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST save routing config strategy
router.post('/configs', async (req, res) => {
  try {
    const { capability, strategy, isActive, rules } = req.body;
    if (!capability || !strategy) {
      return res.status(400).json({ error: 'Capability and strategy are required.' });
    }

    const updatedConfig = await RoutingConfig.findOneAndUpdate(
      { capability },
      { strategy, isActive: isActive !== undefined ? isActive : true, rules: rules || {} },
      { upsert: true }
    );
    res.json(updatedConfig);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET historical logs
router.get('/logs', async (req, res) => {
  try {
    const { limit, capability } = req.query;
    const query = {};
    if (capability) query.capability = capability;

    const logs = await Log.find(query, { limit: limit ? Number(limit) : 50 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE/Clear logs
router.delete('/logs', async (req, res) => {
  try {
    await Log.deleteMany({});
    res.json({ message: 'Request log history cleared successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
