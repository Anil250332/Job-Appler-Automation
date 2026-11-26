import mongoose from 'mongoose';
import { config } from '../config/index.js';

export class MongoDbConnection {
  private static isConnected = false;

  static async connect(): Promise<void> {
    if (this.isConnected) return;

    if (!config.mongoUri) {
      console.warn('[MONGODB] MONGODB_URI is not set in .env. Falling back to local/in-memory storage.');
      return;
    }

    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 5000
      });
      this.isConnected = true;
      console.log('[MONGODB] Successfully connected to MongoDB Atlas');
    } catch (error) {
      console.error('[MONGODB] Connection error:', error);
      console.warn('[MONGODB] Falling back to local storage.');
    }
  }

  static get connected(): boolean {
    return this.isConnected && mongoose.connection.readyState === 1;
  }
}
