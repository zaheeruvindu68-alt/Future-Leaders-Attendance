import { and, asc, desc, eq, gte, lte, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  attendance,
  attendanceSessions,
  streams,
  students,
  subjects,
  users,
} from './schema.ts';

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export async function upsertUser(input: {
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: string;
}) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
        photoUrl: input.photoUrl,
        role: input.role,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email,
          displayName: input.displayName,
          photoUrl: input.photoUrl,
          role: input.role,
          lastLoginAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database upsertUser failed:', error);
    throw new Error('Unable to synchronize user account.', { cause: error });
  }
}

export async function getStreams() {
  try {
    return await db.select().from(streams).orderBy(asc(streams.id));
  } catch (error) {
    console.error('Database getStreams failed:', error);
    throw new Error('Unable to load streams.', { cause: error });
  }
}

export async function getStudents(filters?: {
  streamSlug?: string;
  streamId?: number;
  includeInactive?: boolean;
}) {
  try {
    const conditions = [];
    if (!filters?.includeInactive) {
      conditions.push(eq(students.isActive, true));
    }
    if (filters?.streamId) {
      conditions.push(eq(students.streamId, filters.streamId));
    }

    const rows = await db
      .select({
        id: students.id,
        streamId: students.streamId,
        streamSlug: streams.slug,
        streamName: streams.name,
        fullName: students.fullName,
        rollNumber: students.rollNumber,
        email: students.email,
        isActive: students.isActive,
        sortOrder: students.sortOrder,
        createdAt: students.createdAt,
      })
      .from(students)
      .innerJoin(streams, eq(students.streamId, streams.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(students.streamId), asc(students.sortOrder), asc(students.id));

    if (filters?.streamSlug) {
      return rows.filter((r) => r.streamSlug === filters.streamSlug);
    }
    return rows;
  } catch (error) {
    console.error('Database getStudents failed:', error);
    throw new Error('Unable to load student roster.', { cause: error });
  }
}

export async function createStudent(input: {
  streamId: number;
  fullName: string;
  rollNumber?: string | null;
  email?: string | null;
}) {
  try {
    const existingStream = await db
      .select()
      .from(streams)
      .where(eq(streams.id, input.streamId));
    if (!existingStream.length) {
      throw new ValidationError('Selected stream does not exist.');
    }

    const maxOrderRes = await db
      .select({ maxOrder: sql<number>`coalesce(max(${students.sortOrder}), 0)` })
      .from(students)
      .where(eq(students.streamId, input.streamId));
    const nextOrder = Number(maxOrderRes[0]?.maxOrder ?? 0) + 1;

    const cleanRoll =
      input.rollNumber?.trim() ||
      `${existingStream[0].slug.slice(0, 3).toUpperCase()}-${String(nextOrder).padStart(2, '0')}`;

    const [created] = await db
      .insert(students)
      .values({
        streamId: input.streamId,
        fullName: input.fullName.trim(),
        rollNumber: cleanRoll,
        email: input.email?.trim() || null,
        sortOrder: nextOrder,
        isActive: true,
      })
      .returning();

    return created;
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    console.error('Database createStudent failed:', error);
    throw new Error('Unable to create student.', { cause: error });
  }
}

export async function updateStudent(
  id: number,
  input: {
    fullName?: string;
    rollNumber?: string | null;
    email?: string | null;
    streamId?: number;
    isActive?: boolean;
  }
) {
  try {
    const existing = await db.select().from(students).where(eq(students.id, id));
    if (!existing.length) {
      throw new NotFoundError('Student not found.');
    }

    const [updated] = await db
      .update(students)
      .set({
        fullName: input.fullName !== undefined ? input.fullName.trim() : existing[0].fullName,
        rollNumber:
          input.rollNumber !== undefined
            ? input.rollNumber?.trim() || null
            : existing[0].rollNumber,
        email: input.email !== undefined ? input.email?.trim() || null : existing[0].email,
        streamId: input.streamId !== undefined ? input.streamId : existing[0].streamId,
        isActive: input.isActive !== undefined ? input.isActive : existing[0].isActive,
      })
      .where(eq(students.id, id))
      .returning();

    return updated;
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database updateStudent failed:', error);
    throw new Error('Unable to update student.', { cause: error });
  }
}

export async function deleteStudent(id: number) {
  try {
    const deleted = await db
      .delete(students)
      .where(eq(students.id, id))
      .returning();
    if (!deleted.length) {
      throw new NotFoundError('Student not found.');
    }
    return deleted[0];
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database deleteStudent failed:', error);
    throw new Error('Unable to delete student.', { cause: error });
  }
}

export async function getSubjects(filters?: {
  streamSlug?: string;
  includeInactive?: boolean;
}) {
  try {
    const conditions = [];
    if (!filters?.includeInactive) {
      conditions.push(eq(subjects.isActive, true));
    }
    if (filters?.streamSlug) {
      conditions.push(
        or(eq(subjects.streamScope, filters.streamSlug), eq(subjects.streamScope, 'both'))
      );
    }

    return await db
      .select()
      .from(subjects)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(subjects.sortOrder), asc(subjects.id));
  } catch (error) {
    console.error('Database getSubjects failed:', error);
    throw new Error('Unable to load subjects.', { cause: error });
  }
}

