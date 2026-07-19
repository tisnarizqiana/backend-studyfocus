import { db } from '../config/db.js';
import { users, subscriptions } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Simulasi Upgrade Subscription ke Premium (MVP)
 */
export const upgradeSubscription = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { planType } = req.body; // 'premium'

    await db.transaction(async (tx) => {
      // 1. Update role user
      await tx.update(users)
        .set({ role: planType || 'premium' })
        .where(eq(users.id, userId));

      // 2. Cek apakah sudah ada langganan
      const existingSub = await tx.select().from(subscriptions).where(eq(subscriptions.userId, userId));
      
      if (existingSub.length > 0) {
        await tx.update(subscriptions)
          .set({ planType: planType || 'premium', status: 'active' })
          .where(eq(subscriptions.userId, userId));
      } else {
        await tx.insert(subscriptions).values({
          id: uuidv4(),
          userId,
          planType: planType || 'premium',
          status: 'active'
        });
      }
    });

    res.status(200).json({ message: "Berhasil upgrade ke plan " + (planType || 'premium') });
  } catch (error) {
    console.error("Error di upgradeSubscription:", error);
    next(error);
  }
};
