import { getSystemStatus, SystemStatusData } from '../db/index.js';

export class HealthRepository {
  async getHealth(): Promise<SystemStatusData> {
    return await getSystemStatus();
  }
}

export const healthRepository = new HealthRepository();
