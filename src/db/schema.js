import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// institutions: Menyimpan data kampus mitra (B2B)
export const institutions = sqliteTable('institutions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  domain: text('domain').unique(), // contoh: ui.ac.id
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
});

// users: Mendukung mahasiswa umum (B2C) & mahasiswa terafiliasi (B2B)
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  institutionId: text('institution_id').references(() => institutions.id), // NULL jika B2C
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role').default('student'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
});

// tasks: Menyimpan tugas utama dari mahasiswa
export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  deadline: text('deadline'), // Format ISO string untuk Priority Sorting
  difficultyLevel: integer('difficulty_level'), // 1 (Mudah) - 5 (Sulit)
  status: text('status').notNull().default('todo'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
});

// subtasks: Hasil breakdown tugas oleh AI
export const subtasks = sqliteTable('subtasks', {
  id: text('id').primaryKey(),
  taskId: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  estimatedMinutes: integer('estimated_minutes').notNull(),
  difficultyLevel: integer('difficulty_level'),
  status: text('status').notNull().default('pending'), // 'pending', 'done'
  orderIndex: integer('order_index').notNull(),
  createdAt: integer('created_at').default(sql`(cast(unixepoch() as int))`),
});

export const focusSessions = sqliteTable('focus_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  duration: integer('duration').notNull(), // dalam menit
  type: text('type').notNull(), // 'pomodoro', 'short_break', 'long_break'
  createdAt: integer('created_at').default(sql`(cast(unixepoch() as int))`),
});

// subscriptions: Menyimpan status langganan pengguna
export const subscriptions = sqliteTable('subscriptions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  planType: text('plan_type').notNull().default('basic'), // 'basic', 'premium', 'b2b'
  status: text('status').notNull().default('active'), // 'active', 'expired', 'cancelled'
  startDate: integer('start_date').default(sql`(cast(unixepoch() as int))`),
  endDate: integer('end_date') // Null jika lifetime atau belum diatur
});

// google_integrations: Menyimpan kredensial token kalender Google
export const googleIntegrations = sqliteTable('google_integrations', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token'),
  expiresAt: integer('expires_at') // timestamp kapan token kedaluwarsa
});
