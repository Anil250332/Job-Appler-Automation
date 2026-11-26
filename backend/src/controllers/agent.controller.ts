import { Request, Response } from 'express';
import { agentService, AgentService } from '../services/agent.service.js';
import { AgentDecideRequest } from '../types/index.js';

export class AgentController {
  constructor(private readonly service: AgentService = agentService) {}

  decideNextAction = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as AgentDecideRequest;

      if (!body || !body.userPrompt) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'userPrompt is required in request body'
          }
        });
        return;
      }

      const decision = await this.service.decideNextAction(body);

      res.status(200).json({
        success: true,
        data: decision
      });
    } catch (error) {
      console.error('[AGENT CONTROLLER] Error during action decision:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'AGENT_DECISION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown agent decision error'
        }
      });
    }
  };
}

export const agentController = new AgentController();
