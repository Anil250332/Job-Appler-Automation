import { MongoDbConnection } from '../db/mongo.connection.js';
import { MemoryModel } from '../db/models/memory.model.js';
import { MemoryDb } from '../db/memory.db.js';
import { MemoryItem } from '../types/index.js';

export class MemoryRepository {
  async getAllMemories(userId: string = 'default_user'): Promise<MemoryItem[]> {
    if (MongoDbConnection.connected) {
      try {
        const docs = await MemoryModel.find({ userId }).sort({ createdAt: -1 }).lean();
        return docs.map((doc) => ({
          id: doc.id,
          key: doc.key,
          value: doc.value,
          source: doc.source,
          confidence: doc.confidence,
          createdAt: doc.createdAt
        }));
      } catch (err) {
        console.warn('[MEMORY REPO] MongoDB fetch failed, falling back to local JSON:', err);
      }
    }
    return await MemoryDb.getAll();
  }

  async addMemory(item: Omit<MemoryItem, 'id' | 'createdAt'>, userId: string = 'default_user'): Promise<MemoryItem> {
    const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = Date.now();
    const newMemory: MemoryItem = {
      ...item,
      id,
      createdAt
    };

    if (MongoDbConnection.connected) {
      try {
        await MemoryModel.create({
          id: newMemory.id,
          userId,
          key: newMemory.key,
          value: newMemory.value,
          source: newMemory.source,
          confidence: newMemory.confidence,
          createdAt: newMemory.createdAt
        });
        return newMemory;
      } catch (err) {
        console.warn('[MEMORY REPO] MongoDB create failed, falling back to local JSON:', err);
      }
    }

    const list = await MemoryDb.getAll();
    list.push(newMemory);
    await MemoryDb.saveAll(list);
    return newMemory;
  }

  async deleteMemory(id: string, userId: string = 'default_user'): Promise<boolean> {
    if (MongoDbConnection.connected) {
      try {
        const res = await MemoryModel.deleteOne({ id, userId });
        return res.deletedCount > 0;
      } catch (err) {
        console.warn('[MEMORY REPO] MongoDB delete failed, falling back to local JSON:', err);
      }
    }

    const list = await MemoryDb.getAll();
    const filtered = list.filter((m) => m.id !== id);
    if (filtered.length === list.length) return false;
    await MemoryDb.saveAll(filtered);
    return true;
  }
}

export const memoryRepository = new MemoryRepository();

