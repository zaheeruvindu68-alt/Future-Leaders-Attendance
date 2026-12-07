import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('viewer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const streams = pgTable('streams', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  streamId: integer('stream_id')
    .references(() => streams.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  rollNumber: text('roll_number'),
  email: text('email'),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  streamScope: text('stream_scope').notNull().default('both'), // 'commerce' | 'science' | 'both'
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceSessions = pgTable(
  'attendance_sessions',
  {
    id: serial('id').primaryKey(),
    streamId: integer('stream_id')
      .references(() => streams.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    sessionDate: text('session_date').notNull(), // YYYY-MM-DD
    notes: text('notes'),
    createdByUid: text('created_by_uid'),
    updatedByUid: text('updated_by_uid'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_sessions_stream_subject_date_idx').on(
      table.streamId,
      table.subjectId,
      table.sessionDate
    ),
  ]
);

export const attendance = pgTable(
  'attendance',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => attendanceSessions.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    streamId: integer('stream_id')
      .references(() => streams.id, { onDelete: 'cascade' })
      .notNull(),
    attendanceDate: text('attendance_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull(), // 'Present' | 'Absent'
    markedByUid: text('marked_by_uid'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_student_subject_date_idx').on(
      table.studentId,
      table.subjectId,
      table.attendanceDate
    ),
  ]
);

export const streamsRelations = relations(streams, ({ many }) => ({
  students: many(students),
  sessions: many(attendanceSessions),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  stream: one(streams, {
    fields: [students.streamId],
    references: [streams.id],
  }),
  attendanceRecords: many(attendance),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  sessions: many(attendanceSessions),
  attendanceRecords: many(attendance),
}));

export const attendanceSessionsRelations = relations(
  attendanceSessions,
  ({ one, many }) => ({
    stream: one(streams, {
      fields: [attendanceSessions.streamId],
      references: [streams.id],
    }),
    subject: one(subjects, {
      fields: [attendanceSessions.subjectId],
      references: [subjects.id],
    }),
    records: many(attendance),
  })
);

export const attendanceRelations = relations(attendance, ({ one }) => ({
  session: one(attendanceSessions, {
    fields: [attendance.sessionId],
    references: [attendanceSessions.id],
  }),
  student: one(students, {
    fields: [attendance.studentId],
    references: [students.id],
  }),
  subject: one(subjects, {
    fields: [attendance.subjectId],
    references: [subjects.id],
  }),
  stream: one(streams, {
    fields: [attendance.streamId],
    references: [streams.id],
  }),
}));
