import { Router } from 'express';
import { visionController } from '../controllers/vision.controller.js';

export const visionRouter = Router();

visionRouter.post('/analyze', visionController.analyzeScreen);
