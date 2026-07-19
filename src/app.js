import express from 'express';
import cors from 'cors';
import taskRoutes from './routes/task.routes.js';
import authRoutes from './routes/auth.routes.js';
import focusRoutes from './routes/focus.routes.js';
import aiRoutes from './routes/ai.routes.js';
import userRoutes from './routes/user.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import calendarRoutes from './routes/calendar.routes.js';
import dotenv from 'dotenv';
dotenv.config();

const app = express();

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json());

// Endpoint dasar
app.get('/', (req, res) => {
  res.send('StudyFocus API - Server Berjalan Sempurna!');
});

// Registrasi routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/focus', focusRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/calendar', calendarRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Internal Server Error:", err.stack);
  res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`🚀 StudyFocus API berjalan di http://127.0.0.1:${PORT}`);
});
