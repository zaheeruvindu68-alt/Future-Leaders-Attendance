export interface AppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  role: 'admin' | 'viewer' | string;
}

export interface StreamItem {
  id: number;
  slug: string;
  name: string;
  description: string | null;
}

export interface StudentItem {
  id: number;
  streamId: number;
  streamSlug: string;
  streamName: string;
  fullName: string;
  rollNumber: string | null;
  email: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface SubjectItem {
  id: number;
  name: string;
  code: string;
  streamScope: 'commerce' | 'science' | 'both' | string;
  isActive: boolean;
  sortOrder: number;
}

export type AttendanceStatus = 'Present' | 'Absent';

export interface SessionRosterRow {
  studentId: number;
  fullName: string;
  rollNumber: string | null;
  status: AttendanceStatus | null;
}

export interface SessionRosterResponse {
  session: {
    id: number;
    streamId: number;
    subjectId: number;
    sessionDate: string;
    notes: string | null;
  } | null;
  stream: StreamItem;
  subject: SubjectItem;
  date: string;
  roster: SessionRosterRow[];
}

export interface AttendanceRecordItem {
  id: number;
  sessionId: number;
  studentId: number;
  studentName: string;
  rollNumber: string | null;
  status: AttendanceStatus;
  attendanceDate: string;
}

export interface SessionWithStats {
  id: number;
  streamId: number;
  streamSlug: string;
  streamName: string;
  subjectId: number;
  subjectName: string;
  subjectCode: string;
  sessionDate: string;
  notes: string | null;
  updatedAt: string;
  presentCount: number;
  absentCount: number;
  totalCount: number;
  percentage: number;
  records: AttendanceRecordItem[];
}

export interface DashboardSummary {
  todayDate: string;
  totalStudents: number;
  totalSubjects: number;
  todayPresent: number;
  todayAbsent: number;
  todayPercentage: number;
  overallPresent: number;
  overallAbsent: number;
  overallPercentage: number;
  streamSummaries: Array<{
    id: number;
    slug: string;
    name: string;
    studentCount: number;
    todayPresent: number;
    todayAbsent: number;
    todayPercentage: number;
  }>;
  recentSessions: SessionWithStats[];
  studentAttendanceSummary: Array<{
    studentId: number;
    fullName: string;
    rollNumber: string | null;
    streamSlug: string;
    streamName: string;
    presentCount: number;
    absentCount: number;
    totalClasses: number;
    percentage: number;
  }>;
}

export interface CalendarDaySummary {
  date: string;
  sessionCount: number;
  presentCount: number;
  absentCount: number;
  totalCount: number;
  percentage: number;
  sessions: SessionWithStats[];
}

export interface CalendarMonthResponse {
  month: string;
  days: CalendarDaySummary[];
}

export interface ExportSubjectPayload {
  mode: 'subject';
  title: string;
  streamName: string;
  subjectName: string;
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  percentage: number;
  rows: Array<{
    index: number;
    studentId: number;
    rollNumber: string;
    fullName: string;
    status: string;
  }>;
}

export interface ExportStreamPayload {
  mode: 'stream';
  title: string;
  streamName: string;
  subjectName: string;
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  percentage: number;
  subjects: Array<{ id: number; code: string; name: string }>;
  rows: Array<{
    index: number;
    studentId: number;
    rollNumber: string;
    fullName: string;
    status: string;
    subjectStatuses: Array<{
      subjectId: number;
      code: string;
      name: string;
      status: string;
    }>;
  }>;
}

export type ExportPayload = ExportSubjectPayload | ExportStreamPayload;

export type NavPage =
  | 'dashboard'
  | 'mark-attendance'
  | 'commerce'
  | 'science'
  | 'subjects'
  | 'history'
  | 'calendar'
  | 'export'
  | 'settings'
  | 'auth';
