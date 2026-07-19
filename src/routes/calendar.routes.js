import express from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { getAuthUrl, authCallback, syncTasksToCalendar } from '../controllers/calendar.controller.js';

const router = express.Router();

router.get('/auth', requireAuth, getAuthUrl);
router.get('/callback', authCallback); // Callback biasanya tidak butuh Bearer token karena diredirect dari browser
router.post('/sync', requireAuth, syncTasksToCalendar);

export default router;
