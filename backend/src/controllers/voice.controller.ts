import { Request, Response } from 'express';
import { voiceService, VoiceService } from '../services/voice.service.js';
import { VoiceProcessRequest } from '../types/index.js';

export class VoiceController {
  constructor(private readonly service: VoiceService = voiceService) {}

  processVoice = async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as VoiceProcessRequest;

      if (!body || !body.audioBase64) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'audioBase64 is required in request body'
          }
        });
        return;
      }

      const voiceResponse = await this.service.processVoiceInput(body);

      res.status(200).json({
        success: true,
        data: voiceResponse
      });
    } catch (error) {
      console.error('[VOICE CONTROLLER] Error processing voice:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'VOICE_PROCESSING_FAILED',
          message: error instanceof Error ? error.message : 'Unknown voice processing error'
        }
      });
    }
  };
}

export const voiceController = new VoiceController();
