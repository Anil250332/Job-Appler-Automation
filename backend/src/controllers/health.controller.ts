import { Request, Response } from 'express';
import { healthService, HealthService } from '../services/health.service.js';

export class HealthController {
  constructor(private readonly service: HealthService = healthService) {}

  getHealth = async (_req: Request, res: Response): Promise<void> => {
    try {
      const data = await this.service.checkHealth();
      res.status(200).json({
        success: true,
        data
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: error instanceof Error ? error.message : 'Unknown server error'
        }
      });
    }
  };
}

export const healthController = new HealthController();
