import { chatWithAITutor } from '../services/ai.service.js';
import { db } from '../config/db.js';
import { tasks, subtasks } from '../db/schema.js';
import { eq, inArray } from 'drizzle-orm';

export const handleAIChat = async (req, res, next) => {
  try {
    const { history, message } = req.body;
    const userId = req.user?.userId || 'dummy-user-id';
    
    if (!message) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    }

    // Mengambil data tasks dan subtasks milik pengguna
    const userTasks = await db.select().from(tasks).where(eq(tasks.userId, userId));
    let allSubtasks = [];
    if (userTasks.length > 0) {
      const taskIds = userTasks.map(t => t.id);
      allSubtasks = await db.select().from(subtasks).where(inArray(subtasks.taskId, taskIds));
    }
    
    // Format data agar mudah dipahami AI
    const formattedTasks = userTasks.map(task => {
      const taskSubtasks = allSubtasks.filter(sub => sub.taskId === task.id);
      return {
        judul: task.title,
        deadline: task.deadline,
        status: task.status, // todo, in_progress, done
        tingkatKesulitan: task.difficultyLevel,
        langkah_langkah: taskSubtasks.map(sub => ({
          judulLangkah: sub.title,
          status: task.status === 'done' ? 'done' : sub.status, // Sesuaikan dengan logika visual frontend
          estimasiWaktu: `${sub.estimatedMinutes} menit`
        }))
      };
    });

    const aiResponse = await chatWithAITutor(history || [], message, formattedTasks);
    
    res.status(200).json({ reply: aiResponse });
  } catch (error) {
    console.error("Error di handleAIChat:", error);
    next(error);
  }
};
