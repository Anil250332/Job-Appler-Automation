import { Request, Response } from 'express';
import { config } from '../config/index.js';

export class AuthController {
  getEphemeralToken = async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!config.geminiApiKey) {
        res.status(500).json({
          success: false,
          error: {
            code: 'CONFIG_ERROR',
            message: 'GEMINI_API_KEY is not configured on the backend server'
          }
        });
        return;
      }

      // Generate a short-lived session token (expires in 30 minutes)
      const expiresAt = Date.now() + 30 * 60 * 1000;
      const ephemeralToken = Buffer.from(
        JSON.stringify({
          sub: 'extension_client',
          exp: expiresAt,
          issuedAt: Date.now()
        })
      ).toString('base64');

      res.status(200).json({
        success: true,
        data: {
          token: ephemeralToken,
          expiresAt
        }
      });
    } catch (error) {
      console.error('[AUTH CONTROLLER] Error generating token:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'TOKEN_GENERATION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown auth error'
        }
      });
    }
  };
}

export const authController = new AuthController();
