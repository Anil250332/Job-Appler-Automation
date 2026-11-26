import { Request, Response } from 'express';
import { agentLoopService, AgentLoopService } from '../services/agentLoop.service.js';
import { AgentStepRequest } from '../types/index.js';

export class AgentLoopController {
  constructor(private readonly service: AgentLoopService = agentLoopService) {}

  planStep = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as AgentStepRequest;

      if (!body || !body.goal) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'goal is required in step request'
          }
        });
        return;
      }

      const stepResponse = await this.service.planNextStep(body);

      res.status(200).json({
        success: true,
        data: stepResponse
      });
    } catch (error) {
      console.error('[AGENT LOOP CONTROLLER] Error planning step:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'STEP_PLANNING_FAILED',
          message: error instanceof Error ? error.message : 'Unknown step planning error'
        }
      });
    }
  };
}

export const agentLoopController = new AgentLoopController();