export async function createSubject(input: {
  name: string;
  code: string;
  streamScope: string;
}) {
  try {
    const normalizedCode = input.code.trim().toUpperCase();
    const existing = await db
      .select()
      .from(subjects)
      .where(eq(subjects.code, normalizedCode));
    if (existing.length) {
      throw new ConflictError(`Subject code "${normalizedCode}" already exists.`);
    }

    const maxOrderRes = await db
      .select({ maxOrder: sql<number>`coalesce(max(${subjects.sortOrder}), 0)` })
      .from(subjects);
    const nextOrder = Number(maxOrderRes[0]?.maxOrder ?? 0) + 1;

    const [created] = await db
      .insert(subjects)
      .values({
        name: input.name.trim(),
        code: normalizedCode,
        streamScope: input.streamScope,
        sortOrder: nextOrder,
        isActive: true,
      })
      .returning();

    return created;
  } catch (error) {
    if (error instanceof ConflictError) throw error;
    console.error('Database createSubject failed:', error);
    throw new Error('Unable to create subject.', { cause: error });
  }
}

export async function updateSubject(
  id: number,
  input: {
    name?: string;
    code?: string;
    streamScope?: string;
    isActive?: boolean;
  }
) {
  try {
    const existing = await db.select().from(subjects).where(eq(subjects.id, id));
    if (!existing.length) {
      throw new NotFoundError('Subject not found.');
    }

    const nextCode =
      input.code !== undefined ? input.code.trim().toUpperCase() : existing[0].code;

    if (nextCode !== existing[0].code) {
      const dupe = await db
        .select()
        .from(subjects)
        .where(and(eq(subjects.code, nextCode), ne(subjects.id, id)));
      if (dupe.length) {
        throw new ConflictError(`Subject code "${nextCode}" already exists.`);
      }
    }

    const [updated] = await db
      .update(subjects)
      .set({
        name: input.name !== undefined ? input.name.trim() : existing[0].name,
        code: nextCode,
        streamScope:
          input.streamScope !== undefined ? input.streamScope : existing[0].streamScope,
        isActive: input.isActive !== undefined ? input.isActive : existing[0].isActive,
      })
      .where(eq(subjects.id, id))
      .returning();

    return updated;
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ConflictError) throw error;
    console.error('Database updateSubject failed:', error);
    throw new Error('Unable to update subject.', { cause: error });
  }
}

export async function deleteSubject(id: number) {
  try {
    const deleted = await db
      .delete(subjects)
      .where(eq(subjects.id, id))
      .returning();
    if (!deleted.length) {
      throw new NotFoundError('Subject not found.');
    }
    return deleted[0];
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database deleteSubject failed:', error);
    throw new Error('Unable to delete subject.', { cause: error });
  }
}

