import { Router } from 'express';
import { handleAIChat } from '../controllers/ai.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Wajib login
router.use(requireAuth); 

router.post('/chat', handleAIChat);

export default router;
