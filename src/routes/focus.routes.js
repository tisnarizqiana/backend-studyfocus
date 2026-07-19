import { Router } from 'express';
import { recordFocusSession, getFocusStats } from '../controllers/focus.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Wajib login untuk akses endpoint fokus
router.use(requireAuth); 

router.post('/', recordFocusSession);
router.get('/stats', getFocusStats);

export default router;
