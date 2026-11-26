import { Request, Response } from 'express';
import { visionService, VisionService } from '../services/vision.service.js';
import { AnalyzeScreenRequest } from '../types/index.js';

export class VisionController {
  constructor(private readonly service: VisionService = visionService) {}

  analyzeScreen = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as AnalyzeScreenRequest;

      if (!body || !body.screenshot) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Screenshot dataUrl is required in request body'
          }
        });
        return;
      }

      const analysis = await this.service.analyzeScreen(body);

      res.status(200).json({
        success: true,
        data: analysis
      });
    } catch (error) {
      console.error('[VISION CONTROLLER] Error during screen analysis:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'VISION_ANALYSIS_FAILED',
          message: error instanceof Error ? error.message : 'Unknown vision analysis error'
        }
      });
    }
  };
}

export const visionController = new VisionController();
