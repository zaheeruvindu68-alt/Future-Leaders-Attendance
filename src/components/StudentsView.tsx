import React, { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  DashboardSummary,
  NavPage,
  StreamItem,
  StudentItem,
} from '../types/attendance.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface StudentsViewProps {
  streamSlug: 'commerce' | 'science';
  isAdmin: boolean;
  onNavigate: (page: NavPage, params?: { streamSlug?: string }) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function StudentsView({
  streamSlug,
  isAdmin,
  onNavigate,
  onNotify,
}: StudentsViewProps) {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [statsMap, setStatsMap] = useState<
    Map<number, { presentCount: number; absentCount: number; percentage: number }>
  >(new Map());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [targetStreamId, setTargetStreamId] = useState<number>(1);
  const [saving, setSaving] = useState(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<StudentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [studentRows, streamRows, dash] = await Promise.all([
        apiRequest<StudentItem[]>(`/api/students?stream=${streamSlug}`),
        apiRequest<StreamItem[]>('/api/streams'),
        apiRequest<DashboardSummary>(`/api/dashboard?date=${today}`),
      ]);
      setStudents(studentRows);
      setStreams(streamRows);
      const map = new Map<
        number,
        { presentCount: number; absentCount: number; percentage: number }
      >();
      for (const s of dash.studentAttendanceSummary) {
        map.set(s.studentId, {
          presentCount: s.presentCount,
          absentCount: s.absentCount,
          percentage: s.percentage,
        });
      }
      setStatsMap(map);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load students.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [streamSlug, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentStream = streams.find((s) => s.slug === streamSlug);

  const openAddModal = () => {
    setEditingStudent(null);
    setFullName('');
    setRollNumber('');
    setEmail('');
    setTargetStreamId(currentStream?.id ?? streams[0]?.id ?? 1);
    setModalOpen(true);
  };

  const openEditModal = (st: StudentItem) => {
    setEditingStudent(st);
    setFullName(st.fullName);
    setRollNumber(st.rollNumber || '');
    setEmail(st.email || '');
    setTargetStreamId(st.streamId);
    setModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      if (editingStudent) {
        await apiRequest(`/api/students/${editingStudent.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: fullName.trim(),
            rollNumber: rollNumber.trim() || null,
            email: email.trim() || null,
            streamId: targetStreamId,
          }),
        });
        onNotify(`Updated student "${fullName.trim()}".`, 'success');
      } else {
        await apiRequest('/api/students', {
          method: 'POST',
          body: JSON.stringify({
            streamId: targetStreamId,
            fullName: fullName.trim(),
            rollNumber: rollNumber.trim() || null,
            email: email.trim() || null,
          }),
        });
        onNotify(`Added student "${fullName.trim()}".`, 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save student.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/students/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      onNotify(`Removed "${deleteTarget.fullName}".`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete student.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = students.filter(
    (s) =>
      !search.trim() ||
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (s.rollNumber || '').toLowerCase().includes(search.toLowerCase())
  );

  const streamLabel = streamSlug === 'commerce' ? 'Commerce' : 'Science';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            Academic Stream Roster · {students.length} Students
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {streamLabel} Students
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('mark-attendance', { streamSlug })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>Mark {streamLabel}</span>
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95"
              >
                <UserPlus className="h-4 w-4" />
                <span>Add Student</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${streamLabel} students by name or roll no...`}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
          Showing {filtered.length} of {students.length}
        </span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading {streamLabel} roster...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No students match your search.
            </p>
            {isAdmin && students.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Student</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3">#</th>
                  <th className="px-6 py-3">Roll No.</th>
                  <th className="px-6 py-3">Student Name</th>
                  <th className="px-6 py-3 text-right">Present</th>
                  <th className="px-6 py-3 text-right">Absent</th>
                  <th className="px-6 py-3 text-right">Attendance %</th>
                  {isAdmin && <th className="px-6 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((st, idx) => {
                  const stat = statsMap.get(st.id) || {
                    presentCount: 0,
                    absentCount: 0,
                    percentage: 0,
                  };
                  const hasClasses = stat.presentCount + stat.absentCount > 0;
                  return (
                    <tr
                      key={st.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs text-slate-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="px-6 py-3.5 font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-400">
                        {st.rollNumber || '—'}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                        {st.fullName}
                        {st.email && (
                          <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                            {st.email}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                        {stat.presentCount}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                        {stat.absentCount}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {hasClasses ? `${stat.percentage.toFixed(1)}%` : '—'}
                      </td>
                      {isAdmin && (
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(st)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                              aria-label={`Edit ${st.fullName}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(st)}
                              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                              aria-label={`Remove ${st.fullName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveStudent}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {editingStudent ? 'Edit Student' : `Add ${streamLabel} Student`}
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Student full name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Stream
                  </label>
                  <select
                    value={targetStreamId}
                    onChange={(e) => setTargetStreamId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {streams.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="Auto if empty"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@school.edu"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingStudent
                    ? 'Save Changes'
                    : 'Add Student'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Student"
        description={`Are you sure you want to remove "${deleteTarget?.fullName}"? Their historical attendance records in this stream will also be removed.`}
        confirmLabel="Remove Student"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
