import express from 'express';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { upgradeSubscription } from '../controllers/user.controller.js';

const router = express.Router();

// Endpoint simulasi upgrade langganan
router.put('/subscription', requireAuth, upgradeSubscription);

export default router;
