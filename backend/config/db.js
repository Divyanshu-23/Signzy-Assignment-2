import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
import path from 'path';

let mongoMemoryServer = null;
export let isFallbackDb = false;

// Simulated JS-based database for ultimate resilience if MongoDB fails to install or start
class FallbackDatabase {
  constructor() {
    this.dbPath = path.resolve('backend/data');
    if (!fs.existsSync(this.dbPath)) {
      fs.mkdirSync(this.dbPath, { recursive: true });
    }
    this.collections = {
      vendors: this.loadCollection('vendors'),
      configs: this.loadCollection('configs'),
      logs: this.loadCollection('logs')
    };
  }

  loadCollection(name) {
    const file = path.join(this.dbPath, `${name}.json`);
    if (fs.existsSync(file)) {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (e) {
        console.error(`Error loading fallback collection ${name}, resetting.`, e);
        return [];
      }
    }
    return [];
  }

  saveCollection(name) {
    const file = path.join(this.dbPath, `${name}.json`);
    fs.writeFileSync(file, JSON.stringify(this.collections[name], null, 2), 'utf8');
  }

  get(collectionName) {
    return this.collections[collectionName] || [];
  }

  save(collectionName, item) {
    if (!this.collections[collectionName]) {
      this.collections[collectionName] = [];
    }
    const idx = this.collections[collectionName].findIndex(x => x._id === item._id || (item.name && x.name === item.name) || (item.capability && x.capability === item.capability && collectionName === 'configs'));
    if (idx >= 0) {
      this.collections[collectionName][idx] = { ...this.collections[collectionName][idx], ...item, updatedAt: new Date().toISOString() };
    } else {
      if (!item._id) item._id = 'fallback_' + Math.random().toString(36).substr(2, 9);
      item.createdAt = new Date().toISOString();
      item.updatedAt = new Date().toISOString();
      this.collections[collectionName].push(item);
    }
    this.saveCollection(collectionName);
    return item;
  }
}

export const fallbackStore = new FallbackDatabase();

export const connectDB = async () => {
  try {
    let mongoUri = process.env.MONGO_URI;

    if (!mongoUri) {
      console.log('No MONGO_URI specified in .env. Attempting to start mongodb-memory-server...');
      try {
        mongoMemoryServer = await MongoMemoryServer.create({
          binary: {
            version: '6.0.5',
            skipMD5: true,
          }
        });
        mongoUri = mongoMemoryServer.getUri();
        console.log(`In-memory MongoDB server created successfully at: ${mongoUri}`);
      } catch (err) {
        console.warn('⚠️ Mongodb-memory-server binary download failed (offline or network restriction).');
        console.warn('⚠️ Activating local JSON-file Database Fallback...');
        isFallbackDb = true;
        return null;
      }
    }

    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB Connected successfully: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    console.warn('⚠️ Activating local JSON-file Database Fallback...');
    isFallbackDb = true;
    return null;
  }
};

export const closeDB = async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    if (mongoMemoryServer) {
      await mongoMemoryServer.stop();
    }
    console.log('MongoDB connection closed.');
  } catch (error) {
    console.error(`Error during DB teardown: ${error.message}`);
  }
};
