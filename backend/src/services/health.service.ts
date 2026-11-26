import { healthRepository, HealthRepository } from '../repositories/health.repository.js';
import { SystemStatusData } from '../db/index.js';

export class HealthService {
  constructor(private readonly repo: HealthRepository = healthRepository) {}

  async checkHealth(): Promise<SystemStatusData> {
    return await this.repo.getHealth();
  }
}

export const healthService = new HealthService();