export async function getSessionRoster(params: {
  streamId: number;
  subjectId: number;
  date: string;
}) {
  try {
    const [streamRow] = await db
      .select()
      .from(streams)
      .where(eq(streams.id, params.streamId));
    if (!streamRow) {
      throw new NotFoundError('Stream not found.');
    }

    const [subjectRow] = await db
      .select()
      .from(subjects)
      .where(eq(subjects.id, params.subjectId));
    if (!subjectRow) {
      throw new NotFoundError('Subject not found.');
    }

    const [session] = await db
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.streamId, params.streamId),
          eq(attendanceSessions.subjectId, params.subjectId),
          eq(attendanceSessions.sessionDate, params.date)
        )
      );

    const streamStudents = await db
      .select()
      .from(students)
      .where(and(eq(students.streamId, params.streamId), eq(students.isActive, true)))
      .orderBy(asc(students.sortOrder), asc(students.id));

    const existingRecords = await db
      .select()
      .from(attendance)
      .where(
        and(
          eq(attendance.streamId, params.streamId),
          eq(attendance.subjectId, params.subjectId),
          eq(attendance.attendanceDate, params.date)
        )
      );

    const statusByStudentId = new Map<number, string>();
    for (const rec of existingRecords) {
      statusByStudentId.set(rec.studentId, rec.status);
    }

    const roster = streamStudents.map((st) => ({
      studentId: st.id,
      fullName: st.fullName,
      rollNumber: st.rollNumber,
      status: (statusByStudentId.get(st.id) as 'Present' | 'Absent' | undefined) ?? null,
    }));

    return {
      session: session || null,
      stream: streamRow,
      subject: subjectRow,
      date: params.date,
      roster,
    };
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database getSessionRoster failed:', error);
    throw new Error('Unable to load attendance session roster.', { cause: error });
  }
}

export async function saveAttendanceSession(input: {
  streamId: number;
  subjectId: number;
  sessionDate: string;
  notes?: string | null;
  records: Array<{ studentId: number; status: 'Present' | 'Absent' }>;
  actorUid: string;
}) {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.sessionDate)) {
      throw new ValidationError('Invalid date format. Expected YYYY-MM-DD.');
    }
    if (!input.records.length) {
      throw new ValidationError('At least one student attendance status is required.');
    }

    return await db.transaction(async (tx) => {
      const [streamRow] = await tx
        .select()
        .from(streams)
        .where(eq(streams.id, input.streamId));
      if (!streamRow) {
        throw new ValidationError('Selected stream does not exist.');
      }

      const [subjectRow] = await tx
        .select()
        .from(subjects)
        .where(eq(subjects.id, input.subjectId));
      if (!subjectRow) {
        throw new ValidationError('Selected subject does not exist.');
      }
      if (
        subjectRow.streamScope !== 'both' &&
        subjectRow.streamScope !== streamRow.slug
      ) {
        throw new ValidationError(
          `${subjectRow.name} is not assigned to the ${streamRow.name} stream.`
        );
      }

      const validStudents = await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.streamId, input.streamId));
      const validStudentIds = new Set(validStudents.map((s) => s.id));

      for (const r of input.records) {
        if (!validStudentIds.has(r.studentId)) {
          throw new ValidationError(
            `Student ID ${r.studentId} does not belong to ${streamRow.name}.`
          );
        }
        if (r.status !== 'Present' && r.status !== 'Absent') {
          throw new ValidationError(`Invalid attendance status "${r.status}".`);
        }
      }

      const [session] = await tx
        .insert(attendanceSessions)
        .values({
          streamId: input.streamId,
          subjectId: input.subjectId,
          sessionDate: input.sessionDate,
          notes: input.notes?.trim() || null,
          createdByUid: input.actorUid,
          updatedByUid: input.actorUid,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            attendanceSessions.streamId,
            attendanceSessions.subjectId,
            attendanceSessions.sessionDate,
          ],
          set: {
            notes: input.notes !== undefined ? input.notes?.trim() || null : undefined,
            updatedByUid: input.actorUid,
            updatedAt: new Date(),
          },
        })
        .returning();

      for (const r of input.records) {
        await tx
          .insert(attendance)
          .values({
            sessionId: session.id,
            studentId: r.studentId,
            subjectId: input.subjectId,
            streamId: input.streamId,
            attendanceDate: input.sessionDate,
            status: r.status,
            markedByUid: input.actorUid,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              attendance.studentId,
              attendance.subjectId,
              attendance.attendanceDate,
            ],
            set: {
              sessionId: session.id,
              streamId: input.streamId,
              status: r.status,
              markedByUid: input.actorUid,
              updatedAt: new Date(),
            },
          });
      }

      return session;
    });
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) throw error;
    console.error('Database saveAttendanceSession failed:', error);
    throw new Error('Unable to save attendance session.', { cause: error });
  }
}

