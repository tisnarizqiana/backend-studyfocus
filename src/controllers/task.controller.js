import { db } from '../config/db.js';
import { tasks, subtasks } from '../db/schema.js';
import { breakDownTaskWithAI } from '../services/ai.service.js';
import { calculatePriorityScore } from '../utils/sorting.util.js';
import { eq, inArray } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Endpoint 1: Generate Schedule (AI Task Breakdown)
 * Menerima payload dari frontend, meminta Gemini memecah tugas,
 * lalu menyimpannya ke database menggunakan Transaction agar aman.
 */
export const generateSchedule = async (req, res, next) => {
  try {
    const userId = req.user?.userId || 'dummy-user-id'; // Fallback saat test tanpa user sejati
    const { title, description, deadline, difficultyLevel } = req.body;
    
    if (!title) {
        return res.status(400).json({ error: "Kolom 'title' wajib diisi." });
    }

    const taskId = uuidv4();
    
    // 1. Panggil Gemini AI sebelum menyentuh database
    // Ini memastikan jika AI gagal/error, kita belum melakukan perubahan apa pun ke database
    const subtaskList = await breakDownTaskWithAI(title, description, deadline);

    // 2. Lakukan Database Transaction di Turso
    // Menggunakan transaksi memastikan bahwa tasks dan subtasks tersimpan secara atomik (semua atau tidak sama sekali).
    await db.transaction(async (tx) => {
      // 2a. INSERT ke tabel tasks
      await tx.insert(tasks).values({
        id: taskId,
        userId,
        title,
        description,
        deadline,
        difficultyLevel: difficultyLevel || 1
      });

      // 2b. INSERT ke tabel subtasks dengan looping
      if (subtaskList && subtaskList.length > 0) {
        const subtasksToInsert = subtaskList.map((sub, index) => ({
          id: uuidv4(),
          taskId,
          title: sub.title,
          estimatedMinutes: sub.estimated_minutes,
          difficultyLevel: sub.difficulty, // mapping dari output JSON Gemini
          orderIndex: index + 1
        }));

        await tx.insert(subtasks).values(subtasksToInsert);
      }
    });

    // Jika transaksi selesai tanpa throw error, berarti sukses
    res.status(201).json({ 
      message: 'Jadwal berhasil digenerate dan disimpan ke database', 
      taskId, 
      subtasks: subtaskList 
    });

  } catch (error) {
    console.error("Error di generateSchedule:", error);
    // Error handling yang solid: Beri pesan jelas ke klien jika AI gagal
    if (error.message.includes("AI")) {
       return res.status(502).json({ error: "Gagal berkomunikasi dengan AI atau output tidak valid.", details: error.message });
    }
    next(error);
  }
};

/**
 * Endpoint 2: Get Sorted Tasks (Priority Sorting Matrix)
 * Mengambil semua tasks milik user beserta subtasks-nya, 
 * menghitung prioritas, lalu mengurutkannya.
 */
export const getSortedTasks = async (req, res, next) => {
  try {
    const userId = req.user?.userId || 'dummy-user-id';

    // 1. Ambil semua tasks milik user
    const userTasks = await db.select().from(tasks).where(eq(tasks.userId, userId));

    let allSubtasks = [];
    if (userTasks.length > 0) {
      const taskIds = userTasks.map(t => t.id);
      // Menggunakan inArray agar lebih efisien (tidak menarik seluruh isi tabel)
      allSubtasks = await db.select().from(subtasks).where(inArray(subtasks.taskId, taskIds));
    }

    // 2. Hitung skor prioritas dan urutkan secara descending
    const sortedTasks = userTasks.map(task => {
      const priorityScore = calculatePriorityScore(task.deadline, task.difficultyLevel);
      const taskSubtasks = allSubtasks.filter(sub => sub.taskId === task.id).sort((a, b) => a.orderIndex - b.orderIndex);
      return { ...task, priorityScore, subtasks: taskSubtasks };
    }).sort((a, b) => b.priorityScore - a.priorityScore); 

    res.status(200).json(sortedTasks);
  } catch (error) {
    console.error("Error di getSortedTasks:", error);
    next(error);
  }
};

