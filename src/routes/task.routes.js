import { Router } from 'express';
import { generateSchedule, getSortedTasks, updateSubtaskStatus, deleteTask, updateTaskStatus, createSubtask, updateSubtaskDetail, deleteSubtask } from '../controllers/task.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

// Wajib login
router.use(requireAuth); 

router.post('/generate-schedule', generateSchedule);
router.get('/', getSortedTasks);
router.patch('/subtasks/:subtaskId', updateSubtaskStatus); // Update status
router.delete('/:taskId', deleteTask);
router.patch('/:id/status', updateTaskStatus);

// Route Subtask CRUD (Fase 6)
router.post('/:taskId/subtasks', createSubtask);
router.patch('/subtasks/:subtaskId/detail', updateSubtaskDetail);
router.delete('/subtasks/:subtaskId', deleteSubtask);

export default router;
