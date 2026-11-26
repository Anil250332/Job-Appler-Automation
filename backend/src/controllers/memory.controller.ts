import { Request, Response } from 'express';
import { memoryService, MemoryService } from '../services/memory.service.js';

export class MemoryController {
  constructor(private readonly service: MemoryService = memoryService) {}

  getMemories = async (_req: Request, res: Response): Promise<void> => {
    try {
      const memories = await this.service.listMemories();
      res.status(200).json({
        success: true,
        data: memories
      });
    } catch (error) {
      console.error('[MEMORY CONTROLLER] Error listing memories:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'MEMORY_FETCH_FAILED',
          message: error instanceof Error ? error.message : 'Unknown memory error'
        }
      });
    }
  };

  createMemory = async (req: Request, res: Response): Promise<void> => {
    try {
      const { key, value, source } = req.body || {};
      if (!key || !value) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'key and value are required in body'
          }
        });
        return;
      }

      const memory = await this.service.createMemory(key, value, source);
      res.status(201).json({
        success: true,
        data: memory
      });
    } catch (error) {
      console.error('[MEMORY CONTROLLER] Error creating memory:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'MEMORY_SAVE_FAILED',
          message: error instanceof Error ? error.message : 'Unknown memory error'
        }
      });
    }
  };

  deleteMemory = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Memory ID parameter is required'
          }
        });
        return;
      }

      const success = await this.service.removeMemory(id);
      res.status(200).json({
        success,
        data: { id }
      });
    } catch (error) {
      console.error('[MEMORY CONTROLLER] Error deleting memory:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'MEMORY_DELETE_FAILED',
          message: error instanceof Error ? error.message : 'Unknown memory error'
        }
      });
    }
  };
}

export const memoryController = new MemoryController();
