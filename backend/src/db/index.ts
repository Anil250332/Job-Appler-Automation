export interface SystemStatusData {
  status: string;
  uptime: number;
  timestamp: string;
  version: string;
}

export const getSystemStatus = async (): Promise<SystemStatusData> => {
  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  };
};
