import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCheck,
  Edit3,
  Save,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  AttendanceStatus,
  SessionRosterResponse,
  StreamItem,
  SubjectItem,
} from '../types/attendance.ts';

interface MarkAttendanceViewProps {
  isAdmin: boolean;
  initialStreamSlug?: string;
  initialSubjectId?: number;
  initialDate?: string;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function MarkAttendanceView({
  isAdmin,
  initialStreamSlug,
  initialSubjectId,
  initialDate,
  onNotify,
}: MarkAttendanceViewProps) {
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedStreamId, setSelectedStreamId] = useState<number | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(
    initialSubjectId ?? null
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate || new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [rosterData, setRosterData] = useState<SessionRosterResponse | null>(null);
  const [statuses, setStatuses] = useState<Record<number, AttendanceStatus>>({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, setSaving] = useState(false);

  // Date migration modal state for an existing session
  const [changeDateOpen, setChangeDateOpen] = useState(false);
  const [targetNewDate, setTargetNewDate] = useState('');
  const [changingDate, setChangingDate] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<StreamItem[]>('/api/streams'),
      apiRequest<SubjectItem[]>('/api/subjects'),
    ])
      .then(([streamRows, subjectRows]) => {
        setStreams(streamRows);
        setSubjects(subjectRows);
        const preferredStream =
          streamRows.find((s) => s.slug === initialStreamSlug) || streamRows[0];
        if (preferredStream) {
          setSelectedStreamId(preferredStream.id);
        }
      })
      .catch((err) => {
        onNotify(
          err instanceof Error ? err.message : 'Failed to load streams and subjects.',
          'error'
        );
      });
  }, [initialStreamSlug, onNotify]);

  const currentStream = streams.find((s) => s.id === selectedStreamId) || null;
  const availableSubjects = subjects.filter(
    (sub) =>
      sub.isActive &&
      currentStream &&
      (sub.streamScope === 'both' || sub.streamScope === currentStream.slug)
  );

  // Ensure selectedSubjectId always belongs to the active stream
  useEffect(() => {
    if (!currentStream) return;
    const valid = availableSubjects.some((s) => s.id === selectedSubjectId);
    if (!valid && availableSubjects.length > 0) {
      setSelectedSubjectId(availableSubjects[0].id);
    }
  }, [currentStream, availableSubjects, selectedSubjectId]);

  const loadRoster = useCallback(async () => {
    if (!selectedStreamId || !selectedSubjectId || !selectedDate) return;
    setLoadingRoster(true);
    try {
      const data = await apiRequest<SessionRosterResponse>(
        `/api/sessions/roster?streamId=${selectedStreamId}&subjectId=${selectedSubjectId}&date=${selectedDate}`
      );
      setRosterData(data);
      setNotes(data.session?.notes || '');

      const nextMap: Record<number, AttendanceStatus> = {};
      for (const row of data.roster) {
        nextMap[row.studentId] = row.status ?? 'Present';
      }
      setStatuses(nextMap);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to load student roster.',
        'error'
      );
    } finally {
      setLoadingRoster(false);
    }
  }, [selectedStreamId, selectedSubjectId, selectedDate, onNotify]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Administrator Access Required
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Only the authorized school administrator can mark or edit attendance
          sessions. You can view attendance history, stream rosters, and calendar
          reports in read-only mode.
        </p>
      </div>
    );
  }

  const handleSetStatus = (studentId: number, status: AttendanceStatus) => {
    setStatuses((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    if (!rosterData) return;
    const next: Record<number, AttendanceStatus> = {};
    for (const row of rosterData.roster) {
      next[row.studentId] = status;
    }
    setStatuses(next);
  };

  const handleSave = async () => {
    if (!selectedStreamId || !selectedSubjectId || !rosterData) return;
    setSaving(true);
    try {
      const records = rosterData.roster.map((r) => ({
        studentId: r.studentId,
        status: statuses[r.studentId] || 'Present',
      }));
      await apiRequest('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          streamId: selectedStreamId,
          subjectId: selectedSubjectId,
          sessionDate: selectedDate,
          notes,
          records,
        }),
      });
      onNotify(
        rosterData.session
          ? `Updated attendance for ${rosterData.subject.name} on ${selectedDate}.`
          : `Saved attendance for ${rosterData.subject.name} on ${selectedDate}.`,
        'success'
      );
      await loadRoster();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save attendance.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleMoveSessionDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterData?.session || !targetNewDate) return;
    setChangingDate(true);
    try {
      await apiRequest(`/api/sessions/${rosterData.session.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sessionDate: targetNewDate,
        }),
      });
      setChangeDateOpen(false);
      setSelectedDate(targetNewDate);
      onNotify(`Session date changed to ${targetNewDate} and records updated.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to change session date.',
        'error'
      );
    } finally {
      setChangingDate(false);
    }
  };

  const totalCount = rosterData?.roster.length ?? 0;
  const presentCount =
    rosterData?.roster.filter((r) => statuses[r.studentId] === 'Present').length ?? 0;
  const absentCount =
    rosterData?.roster.filter((r) => statuses[r.studentId] === 'Absent').length ?? 0;
  const percentage = totalCount > 0 ? (presentCount / totalCount) * 100 : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Mark &amp; Edit Attendance
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Select a stream, subject, and any date to record new attendance or update
          previous sessions.
        </p>
      </div>

      {/* Session Selector Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 md:grid-cols-3">
          {/* Stream Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Academic Stream
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {streams.map((stream) => (
                <button
                  key={stream.id}
                  type="button"
                  onClick={() => setSelectedStreamId(stream.id)}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    selectedStreamId === stream.id
                      ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {stream.name}
                </button>
              ))}
            </div>
          </div>

          {/* Subject Selector */}
          <div>
            <label
              htmlFor="attendance-subject"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Subject
            </label>
            <select
              id="attendance-subject"
              value={selectedSubjectId ?? ''}
              onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {availableSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          {/* Unrestricted Date Picker */}
          <div>
            <label
              htmlFor="attendance-date"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Session Date (Any Date Allowed)
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="attendance-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Session Status & Notes */}
        <div className="mt-4 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {rosterData?.session ? (
              <>
                <span className="font-semibold text-violet-700 dark:text-violet-400">
                  Existing Session Loaded
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  Changes will update saved records without duplicates
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTargetNewDate(selectedDate);
                    setChangeDateOpen(true);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Change Session Date</span>
                </button>
              </>
            ) : (
              <span className="text-slate-600 dark:text-slate-400">
                New Session · Defaults ready to mark and save
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleMarkAll('Present')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>All Present</span>
            </button>
            <button
              type="button"
              onClick={() => handleMarkAll('Absent')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>All Absent</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Counter Bar */}
      <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Present
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {presentCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Absent
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {absentCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Attendance %
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-600 tabular-nums dark:text-blue-400">
            {percentage.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Roster Marking Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loadingRoster ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading stream students...
          </div>
        ) : !rosterData || rosterData.roster.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No active students found in this stream.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rosterData.roster.map((student, idx) => {
              const currentStatus = statuses[student.studentId] || 'Present';
              const isPresent = currentStatus === 'Present';
              return (
                <div
                  key={student.studentId}
                  className={`flex flex-col justify-between gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center ${
                    isPresent
                      ? 'bg-emerald-50/25 dark:bg-emerald-950/10'
                      : 'bg-rose-50/35 dark:bg-rose-950/15'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="w-7 font-mono text-xs font-medium text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {student.fullName}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {student.rollNumber || 'No Roll No.'} ·{' '}
                        <span
                          className={
                            isPresent
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-semibold text-rose-700 dark:text-rose-400'
                          }
                        >
                          {currentStatus}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:w-64">
                    <button
                      type="button"
                      onClick={() => handleSetStatus(student.studentId, 'Present')}
                      className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold transition-all ${
                        isPresent
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                      <span>PRESENT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetStatus(student.studentId, 'Absent')}
                      className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold transition-all ${
                        !isPresent
                          ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-rose-400 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <X className="h-4 w-4" />
                      <span>ABSENT</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Session Notes & Save Action */}
        <div className="flex flex-col justify-between gap-4 border-t border-slate-200 bg-slate-50/70 p-5 sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex-1">
            <label
              htmlFor="session-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Session Notes (Optional)
            </label>
            <input
              id="session-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Morning period, Chapter 4 lab review..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loadingRoster || !rosterData?.roster.length}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>
              {saving
                ? 'Saving...'
                : rosterData?.session
                  ? 'Update Attendance'
                  : 'Save Attendance'}
            </span>
          </button>
        </div>
      </div>

      {/* Change Date Modal */}
      {changeDateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleMoveSessionDate}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Change Session Date
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Move this {rosterData?.stream.name} · {rosterData?.subject.name} session
              from <span className="font-mono font-semibold">{selectedDate}</span> to a
              new date. All student records in this session will be updated.
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New Session Date
              </label>
              <input
                type="date"
                value={targetNewDate}
                onChange={(e) => setTargetNewDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setChangeDateOpen(false)}
                disabled={changingDate}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={changingDate || !targetNewDate || targetNewDate === selectedDate}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {changingDate ? 'Updating...' : 'Apply New Date'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
