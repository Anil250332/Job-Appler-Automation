import { MemoryRepository, memoryRepository } from '../repositories/memory.repository.js';
import { MemoryItem } from '../types/index.js';

export class MemoryService {
  constructor(private readonly repo: MemoryRepository = memoryRepository) {}

  async listMemories(): Promise<MemoryItem[]> {
    return await this.repo.getAllMemories();
  }

  async createMemory(key: string, value: string, source: string = 'explicit_user_statement'): Promise<MemoryItem> {
    if (!key || !value) {
      throw new Error('Both key and value are required to store a memory');
    }
    return await this.repo.addMemory({
      key: key.trim(),
      value: value.trim(),
      source,
      confidence: 1.0
    });
  }

  async removeMemory(id: string): Promise<boolean> {
    if (!id) throw new Error('Memory ID is required');
    return await this.repo.deleteMemory(id);
  }

  static formatMemoriesForPrompt(memories?: MemoryItem[]): string {
    if (!memories || memories.length === 0) return 'No saved user preferences.';
    return memories
      .map((m) => `- ${m.key}: ${m.value} (Confidence: ${m.confidence})`)
      .join('\n');
  }
}

export const memoryService = new MemoryService();
