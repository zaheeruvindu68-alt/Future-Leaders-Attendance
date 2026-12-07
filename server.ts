import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  AuthRequest,
  requireAdmin,
  requireAuth,
} from './src/middleware/auth.ts';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  createStudent,
  createSubject,
  deleteAttendanceSession,
  deleteStudent,
  deleteSubject,
  getCalendarMonth,
  getDashboardSummary,
  getExportPayload,
  getSessionRoster,
  getSessionsWithStats,
  getStreams,
  getStudents,
  getSubjects,
  saveAttendanceSession,
  updateAttendanceSession,
  updateStudent,
  updateSubject,
} from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function sendError(res: express.Response, error: unknown, fallback: string) {
  if (error instanceof ValidationError) {
    res.status(400).json({ error: error.message });
    return;
  }
  if (error instanceof NotFoundError) {
    res.status(404).json({ error: error.message });
    return;
  }
  if (error instanceof ConflictError) {
    res.status(409).json({ error: error.message });
    return;
  }
  console.error(fallback, error);
  res.status(500).json({
    error: error instanceof Error ? error.message : fallback,
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Authenticated user profile & role check
app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  res.json({
    user: req.dbUser,
    isAdmin: Boolean(req.isAdmin),
  });
});

// Dashboard summary
app.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const todayParam =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);
    const data = await getDashboardSummary(todayParam);
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load dashboard.');
  }
});

// Streams (Read)
app.get('/api/streams', requireAuth, async (_req, res) => {
  try {
    const data = await getStreams();
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load streams.');
  }
});

// Students (Read)
app.get('/api/students', requireAuth, async (req, res) => {
  try {
    const streamSlug =
      typeof req.query.stream === 'string' ? req.query.stream : undefined;
    const streamId =
      typeof req.query.streamId === 'string' && req.query.streamId
        ? Number(req.query.streamId)
        : undefined;
    const includeInactive = req.query.includeInactive === 'true';
    const data = await getStudents({ streamSlug, streamId, includeInactive });
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load students.');
  }
});

// Students (Admin Write)
app.post('/api/students', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { streamId, fullName, rollNumber, email } = req.body ?? {};
    if (!streamId || !fullName || typeof fullName !== 'string' || !fullName.trim()) {
      res.status(400).json({ error: 'Stream and student full name are required.' });
      return;
    }
    const created = await createStudent({
      streamId: Number(streamId),
      fullName,
      rollNumber: typeof rollNumber === 'string' ? rollNumber : null,
      email: typeof email === 'string' ? email : null,
    });
    res.status(201).json(created);
  } catch (error) {
    sendError(res, error, 'Failed to create student.');
  }
});

app.patch('/api/students/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }
    const { fullName, rollNumber, email, streamId, isActive } = req.body ?? {};
    const updated = await updateStudent(id, {
      fullName: typeof fullName === 'string' ? fullName : undefined,
      rollNumber:
        rollNumber === null || typeof rollNumber === 'string' ? rollNumber : undefined,
      email: email === null || typeof email === 'string' ? email : undefined,
      streamId: streamId !== undefined ? Number(streamId) : undefined,
      isActive: typeof isActive === 'boolean' ? isActive : undefined,
    });
    res.json(updated);
  } catch (error) {
    sendError(res, error, 'Failed to update student.');
  }
});

app.delete('/api/students/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }
    const deleted = await deleteStudent(id);
    res.json({ deleted });
  } catch (error) {
    sendError(res, error, 'Failed to delete student.');
  }
});

// Subjects (Read)
app.get('/api/subjects', requireAuth, async (req, res) => {
  try {
    const streamSlug =
      typeof req.query.stream === 'string' ? req.query.stream : undefined;
    const includeInactive = req.query.includeInactive === 'true';
    const data = await getSubjects({ streamSlug, includeInactive });
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load subjects.');
  }
});

// Subjects (Admin Write)
app.post('/api/subjects', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, code, streamScope } = req.body ?? {};
    if (
      !name ||
      typeof name !== 'string' ||
      !code ||
      typeof code !== 'string' ||
      !['commerce', 'science', 'both'].includes(streamScope)
    ) {
      res.status(400).json({
        error: 'Subject name, code, and valid stream scope are required.',
      });
      return;
    }
    const created = await createSubject({ name, code, streamScope });
    res.status(201).json(created);
  } catch (error) {
    sendError(res, error, 'Failed to create subject.');
  }
});

app.patch('/api/subjects/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid subject ID.' });
      return;
    }
    const { name, code, streamScope, isActive } = req.body ?? {};
    if (
      streamScope !== undefined &&
      !['commerce', 'science', 'both'].includes(streamScope)
    ) {
      res.status(400).json({ error: 'Invalid stream scope.' });
      return;
    }
    const updated = await updateSubject(id, {
      name: typeof name === 'string' ? name : undefined,
      code: typeof code === 'string' ? code : undefined,
      streamScope,
      isActive: typeof isActive === 'boolean' ? isActive : undefined,
    });
    res.json(updated);
  } catch (error) {
    sendError(res, error, 'Failed to update subject.');
  }
});

