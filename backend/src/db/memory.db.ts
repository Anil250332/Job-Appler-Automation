import fs from 'fs';
import path from 'path';
import { MemoryItem } from '../types/index.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const MEMORIES_FILE = path.join(DATA_DIR, 'memories.json');

export class MemoryDb {
  private static inMemoryStore: MemoryItem[] = [
    {
      id: 'mem_default_1',
      key: 'preferred_language',
      value: 'Hindi / English (Hinglish)',
      source: 'default_preference',
      confidence: 1.0,
      createdAt: Date.now()
    }
  ];

  private static ensureDataFile(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (!fs.existsSync(MEMORIES_FILE)) {
        fs.writeFileSync(MEMORIES_FILE, JSON.stringify(this.inMemoryStore, null, 2), 'utf-8');
      }
    } catch {
      // In-memory fallback if file system access is restricted
    }
  }

  static async getAll(): Promise<MemoryItem[]> {
    this.ensureDataFile();
    try {
      if (fs.existsSync(MEMORIES_FILE)) {
        const raw = fs.readFileSync(MEMORIES_FILE, 'utf-8');
        return JSON.parse(raw) as MemoryItem[];
      }
    } catch {
      // Fallback
    }
    return this.inMemoryStore;
  }

  static async saveAll(memories: MemoryItem[]): Promise<void> {
    this.ensureDataFile();
    this.inMemoryStore = memories;
    try {
      fs.writeFileSync(MEMORIES_FILE, JSON.stringify(memories, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[MEMORY DB] Could not write to memories.json, using in-memory store:', err);
    }
  }
}
