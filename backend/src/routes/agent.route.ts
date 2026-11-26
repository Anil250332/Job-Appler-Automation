import { Router } from 'express';
import { agentController } from '../controllers/agent.controller.js';
import { agentLoopController } from '../controllers/agentLoop.controller.js';

export const agentRouter = Router();

agentRouter.post('/decide', agentController.decideNextAction);
agentRouter.post('/step', agentLoopController.planStep);
