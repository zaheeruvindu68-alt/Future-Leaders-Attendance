import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { SubjectItem } from '../types/attendance.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface SubjectsViewProps {
  isAdmin: boolean;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function SubjectsView({ isAdmin, onNotify }: SubjectsViewProps) {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'commerce' | 'science' | 'both'>('all');

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [streamScope, setStreamScope] = useState<'commerce' | 'science' | 'both'>('both');
  const [saving, setSaving] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<SubjectItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<SubjectItem[]>('/api/subjects');
      setSubjects(data);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load subjects.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setStreamScope('both');
    setModalOpen(true);
  };

  const openEdit = (sub: SubjectItem) => {
    setEditing(sub);
    setName(sub.name);
    setCode(sub.code);
    setStreamScope(
      sub.streamScope === 'commerce' || sub.streamScope === 'science'
        ? sub.streamScope
        : 'both'
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/subjects/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            code: code.trim().toUpperCase(),
            streamScope,
          }),
        });
        onNotify(`Updated subject "${name.trim()}".`, 'success');
      } else {
        await apiRequest('/api/subjects', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            code: code.trim().toUpperCase(),
            streamScope,
          }),
        });
        onNotify(`Added subject "${name.trim()}".`, 'success');
      }
      setModalOpen(false);
      await loadSubjects();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save subject.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/subjects/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      onNotify(`Deleted subject "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      await loadSubjects();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete subject.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = subjects.filter((s) => {
    if (scopeFilter === 'all') return true;
    if (scopeFilter === 'commerce') return s.streamScope === 'commerce' || s.streamScope === 'both';
    if (scopeFilter === 'science') return s.streamScope === 'science' || s.streamScope === 'both';
    return s.streamScope === 'both';
  });

  const formatScope = (scope: string) => {
    if (scope === 'commerce') return 'Commerce Only';
    if (scope === 'science') return 'Science Only';
    return 'Commerce & Science (Common)';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            Curriculum &amp; Stream Assignments · {subjects.length} Subjects
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Subjects
          </h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>Add Subject</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'All Subjects' },
              { id: 'commerce', label: 'Commerce Curriculum' },
              { id: 'science', label: 'Science Curriculum' },
              { id: 'both', label: 'Common Subjects' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                scopeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subjects Grid */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading subjects...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((sub) => (
            <div
              key={sub.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {sub.code}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                        {sub.name}
                      </h3>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(sub)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                        aria-label={`Edit ${sub.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(sub)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        aria-label={`Delete ${sub.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  Assigned to:{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-200">
                    {formatScope(sub.streamScope)}
                  </span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {editing ? 'Edit Subject' : 'Add Subject'}
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Economics, Physics, Maths"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject Code
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g., ECON, PHYS"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Stream Assignment
                </label>
                <select
                  value={streamScope}
                  onChange={(e) =>
                    setStreamScope(
                      e.target.value as 'commerce' | 'science' | 'both'
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="commerce">Commerce Only</option>
                  <option value="science">Science Only</option>
                  <option value="both">Commerce &amp; Science (Common)</option>
                </select>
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
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Subject'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Subject"
        description={`Deleting "${deleteTarget?.name}" will also remove all attendance sessions recorded for this subject. Continue?`}
        confirmLabel="Delete Subject"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
