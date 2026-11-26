import { Router } from 'express';
import { voiceController } from '../controllers/voice.controller.js';

export const voiceRouter = Router();

voiceRouter.post('/process', voiceController.processVoice);
