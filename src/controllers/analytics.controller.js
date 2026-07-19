import { db } from '../config/db.js';
import { focusSessions, tasks, subtasks } from '../db/schema.js';
import { eq, gte, and } from 'drizzle-orm';

/**
 * Mendapatkan data durasi fokus harian selama 7 hari terakhir.
 */
export const getWeeklyFocusAnalytics = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Ambil timestamp 7 hari yang lalu
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const startTimestamp = Math.floor(sevenDaysAgo.getTime() / 1000);

    const sessions = await db.select()
      .from(focusSessions)
      .where(
        and(
          eq(focusSessions.userId, userId),
          gte(focusSessions.createdAt, startTimestamp)
        )
      );

    // Mengelompokkan data per hari (Mon, Tue, Wed...)
    const daysMap = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });
      daysMap[dayName] = 0;
    }

    sessions.forEach(session => {
      const sessionDate = new Date(session.createdAt * 1000);
      const dayName = sessionDate.toLocaleDateString('id-ID', { weekday: 'short' });
      if (daysMap[dayName] !== undefined) {
        daysMap[dayName] += session.duration; // Tambahkan durasi
      }
    });

    const result = Object.keys(daysMap).map(key => ({
      day: key,
      duration: daysMap[key]
    }));

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Mendapatkan persentase tugas selesai (berdasarkan subtasks).
 */
export const getTaskCompletionAnalytics = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const userTasks = await db.select().from(tasks).where(eq(tasks.userId, userId));
    if (userTasks.length === 0) {
      return res.status(200).json({ completed: 0, total: 0, percentage: 0 });
    }

    let completed = 0;
    let total = 0;

    for (const t of userTasks) {
      // Sama seperti logika visual, jika parent 'done', hitung semua subtasks sbg done
      const tSubtasks = await db.select().from(subtasks).where(eq(subtasks.taskId, t.id));
      
      total += tSubtasks.length || 1; // Jika tidak ada subtask, hitung tasknya sendiri sbg 1 beban

      if (t.status === 'done') {
        completed += tSubtasks.length || 1;
      } else {
        const doneSubtasks = tSubtasks.filter(s => s.status === 'done').length;
        completed += doneSubtasks;
      }
    }

    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

    res.status(200).json({ completed, total, percentage });
  } catch (error) {
    next(error);
  }
};
