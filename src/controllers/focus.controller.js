import { db } from '../config/db.js';
import { focusSessions } from '../db/schema.js';
import { eq, sql, and, gte, lte } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Merekam sesi fokus (Pomodoro) setelah selesai
 */
export const recordFocusSession = async (req, res, next) => {
  try {
    const { duration, type } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!duration || !['pomodoro', 'short_break', 'long_break'].includes(type)) {
      return res.status(400).json({ error: 'Data sesi tidak valid.' });
    }

    // Insert ke database
    await db.insert(focusSessions).values({
      id: uuidv4(),
      userId,
      duration,
      type
    });

    res.status(201).json({ message: 'Sesi fokus berhasil direkam.' });
  } catch (error) {
    console.error("Error di recordFocusSession:", error);
    next(error);
  }
};

/**
 * Mengambil total menit fokus hari ini
 */
export const getFocusStats = async (req, res, next) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Dapatkan awal hari dan akhir hari (waktu lokal) diubah ke format timestamp unix
    const startOfDay = Math.floor(new Date().setHours(0, 0, 0, 0) / 1000);
    const endOfDay = Math.floor(new Date().setHours(23, 59, 59, 999) / 1000);

    const sessionsToday = await db.select()
      .from(focusSessions)
      .where(
        and(
          eq(focusSessions.userId, userId),
          eq(focusSessions.type, 'pomodoro'), // Hanya hitung waktu kerja (bukan istirahat)
          gte(focusSessions.createdAt, startOfDay),
          lte(focusSessions.createdAt, endOfDay)
        )
      );

    // Jumlahkan durasi
    const totalFocusMinutes = sessionsToday.reduce((acc, curr) => acc + curr.duration, 0);

    res.status(200).json({ 
      todayFocusMinutes: totalFocusMinutes,
      sessionsCompleted: sessionsToday.length
    });
  } catch (error) {
    console.error("Error di getFocusStats:", error);
    next(error);
  }
};