app.delete('/api/subjects/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid subject ID.' });
      return;
    }
    const deleted = await deleteSubject(id);
    res.json({ deleted });
  } catch (error) {
    sendError(res, error, 'Failed to delete subject.');
  }
});

// Session roster lookup for marking or viewing a specific session
app.get('/api/sessions/roster', requireAuth, async (req, res) => {
  try {
    const streamId = Number(req.query.streamId);
    const subjectId = Number(req.query.subjectId);
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    if (
      !Number.isFinite(streamId) ||
      !Number.isFinite(subjectId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      res.status(400).json({
        error: 'Valid streamId, subjectId, and date (YYYY-MM-DD) are required.',
      });
      return;
    }
    const data = await getSessionRoster({ streamId, subjectId, date });
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load session roster.');
  }
});

// Attendance History / Sessions list
app.get('/api/sessions', requireAuth, async (req, res) => {
  try {
    const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : undefined;
    const streamId =
      typeof req.query.streamId === 'string' && req.query.streamId
        ? Number(req.query.streamId)
        : undefined;
    const subjectId =
      typeof req.query.subjectId === 'string' && req.query.subjectId
        ? Number(req.query.subjectId)
        : undefined;
    const data = await getSessionsWithStats({ date, streamId, subjectId });
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load attendance sessions.');
  }
});

// Save or overwrite attendance session (Admin only)
app.post('/api/sessions', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { streamId, subjectId, sessionDate, notes, records } = req.body ?? {};
    if (
      !streamId ||
      !subjectId ||
      !sessionDate ||
      !Array.isArray(records) ||
      !records.length
    ) {
      res.status(400).json({
        error: 'streamId, subjectId, sessionDate, and student records are required.',
      });
      return;
    }

    const session = await saveAttendanceSession({
      streamId: Number(streamId),
      subjectId: Number(subjectId),
      sessionDate: String(sessionDate),
      notes: typeof notes === 'string' ? notes : null,
      records: records.map((r: { studentId: number; status: 'Present' | 'Absent' }) => ({
        studentId: Number(r.studentId),
        status: r.status,
      })),
      actorUid: req.user!.uid,
    });
    res.status(201).json(session);
  } catch (error) {
    sendError(res, error, 'Failed to save attendance session.');
  }
});

// Update session date, notes, or records (Admin only)
app.patch('/api/sessions/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const sessionId = Number(req.params.id);
    if (!Number.isFinite(sessionId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    const { sessionDate, notes, records } = req.body ?? {};
    const updated = await updateAttendanceSession({
      sessionId,
      newDate: typeof sessionDate === 'string' ? sessionDate : undefined,
      notes: notes === null || typeof notes === 'string' ? notes : undefined,
      records: Array.isArray(records)
        ? records.map((r: { studentId: number; status: 'Present' | 'Absent' }) => ({
            studentId: Number(r.studentId),
            status: r.status,
          }))
        : undefined,
      actorUid: req.user!.uid,
    });
    res.json(updated);
  } catch (error) {
    sendError(res, error, 'Failed to update attendance session.');
  }
});

// Delete session (Admin only)
app.delete('/api/sessions/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const sessionId = Number(req.params.id);
    if (!Number.isFinite(sessionId)) {
      res.status(400).json({ error: 'Invalid session ID.' });
      return;
    }
    const deleted = await deleteAttendanceSession(sessionId);
    res.json({ deleted });
  } catch (error) {
    sendError(res, error, 'Failed to delete attendance session.');
  }
});

// Calendar monthly view
app.get('/api/calendar', requireAuth, async (req, res) => {
  try {
    const month =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : new Date().toISOString().slice(0, 7);
    const data = await getCalendarMonth(month);
    res.json(data);
  } catch (error) {
    sendError(res, error, 'Failed to load calendar data.');
  }
});

// Export data
app.get('/api/export', requireAuth, async (req, res) => {
  try {
    const date = typeof req.query.date === 'string' ? req.query.date : '';
    const streamId = Number(req.query.streamId);
    const subjectId =
      typeof req.query.subjectId === 'string' && req.query.subjectId
        ? Number(req.query.subjectId)
        : null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(streamId)) {
      res.status(400).json({ error: 'Valid date and streamId are required.' });
      return;
    }

    const payload = await getExportPayload({ date, streamId, subjectId });
    res.json(payload);
  } catch (error) {
    sendError(res, error, 'Failed to prepare export payload.');
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Smart Attendance server running on http://0.0.0.0:${port}`);
  });
}

startServer();