export async function updateAttendanceSession(input: {
  sessionId: number;
  newDate?: string;
  notes?: string | null;
  records?: Array<{ studentId: number; status: 'Present' | 'Absent' }>;
  actorUid: string;
}) {
  try {
    if (input.newDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.newDate)) {
      throw new ValidationError('Invalid date format. Expected YYYY-MM-DD.');
    }

    return await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(attendanceSessions)
        .where(eq(attendanceSessions.id, input.sessionId));

      if (!session) {
        throw new NotFoundError('Attendance session not found.');
      }

      const effectiveDate = input.newDate || session.sessionDate;

      if (input.newDate && input.newDate !== session.sessionDate) {
        const conflicting = await tx
          .select()
          .from(attendanceSessions)
          .where(
            and(
              eq(attendanceSessions.streamId, session.streamId),
              eq(attendanceSessions.subjectId, session.subjectId),
              eq(attendanceSessions.sessionDate, input.newDate),
              ne(attendanceSessions.id, session.id)
            )
          );
        if (conflicting.length) {
          throw new ConflictError(
            `An attendance session for this stream and subject already exists on ${input.newDate}.`
          );
        }

        await tx
          .update(attendanceSessions)
          .set({
            sessionDate: input.newDate,
            notes: input.notes !== undefined ? input.notes?.trim() || null : session.notes,
            updatedByUid: input.actorUid,
            updatedAt: new Date(),
          })
          .where(eq(attendanceSessions.id, session.id));

        await tx
          .update(attendance)
          .set({
            attendanceDate: input.newDate,
            markedByUid: input.actorUid,
            updatedAt: new Date(),
          })
          .where(eq(attendance.sessionId, session.id));
      } else {
        await tx
          .update(attendanceSessions)
          .set({
            notes: input.notes !== undefined ? input.notes?.trim() || null : session.notes,
            updatedByUid: input.actorUid,
            updatedAt: new Date(),
          })
          .where(eq(attendanceSessions.id, session.id));
      }

      if (input.records && input.records.length > 0) {
        for (const r of input.records) {
          if (r.status !== 'Present' && r.status !== 'Absent') {
            throw new ValidationError(`Invalid attendance status "${r.status}".`);
          }
          await tx
            .insert(attendance)
            .values({
              sessionId: session.id,
              studentId: r.studentId,
              subjectId: session.subjectId,
              streamId: session.streamId,
              attendanceDate: effectiveDate,
              status: r.status,
              markedByUid: input.actorUid,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [
                attendance.studentId,
                attendance.subjectId,
                attendance.attendanceDate,
              ],
              set: {
                sessionId: session.id,
                status: r.status,
                markedByUid: input.actorUid,
                updatedAt: new Date(),
              },
            });
        }
      }

      const [updated] = await tx
        .select()
        .from(attendanceSessions)
        .where(eq(attendanceSessions.id, session.id));
      return updated;
    });
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      error instanceof ConflictError ||
      error instanceof ValidationError
    ) {
      throw error;
    }
    console.error('Database updateAttendanceSession failed:', error);
    throw new Error('Unable to update attendance session.', { cause: error });
  }
}

export async function deleteAttendanceSession(sessionId: number) {
  try {
    const deleted = await db
      .delete(attendanceSessions)
      .where(eq(attendanceSessions.id, sessionId))
      .returning();
    if (!deleted.length) {
      throw new NotFoundError('Attendance session not found.');
    }
    return deleted[0];
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database deleteAttendanceSession failed:', error);
    throw new Error('Unable to delete attendance session.', { cause: error });
  }
}

