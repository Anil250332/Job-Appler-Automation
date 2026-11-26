import { Router } from 'express';
import { healthRouter } from './health.route.js';
import { visionRouter } from './vision.route.js';
import { agentRouter } from './agent.route.js';
import { voiceRouter } from './voice.route.js';
import { authRouter } from './auth.route.js';
import { memoryRouter } from './memory.route.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/vision', visionRouter);
apiRouter.use('/agent', agentRouter);
apiRouter.use('/voice', voiceRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/memory', memoryRouter);
