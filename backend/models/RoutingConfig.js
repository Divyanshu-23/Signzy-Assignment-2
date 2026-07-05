import mongoose from 'mongoose';
import { isFallbackDb, fallbackStore } from '../config/db.js';

const routingConfigSchema = new mongoose.Schema({
  capability: { type: String, required: true, unique: true },
  strategy: { 
    type: String, 
    required: true, 
    enum: ['priority', 'weighted', 'latency', 'cost', 'failover', 'health'],
    default: 'priority'
  },
  isActive: { type: Boolean, default: true },
  // Additional JSON rules or metadata
  rules: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

const MongooseRoutingConfig = mongoose.models.RoutingConfig || mongoose.model('RoutingConfig', routingConfigSchema);

export default class RoutingConfig {
  static async find(query = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('configs');
      return data.filter(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      });
    }
    return await MongooseRoutingConfig.find(query);
  }

  static async findOne(query = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('configs');
      return data.find(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      }) || null;
    }
    return await MongooseRoutingConfig.findOne(query);
  }

  static async create(data) {
    if (isFallbackDb) {
      return fallbackStore.save('configs', data);
    }
    return await MongooseRoutingConfig.create(data);
  }

  static async findOneAndUpdate(query, update, options = {}) {
    if (isFallbackDb) {
      let data = fallbackStore.get('configs');
      let item = data.find(x => {
        for (let key in query) {
          if (x[key] !== query[key]) return false;
        }
        return true;
      });
      if (!item) {
        if (options.upsert) {
          const newItem = { ...query, ...update };
          return fallbackStore.save('configs', newItem);
        }
        return null;
      }
      const updated = { ...item, ...update };
      fallbackStore.save('configs', updated);
      return updated;
    }
    return await MongooseRoutingConfig.findOneAndUpdate(query, update, { new: true, ...options });
  }

  static async deleteOne(query) {
    if (isFallbackDb) {
      let data = fallbackStore.get('configs');
      const idx = data.findIndex(item => {
        for (let key in query) {
          if (item[key] !== query[key]) return false;
        }
        return true;
      });
      if (idx >= 0) {
        data.splice(idx, 1);
        fallbackStore.saveCollection('configs');
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    }
    return await MongooseRoutingConfig.deleteOne(query);
  }
}