export async function getSessionsWithStats(filters?: {
  date?: string;
  startDate?: string;
  endDate?: string;
  streamId?: number;
  subjectId?: number;
  limit?: number;
}) {
  try {
    const conditions = [];
    if (filters?.date) {
      conditions.push(eq(attendanceSessions.sessionDate, filters.date));
    }
    if (filters?.startDate) {
      conditions.push(gte(attendanceSessions.sessionDate, filters.startDate));
    }
    if (filters?.endDate) {
      conditions.push(lte(attendanceSessions.sessionDate, filters.endDate));
    }
    if (filters?.streamId) {
      conditions.push(eq(attendanceSessions.streamId, filters.streamId));
    }
    if (filters?.subjectId) {
      conditions.push(eq(attendanceSessions.subjectId, filters.subjectId));
    }

    const sessionRows = await db
      .select({
        id: attendanceSessions.id,
        streamId: attendanceSessions.streamId,
        streamSlug: streams.slug,
        streamName: streams.name,
        subjectId: attendanceSessions.subjectId,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        sessionDate: attendanceSessions.sessionDate,
        notes: attendanceSessions.notes,
        updatedAt: attendanceSessions.updatedAt,
      })
      .from(attendanceSessions)
      .innerJoin(streams, eq(attendanceSessions.streamId, streams.id))
      .innerJoin(subjects, eq(attendanceSessions.subjectId, subjects.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(attendanceSessions.sessionDate), desc(attendanceSessions.updatedAt))
      .limit(filters?.limit ?? 200);

    if (!sessionRows.length) return [];

    const sessionIds = sessionRows.map((s) => s.id);
    const records = await db
      .select({
        id: attendance.id,
        sessionId: attendance.sessionId,
        studentId: attendance.studentId,
        studentName: students.fullName,
        rollNumber: students.rollNumber,
        status: attendance.status,
        attendanceDate: attendance.attendanceDate,
      })
      .from(attendance)
      .innerJoin(students, eq(attendance.studentId, students.id))
      .where(
        sql`${attendance.sessionId} IN (${sql.join(
          sessionIds.map((id) => sql`${id}`),
          sql`, `
        )})`
      )
      .orderBy(asc(students.sortOrder), asc(students.id));

    const recordsBySession = new Map<number, typeof records>();
    for (const rec of records) {
      const list = recordsBySession.get(rec.sessionId) || [];
      list.push(rec);
      recordsBySession.set(rec.sessionId, list);
    }

    return sessionRows.map((s) => {
      const recs = recordsBySession.get(s.id) || [];
      const presentCount = recs.filter((r) => r.status === 'Present').length;
      const absentCount = recs.filter((r) => r.status === 'Absent').length;
      const totalCount = recs.length;
      const percentage =
        totalCount > 0 ? Math.round((presentCount / totalCount) * 1000) / 10 : 0;

      return {
        ...s,
        presentCount,
        absentCount,
        totalCount,
        percentage,
        records: recs,
      };
    });
  } catch (error) {
    console.error('Database getSessionsWithStats failed:', error);
    throw new Error('Unable to load attendance history.', { cause: error });
  }
}

export async function getDashboardSummary(todayDate: string) {
  try {
    const allStreams = await getStreams();
    const allStudents = await getStudents({ includeInactive: false });
    const allSubjects = await getSubjects({ includeInactive: false });

    const todayRecords = await db
      .select({
        streamId: attendance.streamId,
        status: attendance.status,
      })
      .from(attendance)
      .where(eq(attendance.attendanceDate, todayDate));

    const allTimeCounts = await db
      .select({
        status: attendance.status,
        count: sql<number>`count(*)::int`,
      })
      .from(attendance)
      .groupBy(attendance.status);

    const todayPresent = todayRecords.filter((r) => r.status === 'Present').length;
    const todayAbsent = todayRecords.filter((r) => r.status === 'Absent').length;
    const todayTotal = todayPresent + todayAbsent;
    const todayPercentage =
      todayTotal > 0 ? Math.round((todayPresent / todayTotal) * 1000) / 10 : 0;

    const overallPresent =
      allTimeCounts.find((c) => c.status === 'Present')?.count ?? 0;
    const overallAbsent =
      allTimeCounts.find((c) => c.status === 'Absent')?.count ?? 0;
    const overallTotal = overallPresent + overallAbsent;
    const overallPercentage =
      overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 1000) / 10 : 0;

    const streamSummaries = allStreams.map((stream) => {
      const streamStudents = allStudents.filter((st) => st.streamId === stream.id);
      const streamToday = todayRecords.filter((r) => r.streamId === stream.id);
      const sPresent = streamToday.filter((r) => r.status === 'Present').length;
      const sAbsent = streamToday.filter((r) => r.status === 'Absent').length;
      const sTotal = sPresent + sAbsent;
      return {
        id: stream.id,
        slug: stream.slug,
        name: stream.name,
        studentCount: streamStudents.length,
        todayPresent: sPresent,
        todayAbsent: sAbsent,
        todayPercentage:
          sTotal > 0 ? Math.round((sPresent / sTotal) * 1000) / 10 : 0,
      };
    });

    const recentSessions = await getSessionsWithStats({ limit: 8 });

    const studentStatsRows = await db
      .select({
        studentId: attendance.studentId,
        presentCount: sql<number>`count(*) filter (where ${attendance.status} = 'Present')::int`,
        absentCount: sql<number>`count(*) filter (where ${attendance.status} = 'Absent')::int`,
      })
      .from(attendance)
      .groupBy(attendance.studentId);

    const studentStatsMap = new Map(
      studentStatsRows.map((row) => [
        row.studentId,
        { presentCount: row.presentCount, absentCount: row.absentCount },
      ])
    );

    const studentAttendanceSummary = allStudents.map((st) => {
      const counts = studentStatsMap.get(st.id) || {
        presentCount: 0,
        absentCount: 0,
      };
      const total = counts.presentCount + counts.absentCount;
      return {
        studentId: st.id,
        fullName: st.fullName,
        rollNumber: st.rollNumber,
        streamSlug: st.streamSlug,
        streamName: st.streamName,
        presentCount: counts.presentCount,
        absentCount: counts.absentCount,
        totalClasses: total,
        percentage:
          total > 0 ? Math.round((counts.presentCount / total) * 1000) / 10 : 0,
      };
    });

    return {
      todayDate,
      totalStudents: allStudents.length,
      totalSubjects: allSubjects.length,
      todayPresent,
      todayAbsent,
      todayPercentage,
      overallPresent,
      overallAbsent,
      overallPercentage,
      streamSummaries,
      recentSessions,
      studentAttendanceSummary,
    };
  } catch (error) {
    console.error('Database getDashboardSummary failed:', error);
    throw new Error('Unable to load dashboard summary.', { cause: error });
  }
}