/**
 * Endpoint 3: Update Subtask Status
 */
export const updateSubtaskStatus = async (req, res, next) => {
  try {
    const { subtaskId } = req.params;
    const { status } = req.body;

    if (!['pending', 'done'].includes(status)) {
      return res.status(400).json({ error: "Status tidak valid." });
    }

    await db.update(subtasks)
      .set({ status })
      .where(eq(subtasks.id, subtaskId));

    res.status(200).json({ message: "Status subtask berhasil diperbarui." });
  } catch (error) {
    console.error("Error di updateSubtaskStatus:", error);
    next(error);
  }
};

/**
 * Endpoint 4: Delete Task
 */
export const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
       return res.status(401).json({ error: "Unauthorized" });
    }

    // Pastikan task milik user tersebut
    const taskToDelete = await db.select().from(tasks).where(eq(tasks.id, taskId));
    if (taskToDelete.length === 0 || taskToDelete[0].userId !== userId) {
      return res.status(404).json({ error: "Tugas tidak ditemukan." });
    }

    // Hapus task (subtasks akan terhapus otomatis karena onDelete: 'cascade')
    await db.delete(tasks).where(eq(tasks.id, taskId));

    res.status(200).json({ message: "Tugas berhasil dihapus." });
  } catch (error) {
    console.error("Error di deleteTask:", error);
    next(error);
  }
};

/**
 * Endpoint 5: Update Task Status
 */
export const updateTaskStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!['todo', 'in_progress', 'done'].includes(status)) {
      return res.status(400).json({ error: 'Status tidak valid.' });
    }
    
    await db.update(tasks)
      .set({ status })
      .where(eq(tasks.id, id));
      
    res.status(200).json({ message: 'Status tugas berhasil diperbarui' });
  } catch (error) {
    console.error("Error di updateTaskStatus:", error);
    next(error);
  }
};

/**
 * Endpoint 6: Create Subtask (Manual)
 */
export const createSubtask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { title, estimatedMinutes, difficultyLevel } = req.body;
    
    if (!title) return res.status(400).json({ error: "Judul subtask wajib diisi." });

    // Cari urutan terbesar
    const existingSubtasks = await db.select().from(subtasks).where(eq(subtasks.taskId, taskId));
    const nextOrder = existingSubtasks.length > 0 
      ? Math.max(...existingSubtasks.map(s => s.orderIndex)) + 1 
      : 1;

    const newSubtask = {
      id: uuidv4(),
      taskId,
      title,
      estimatedMinutes: estimatedMinutes || 15,
      difficultyLevel: difficultyLevel || 3,
      orderIndex: nextOrder
    };

    await db.insert(subtasks).values(newSubtask);

    res.status(201).json({ message: "Subtask berhasil ditambahkan", subtask: newSubtask });
  } catch (error) {
    console.error("Error di createSubtask:", error);
    next(error);
  }
};

/**
 * Endpoint 7: Update Subtask Detail
 */
export const updateSubtaskDetail = async (req, res, next) => {
  try {
    const { subtaskId } = req.params;
    const { title, estimatedMinutes, difficultyLevel } = req.body;
    
    if (!title) return res.status(400).json({ error: "Judul subtask tidak boleh kosong." });

    await db.update(subtasks)
      .set({ 
        title, 
        estimatedMinutes: estimatedMinutes || 15, 
        difficultyLevel: difficultyLevel || 3 
      })
      .where(eq(subtasks.id, subtaskId));

    res.status(200).json({ message: "Subtask berhasil diperbarui" });
  } catch (error) {
    console.error("Error di updateSubtaskDetail:", error);
    next(error);
  }
};

/**
 * Endpoint 8: Delete Subtask
 */
export const deleteSubtask = async (req, res, next) => {
  try {
    const { subtaskId } = req.params;
    await db.delete(subtasks).where(eq(subtasks.id, subtaskId));
    res.status(200).json({ message: "Subtask berhasil dihapus" });
  } catch (error) {
    console.error("Error di deleteSubtask:", error);
    next(error);
  }
};
