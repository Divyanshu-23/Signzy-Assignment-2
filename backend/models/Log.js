import mongoose from 'mongoose';
import { isFallbackDb, fallbackStore } from '../config/db.js';

const logSchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now },
  capability: { type: String, required: true },
  requestPayload: { type: mongoose.Schema.Types.Mixed },
  vendorUsed: { type: String },
  status: { type: String, enum: ['SUCCESS', 'FAILED'], required: true },
  latencyMs: { type: Number, required: true },
  cost: { type: Number, required: true },
  routingReason: { type: String },
  response: { type: mongoose.Schema.Types.Mixed },
  error: { type: String }
}, { timestamps: true });

const MongooseLog = mongoose.models.Log || mongoose.model('Log', logSchema);

export default class Log {
  static async find(query = {}, options = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('logs');
      // Simple sort decending by default
      let result = data.filter(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      });
      result.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      if (options.limit) {
        result = result.slice(0, options.limit);
      }
      return result;
    }
    const q = MongooseLog.find(query);
    if (options.limit) {
      q.limit(options.limit);
    }
    return await q.sort({ timestamp: -1 });
  }

  static async create(data) {
    if (isFallbackDb) {
      if (!data.timestamp) data.timestamp = new Date().toISOString();
      return fallbackStore.save('logs', data);
    }
    return await MongooseLog.create(data);
  }

  static async deleteMany(query = {}) {
    if (isFallbackDb) {
      if (Object.keys(query).length === 0) {
        fallbackStore.collections.logs = [];
        fallbackStore.saveCollection('logs');
        return { deletedCount: 0 };
      }
      let count = 0;
      const filtered = fallbackStore.collections.logs.filter(item => {
        let match = true;
        for (let key in query) {
          if (item[key] !== query[key]) match = false;
        }
        if (match) count++;
        return !match;
      });
      fallbackStore.collections.logs = filtered;
      fallbackStore.saveCollection('logs');
      return { deletedCount: count };
    }
    return await MongooseLog.deleteMany(query);
  }
}