export async function getCalendarMonth(yearMonth: string) {
  try {
    if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
      throw new ValidationError('Invalid month format. Expected YYYY-MM.');
    }
    const startDate = `${yearMonth}-01`;
    const endDate = `${yearMonth}-31`;

    const sessions = await getSessionsWithStats({
      startDate,
      endDate,
      limit: 500,
    });

    const daysMap = new Map<
      string,
      {
        date: string;
        sessionCount: number;
        presentCount: number;
        absentCount: number;
        totalCount: number;
        percentage: number;
        sessions: typeof sessions;
      }
    >();

    for (const s of sessions) {
      const existing = daysMap.get(s.sessionDate) || {
        date: s.sessionDate,
        sessionCount: 0,
        presentCount: 0,
        absentCount: 0,
        totalCount: 0,
        percentage: 0,
        sessions: [],
      };
      existing.sessionCount += 1;
      existing.presentCount += s.presentCount;
      existing.absentCount += s.absentCount;
      existing.totalCount += s.totalCount;
      existing.sessions.push(s);
      existing.percentage =
        existing.totalCount > 0
          ? Math.round((existing.presentCount / existing.totalCount) * 1000) / 10
          : 0;
      daysMap.set(s.sessionDate, existing);
    }

    return {
      month: yearMonth,
      days: Array.from(daysMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    };
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    console.error('Database getCalendarMonth failed:', error);
    throw new Error('Unable to load calendar attendance data.', { cause: error });
  }
}

