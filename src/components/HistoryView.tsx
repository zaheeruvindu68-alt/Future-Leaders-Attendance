import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { downloadRegisterPng } from '../lib/exportPng.ts';
import {
  ExportPayload,
  NavPage,
  SessionWithStats,
  StreamItem,
  SubjectItem,
} from '../types/attendance.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface HistoryViewProps {
  isAdmin: boolean;
  initialDate?: string;
  onEditSession: (params: {
    streamSlug: string;
    subjectId: number;
    date: string;
  }) => void;
  onNavigate: (page: NavPage) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function HistoryView({
  isAdmin,
  initialDate = '',
  onEditSession,
  onNavigate,
  onNotify,
}: HistoryViewProps) {
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [sessions, setSessions] = useState<SessionWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterDate, setFilterDate] = useState(initialDate);
  const [filterStreamId, setFilterStreamId] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Change date modal
  const [dateEditSession, setDateEditSession] = useState<SessionWithStats | null>(null);
  const [newSessionDate, setNewSessionDate] = useState('');
  const [updatingDate, setUpdatingDate] = useState(false);

  // Delete session modal
  const [deleteTarget, setDeleteTarget] = useState<SessionWithStats | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<StreamItem[]>('/api/streams'),
      apiRequest<SubjectItem[]>('/api/subjects'),
    ])
      .then(([sRows, subRows]) => {
        setStreams(sRows);
        setSubjects(subRows);
      })
      .catch((err) => {
        onNotify(
          err instanceof Error ? err.message : 'Failed to load filters.',
          'error'
        );
      });
  }, [onNotify]);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterDate) qs.set('date', filterDate);
      if (filterStreamId) qs.set('streamId', filterStreamId);
      if (filterSubjectId) qs.set('subjectId', filterSubjectId);

      const data = await apiRequest<SessionWithStats[]>(
        `/api/sessions${qs.toString() ? `?${qs.toString()}` : ''}`
      );
      setSessions(data);
      if (data.length > 0 && expandedId === null) {
        setExpandedId(data[0].id);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load attendance history.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterStreamId, filterSubjectId, onNotify]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleExportSessionPng = async (session: SessionWithStats) => {
    try {
      const payload = await apiRequest<ExportPayload>(
        `/api/export?date=${session.sessionDate}&streamId=${session.streamId}&subjectId=${session.subjectId}`
      );
      downloadRegisterPng(payload);
      onNotify('Attendance register PNG downloaded.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to export PNG.',
        'error'
      );
    }
  };

  const handleSaveNewDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateEditSession || !newSessionDate) return;
    setUpdatingDate(true);
    try {
      await apiRequest(`/api/sessions/${dateEditSession.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sessionDate: newSessionDate }),
      });
      onNotify(`Session moved to ${newSessionDate}.`, 'success');
      setDateEditSession(null);
      await loadSessions();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to update session date.',
        'error'
      );
    } finally {
      setUpdatingDate(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/sessions/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      onNotify('Attendance session deleted.', 'success');
      setDeleteTarget(null);
      await loadSessions();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete session.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const activeStream = streams.find((s) => String(s.id) === filterStreamId);
  const filteredSubjects = subjects.filter(
    (sub) =>
      !activeStream ||
      sub.streamScope === 'both' ||
      sub.streamScope === activeStream.slug
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Attendance History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Filter saved attendance registers by date, stream, or subject.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('mark-attendance')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <span>Record Attendance</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Date
            </label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Stream
            </label>
            <select
              value={filterStreamId}
              onChange={(e) => {
                setFilterStreamId(e.target.value);
                setFilterSubjectId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">All Streams</option>
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Subject
            </label>
            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">All Subjects</option>
              {filteredSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setFilterDate('');
                setFilterStreamId('');
                setFilterSubjectId('');
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Sessions List */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading attendance history...
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Calendar className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
            No attendance sessions found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing your filters or select a different date.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((session) => {
            const isExpanded = expandedId === session.id;
            return (
              <div
                key={session.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : session.id)}
                    className="flex flex-1 items-center gap-4 text-left"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {session.subjectCode}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                          {session.subjectName}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                          {session.streamName}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
                          {session.sessionDate}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {session.presentCount} Present
                        </span>{' '}
                        ·{' '}
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          {session.absentCount} Absent
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {session.percentage.toFixed(1)}%
                        </span>
                        {session.notes ? ` · ${session.notes}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportSessionPng(session)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PNG</span>
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onEditSession({
                              streamSlug: session.streamSlug,
                              subjectId: session.subjectId,
                              date: session.sessionDate,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit Records</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDateEditSession(session);
                            setNewSessionDate(session.sessionDate);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          <span>Change Date</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(session)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : session.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label={isExpanded ? 'Collapse session' : 'Expand session'}
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                            <th className="px-5 py-2.5">Roll No.</th>
                            <th className="px-5 py-2.5">Student Name</th>
                            <th className="px-5 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {session.records.map((rec) => {
                            const isPresent = rec.status === 'Present';
                            return (
                              <tr key={rec.id}>
                                <td className="px-5 py-2.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                  {rec.rollNumber || '—'}
                                </td>
                                <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                                  {rec.studentName}
                                </td>
                                <td className="px-5 py-2.5 text-right">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${
                                      isPresent
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                                    }`}
                                  >
                                    {isPresent ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : (
                                      <X className="h-3.5 w-3.5" />
                                    )}
                                    <span>{rec.status}</span>
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Change Date Modal */}
      {dateEditSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveNewDate}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Change Attendance Date
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {dateEditSession.streamName} · {dateEditSession.subjectName} (currently{' '}
              <span className="font-mono font-semibold">
                {dateEditSession.sessionDate}
              </span>
              )
            </p>
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New Date
              </label>
              <input
                type="date"
                required
                value={newSessionDate}
                onChange={(e) => setNewSessionDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDateEditSession(null)}
                disabled={updatingDate}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  updatingDate ||
                  !newSessionDate ||
                  newSessionDate === dateEditSession.sessionDate
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {updatingDate ? 'Updating...' : 'Save New Date'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Attendance Session"
        description={`Are you sure you want to delete the ${deleteTarget?.streamName} · ${deleteTarget?.subjectName} session on ${deleteTarget?.sessionDate}?`}
        confirmLabel="Delete Session"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
