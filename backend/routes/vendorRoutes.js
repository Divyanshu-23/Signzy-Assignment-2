import express from 'express';
import Vendor from '../models/Vendor.js';
import { getRecentVendorMetrics } from '../services/routingService.js';

const router = express.Router();

// Seed data to make sandbox immediately usable with premium mock profiles
const DEFAULT_VENDORS = [
  // PAN verification
  {
    name: 'VendorA',
    capability: 'PAN_VERIFICATION',
    costPerRequest: 1.5,
    timeoutMs: 2000,
    rateLimitPerMinute: 100,
    priority: 1,
    weight: 70,
    supportedFeatures: ['OCR', 'PAN_VALIDATION', 'NAME_MATCH'],
    isActive: true,
    isDown: false,
    simulatedLatency: 0,
    simulatedErrorRate: 0
  },
  {
    name: 'VendorB',
    capability: 'PAN_VERIFICATION',
    costPerRequest: 1.2,
    timeoutMs: 3000,
    rateLimitPerMinute: 50,
    priority: 2,
    weight: 30,
    supportedFeatures: ['PAN_VALIDATION'],
    isActive: true,
    isDown: false,
    simulatedLatency: 0,
    simulatedErrorRate: 0
  },
  {
    name: 'VendorC',
    capability: 'PAN_VERIFICATION',
    costPerRequest: 2.0,
    timeoutMs: 1000,
    rateLimitPerMinute: 150,
    priority: 3,
    weight: 0,
    supportedFeatures: ['OCR', 'PAN_VALIDATION', 'NAME_MATCH', 'LIVE_PHOTO_CHECK'],
    isActive: true,
    isDown: false,
    simulatedLatency: 0,
    simulatedErrorRate: 0
  },
  // SMS OTP verification
  {
    name: 'TwilioMock',
    capability: 'SMS_OTP',
    costPerRequest: 0.05,
    timeoutMs: 1500,
    rateLimitPerMinute: 500,
    priority: 1,
    weight: 80,
    supportedFeatures: ['INTERNATIONAL', 'HIGH_DELIVERY'],
    isActive: true,
    isDown: false,
    simulatedLatency: 0,
    simulatedErrorRate: 0
  },
  {
    name: 'PlivoMock',
    capability: 'SMS_OTP',
    costPerRequest: 0.03,
    timeoutMs: 2500,
    rateLimitPerMinute: 200,
    priority: 2,
    weight: 20,
    supportedFeatures: ['HIGH_DELIVERY'],
    isActive: true,
    isDown: false,
    simulatedLatency: 0,
    simulatedErrorRate: 0
  }
];

// GET all vendors
router.get('/', async (req, res) => {
  try {
    const vendors = await Vendor.find({});
    res.json(vendors);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST register/update vendor
router.post('/', async (req, res) => {
  try {
    const { name, capability, costPerRequest, timeoutMs, rateLimitPerMinute, priority, weight, supportedFeatures, isActive } = req.body;
    
    // Check if it already exists to update or insert
    const existing = await Vendor.findOne({ name, capability });
    if (existing) {
      const updated = await Vendor.findByIdAndUpdate(existing._id, {
        costPerRequest,
        timeoutMs,
        rateLimitPerMinute,
        priority,
        weight,
        supportedFeatures,
        isActive
      });
      return res.status(200).json(updated);
    }

    const newVendor = await Vendor.create({
      name,
      capability,
      costPerRequest,
      timeoutMs,
      rateLimitPerMinute,
      priority,
      weight,
      supportedFeatures: supportedFeatures || [],
      isActive: isActive !== undefined ? isActive : true
    });
    res.status(201).json(newVendor);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// PUT update vendor sandbox config (down, simulated error, simulated latency)
router.put('/:id/sandbox', async (req, res) => {
  try {
    const { isDown, simulatedLatency, simulatedErrorRate, isActive } = req.body;
    const update = {};
    if (isDown !== undefined) update.isDown = isDown;
    if (simulatedLatency !== undefined) update.simulatedLatency = Number(simulatedLatency);
    if (simulatedErrorRate !== undefined) update.simulatedErrorRate = Number(simulatedErrorRate);
    if (isActive !== undefined) update.isActive = isActive;

    const updated = await Vendor.findByIdAndUpdate(req.params.id, update);
    if (!updated) return res.status(404).json({ error: 'Vendor not found' });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// GET list of distinct capabilities
router.get('/capabilities', async (req, res) => {
  try {
    const vendors = await Vendor.find({});
    const caps = [...new Set(vendors.map(v => v.capability))];
    res.json(caps.length > 0 ? caps : ['PAN_VERIFICATION', 'SMS_OTP', 'OCR_VERIFICATION', 'DOCUMENT_VALIDATION']);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET metrics for all vendors
router.get('/metrics', async (req, res) => {
  try {
    const vendors = await Vendor.find({});
    const capabilities = [...new Set(vendors.map(v => v.capability))];
    
    let allMetrics = {};
    for (const cap of capabilities) {
      const capMetrics = await getRecentVendorMetrics(cap);
      allMetrics = { ...allMetrics, ...capMetrics };
    }

    // Mix in default structures for registered vendors with no traffic yet
    const structuredMetrics = vendors.map(v => {
      const m = allMetrics[v.name] || { successRate: 100, avgLatency: 0, totalRequests: 0, errorRate: 0 };
      return {
        _id: v._id,
        name: v.name,
        capability: v.capability,
        costPerRequest: v.costPerRequest,
        rateLimitPerMinute: v.rateLimitPerMinute,
        priority: v.priority,
        weight: v.weight,
        supportedFeatures: v.supportedFeatures,
        isActive: v.isActive,
        isDown: v.isDown,
        simulatedLatency: v.simulatedLatency,
        simulatedErrorRate: v.simulatedErrorRate,
        metrics: m
      };
    });

    res.json(structuredMetrics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST seed/reset templates
router.post('/reset', async (req, res) => {
  try {
    await Vendor.deleteMany({});
    const seeded = [];
    for (const v of DEFAULT_VENDORS) {
      const item = await Vendor.create(v);
      seeded.push(item);
    }
    res.status(201).json({ message: 'Default templates seeded successfully', count: seeded.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE vendor
router.delete('/:id', async (req, res) => {
  try {
    const result = await Vendor.deleteOne({ _id: req.params.id });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