export async function getExportPayload(params: {
  date: string;
  streamId: number;
  subjectId?: number | null;
}) {
  try {
    const [streamRow] = await db
      .select()
      .from(streams)
      .where(eq(streams.id, params.streamId));
    if (!streamRow) {
      throw new NotFoundError('Stream not found.');
    }

    const streamStudents = await db
      .select()
      .from(students)
      .where(and(eq(students.streamId, params.streamId), eq(students.isActive, true)))
      .orderBy(asc(students.sortOrder), asc(students.id));

    if (params.subjectId) {
      const [subjectRow] = await db
        .select()
        .from(subjects)
        .where(eq(subjects.id, params.subjectId));
      if (!subjectRow) {
        throw new NotFoundError('Subject not found.');
      }

      const records = await db
        .select()
        .from(attendance)
        .where(
          and(
            eq(attendance.streamId, params.streamId),
            eq(attendance.subjectId, params.subjectId),
            eq(attendance.attendanceDate, params.date)
          )
        );

      const recMap = new Map(records.map((r) => [r.studentId, r.status]));
      const rows = streamStudents.map((st, idx) => ({
        index: idx + 1,
        studentId: st.id,
        rollNumber: st.rollNumber || `#${idx + 1}`,
        fullName: st.fullName,
        status: recMap.get(st.id) || 'Unmarked',
      }));

      const presentCount = rows.filter((r) => r.status === 'Present').length;
      const absentCount = rows.filter((r) => r.status === 'Absent').length;
      const markedCount = presentCount + absentCount;
      const percentage =
        markedCount > 0 ? Math.round((presentCount / markedCount) * 1000) / 10 : 0;

      return {
        mode: 'subject' as const,
        title: 'SMART SCHOOL ATTENDANCE REGISTER',
        streamName: streamRow.name,
        subjectName: `${subjectRow.name} (${subjectRow.code})`,
        date: params.date,
        totalStudents: rows.length,
        presentCount,
        absentCount,
        percentage,
        rows,
      };
    }

    // Full stream summary on date across all subjects recorded on that date
    const streamSubjects = await getSubjects({ streamSlug: streamRow.slug });
    const dayRecords = await db
      .select({
        studentId: attendance.studentId,
        subjectId: attendance.subjectId,
        status: attendance.status,
      })
      .from(attendance)
      .where(
        and(
          eq(attendance.streamId, params.streamId),
          eq(attendance.attendanceDate, params.date)
        )
      );

    const recordedSubjectIds = new Set(dayRecords.map((r) => r.subjectId));
    const activeSubjects = streamSubjects.filter((sub) =>
      recordedSubjectIds.has(sub.id)
    );
    const subjectsToShow = activeSubjects.length ? activeSubjects : streamSubjects;

    const statusLookup = new Map<string, string>();
    for (const r of dayRecords) {
      statusLookup.set(`${r.studentId}:${r.subjectId}`, r.status);
    }

    let totalPresentMarks = 0;
    let totalAbsentMarks = 0;

    const rows = streamStudents.map((st, idx) => {
      const subjectStatuses = subjectsToShow.map((sub) => {
        const stVal = statusLookup.get(`${st.id}:${sub.id}`) || '—';
        if (stVal === 'Present') totalPresentMarks += 1;
        if (stVal === 'Absent') totalAbsentMarks += 1;
        return {
          subjectId: sub.id,
          code: sub.code,
          name: sub.name,
          status: stVal,
        };
      });

      const studentPresent = subjectStatuses.filter(
        (s) => s.status === 'Present'
      ).length;
      const studentAbsent = subjectStatuses.filter(
        (s) => s.status === 'Absent'
      ).length;

      const overallStatus =
        studentPresent === 0 && studentAbsent === 0
          ? 'Unmarked'
          : studentAbsent === 0
            ? 'Present'
            : studentPresent === 0
              ? 'Absent'
              : `${studentPresent}/${studentPresent + studentAbsent} Present`;

      return {
        index: idx + 1,
        studentId: st.id,
        rollNumber: st.rollNumber || `#${idx + 1}`,
        fullName: st.fullName,
        status: overallStatus,
        subjectStatuses,
      };
    });

    const totalMarks = totalPresentMarks + totalAbsentMarks;
    const percentage =
      totalMarks > 0
        ? Math.round((totalPresentMarks / totalMarks) * 1000) / 10
        : 0;

    return {
      mode: 'stream' as const,
      title: 'SMART SCHOOL ATTENDANCE REGISTER',
      streamName: streamRow.name,
      subjectName:
        activeSubjects.length > 0
          ? `All Recorded Subjects (${activeSubjects.map((s) => s.code).join(', ')})`
          : 'Stream Attendance Summary',
      date: params.date,
      totalStudents: rows.length,
      presentCount: totalPresentMarks,
      absentCount: totalAbsentMarks,
      percentage,
      subjects: subjectsToShow.map((s) => ({ id: s.id, code: s.code, name: s.name })),
      rows,
    };
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Database getExportPayload failed:', error);
    throw new Error('Unable to generate attendance export data.', { cause: error });
  }
}
