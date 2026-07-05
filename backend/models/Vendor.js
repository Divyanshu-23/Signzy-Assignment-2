import mongoose from 'mongoose';
import { isFallbackDb, fallbackStore } from '../config/db.js';

const vendorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  capability: { type: String, required: true },
  costPerRequest: { type: Number, required: true, default: 1.0 },
  timeoutMs: { type: Number, required: true, default: 2000 },
  rateLimitPerMinute: { type: Number, required: true, default: 100 },
  priority: { type: Number, required: true, default: 1 },
  weight: { type: Number, required: true, default: 50 },
  supportedFeatures: { type: [String], default: [] },
  isActive: { type: Boolean, default: true },
  
  // Real-time sandbox metrics simulations
  isDown: { type: Boolean, default: false },
  simulatedLatency: { type: Number, default: 0 }, // If > 0, overrides normal latency simulation
  simulatedErrorRate: { type: Number, default: 0 } // If > 0, overrides normal error rate
}, { timestamps: true });

// Avoid schema collision
vendorSchema.index({ name: 1, capability: 1 }, { unique: true });

const MongooseVendor = mongoose.models.Vendor || mongoose.model('Vendor', vendorSchema);

// Resilient wrapper class
export default class Vendor {
  static async find(query = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      return data.filter(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      });
    }
    return await MongooseVendor.find(query);
  }

  static async findOne(query = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      return data.find(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      }) || null;
    }
    return await MongooseVendor.findOne(query);
  }

  static async create(data) {
    if (isFallbackDb) {
      return fallbackStore.save('vendors', data);
    }
    return await MongooseVendor.create(data);
  }

  static async findByIdAndUpdate(id, update, options = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      const item = data.find(x => x._id === id);
      if (!item) return null;
      const updated = { ...item, ...update };
      fallbackStore.save('vendors', updated);
      return updated;
    }
    return await MongooseVendor.findByIdAndUpdate(id, update, { new: true, ...options });
  }

  static async findById(id) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      return data.find(x => x._id === id) || null;
    }
    return await MongooseVendor.findById(id);
  }

  static async deleteOne(query) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      const idx = data.findIndex(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      });
      if (idx >= 0) {
        data.splice(idx, 1);
        fallbackStore.saveCollection('vendors');
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    }
    return await MongooseVendor.deleteOne(query);
  }

  static async deleteMany(query) {
    if (isFallbackDb) {
      let data = fallbackStore.get('vendors');
      let count = 0;
      const filtered = data.filter(item => {
        let match = true;
        for (let key in query) {
          if (item[key] !== query[key]) match = false;
        }
        if (match) count++;
        return !match;
      });
      fallbackStore.collections.vendors = filtered;
      fallbackStore.saveCollection('vendors');
      return { deletedCount: count };
    }
    return await MongooseVendor.deleteMany(query);
  }
}
