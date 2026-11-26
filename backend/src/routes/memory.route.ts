import { Router } from 'express';
import { memoryController } from '../controllers/memory.controller.js';

export const memoryRouter = Router();

memoryRouter.get('/', memoryController.getMemories);
memoryRouter.post('/', memoryController.createMemory);
memoryRouter.delete('/:id', memoryController.deleteMemory);
