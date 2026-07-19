import { google } from 'googleapis';
import { db } from '../config/db.js';
import { googleIntegrations, tasks, subtasks } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
dotenv.config();

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID || 'dummy-client-id',
  process.env.GOOGLE_CLIENT_SECRET || 'dummy-client-secret',
  process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/calendar/callback'
);

export const getAuthUrl = (req, res, next) => {
  try {
    if (process.env.GOOGLE_CLIENT_ID === 'dummy-client-id' || !process.env.GOOGLE_CLIENT_ID) {
      // Mock mode
      return res.status(200).json({ url: 'mock_auth' });
    }

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/calendar.events']
    });
    res.status(200).json({ url });
  } catch (error) {
    next(error);
  }
};

export const authCallback = async (req, res, next) => {
  try {
    const { code, userId } = req.query; // in real scenario userId should be passed via state or session

    if (code === 'mock_code') {
      // Mock mode save
      await db.insert(googleIntegrations).values({
        id: uuidv4(),
        userId: userId || 'dummy-user-id',
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresAt: Math.floor(Date.now() / 1000) + 3600
      });
      return res.status(200).json({ message: "Mock Google Calendar terhubung!" });
    }

    const { tokens } = await oauth2Client.getToken(code);
    
    // Save to DB
    const existing = await db.select().from(googleIntegrations).where(eq(googleIntegrations.userId, userId));
    if (existing.length > 0) {
      await db.update(googleIntegrations).set({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || existing[0].refreshToken,
        expiresAt: tokens.expiry_date ? Math.floor(tokens.expiry_date / 1000) : null
      }).where(eq(googleIntegrations.userId, userId));
    } else {
      await db.insert(googleIntegrations).values({
        id: uuidv4(),
        userId,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: tokens.expiry_date ? Math.floor(tokens.expiry_date / 1000) : null
      });
    }

    res.status(200).json({ message: "Google Calendar terhubung!" });
  } catch (error) {
    next(error);
  }
};

export const syncTasksToCalendar = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const integration = await db.select().from(googleIntegrations).where(eq(googleIntegrations.userId, userId));
    
    if (integration.length === 0) {
      // For demo, just simulate success if it's not connected
      return res.status(200).json({ message: "Sinkronisasi disimulasikan berhasil (Mode Demo)." });
    }

    const creds = integration[0];
    
    if (creds.accessToken === 'mock_access_token') {
      return res.status(200).json({ message: "Sinkronisasi mock berhasil ke Google Calendar!" });
    }

    oauth2Client.setCredentials({
      access_token: creds.accessToken,
      refresh_token: creds.refreshToken
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
    
    // Ambil tugas
    const userTasks = await db.select().from(tasks).where(eq(tasks.userId, userId));
    
    for (const t of userTasks) {
      if (t.status === 'done') continue;
      
      const event = {
        summary: `[StudyFocus] ${t.title}`,
        description: t.description || 'Tugas dari StudyFocus',
        start: {
          dateTime: t.deadline ? new Date(t.deadline).toISOString() : new Date().toISOString(),
          timeZone: 'Asia/Jakarta',
        },
        end: {
          dateTime: t.deadline ? new Date(new Date(t.deadline).getTime() + 60*60*1000).toISOString() : new Date(Date.now() + 60*60*1000).toISOString(),
          timeZone: 'Asia/Jakarta',
        },
      };

      await calendar.events.insert({
        calendarId: 'primary',
        resource: event,
      });
    }

    res.status(200).json({ message: "Sinkronisasi berhasil!" });
  } catch (error) {
    console.error("GCal Sync Error:", error);
    next(error);
  }
};
