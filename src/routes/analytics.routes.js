import express from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { getWeeklyFocusAnalytics, getTaskCompletionAnalytics } from '../controllers/analytics.controller.js';

const router = express.Router();

router.get('/weekly', requireAuth, getWeeklyFocusAnalytics);
router.get('/tasks-completion', requireAuth, getTaskCompletionAnalytics);

export default router;
