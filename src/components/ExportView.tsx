import React, { useCallback, useEffect, useState } from 'react';
import { Check, Download, FileImage, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { downloadRegisterPng } from '../lib/exportPng.ts';
import {
  ExportPayload,
  StreamItem,
  SubjectItem,
} from '../types/attendance.ts';

interface ExportViewProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

type ExportScopeMode = 'subject' | 'commerce' | 'science';

export function ExportView({ onNotify }: ExportViewProps) {
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [scopeMode, setScopeMode] = useState<ExportScopeMode>('subject');
  const [selectedStreamId, setSelectedStreamId] = useState<number | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [payload, setPayload] = useState<ExportPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<StreamItem[]>('/api/streams'),
      apiRequest<SubjectItem[]>('/api/subjects'),
    ])
      .then(([sRows, subRows]) => {
        setStreams(sRows);
        setSubjects(subRows);
        if (sRows.length > 0) setSelectedStreamId(sRows[0].id);
        if (subRows.length > 0) setSelectedSubjectId(subRows[0].id);
      })
      .catch((err) => {
        onNotify(
          err instanceof Error ? err.message : 'Failed to load export options.',
          'error'
        );
      });
  }, [onNotify]);

  const effectiveStream =
    scopeMode === 'commerce'
      ? streams.find((s) => s.slug === 'commerce')
      : scopeMode === 'science'
        ? streams.find((s) => s.slug === 'science')
        : streams.find((s) => s.id === selectedStreamId);

  const availableSubjects = subjects.filter(
    (sub) =>
      sub.isActive &&
      effectiveStream &&
      (sub.streamScope === 'both' || sub.streamScope === effectiveStream.slug)
  );

  useEffect(() => {
    if (scopeMode !== 'subject' || !effectiveStream) return;
    if (!availableSubjects.some((s) => s.id === selectedSubjectId)) {
      if (availableSubjects.length > 0) {
        setSelectedSubjectId(availableSubjects[0].id);
      }
    }
  }, [scopeMode, effectiveStream, availableSubjects, selectedSubjectId]);

  const loadPreview = useCallback(async () => {
    if (!effectiveStream || !selectedDate) return;
    if (scopeMode === 'subject' && !selectedSubjectId) return;

    setLoading(true);
    try {
      const qs = new URLSearchParams({
        date: selectedDate,
        streamId: String(effectiveStream.id),
      });
      if (scopeMode === 'subject' && selectedSubjectId) {
        qs.set('subjectId', String(selectedSubjectId));
      }
      const data = await apiRequest<ExportPayload>(`/api/export?${qs.toString()}`);
      setPayload(data);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load export preview.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [effectiveStream, selectedDate, scopeMode, selectedSubjectId, onNotify]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const handleDownload = () => {
    if (!payload) return;
    try {
      downloadRegisterPng(payload);
      onNotify('High-resolution PNG register exported successfully.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to generate PNG image.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Export Attendance as PNG
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Generate a crisp, print-ready school attendance register sheet for any
            subject or full stream.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!payload || loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          <span>Export as PNG</span>
        </button>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'subject', label: 'Single Subject Register' },
              { id: 'commerce', label: 'Commerce Stream Register' },
              { id: 'science', label: 'Science Stream Register' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setScopeMode(mode.id)}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                scopeMode === mode.id
                  ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {scopeMode === 'subject' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Stream
                </label>
                <select
                  value={selectedStreamId ?? ''}
                  onChange={(e) => setSelectedStreamId(Number(e.target.value))}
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
                  Subject
                </label>
                <select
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
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Live Register Sheet Preview */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Preparing attendance register preview...
        </div>
      ) : !payload ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <FileImage className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
            Select a stream, subject, and date to preview the PNG register.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {/* Preview Register Header */}
          <div className="bg-gradient-to-r from-blue-900 via-blue-600 to-violet-700 p-6 text-white">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold tracking-wider text-blue-200 uppercase">
                  Official Academic Attendance Register
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold">
                  {payload.title}
                </h2>
                <p className="mt-1 text-sm text-indigo-100">
                  Stream: {payload.streamName} · Subject: {payload.subjectName}
                </p>
              </div>
              <div className="rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-left sm:text-right">
                <p className="text-[11px] font-semibold tracking-wider text-blue-100 uppercase">
                  Attendance Date
                </p>
                <p className="font-mono text-base font-bold">{payload.date}</p>
              </div>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 border-b border-slate-200 p-5 sm:grid-cols-4 dark:border-slate-800">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                Total Students
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {payload.totalStudents}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <p className="text-[11px] font-semibold text-emerald-700 uppercase dark:text-emerald-400">
                Total Present
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {payload.presentCount}
              </p>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
              <p className="text-[11px] font-semibold text-rose-700 uppercase dark:text-rose-400">
                Total Absent
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums dark:text-rose-400">
                {payload.absentCount}
              </p>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <p className="text-[11px] font-semibold text-indigo-700 uppercase dark:text-indigo-400">
                Attendance %
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                {payload.percentage.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Preview Register Table */}
          <div className="overflow-x-auto p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  {payload.mode === 'stream' &&
                    payload.subjects.map((sub) => (
                      <th key={sub.id} className="px-3 py-3 text-center font-mono">
                        {sub.code}
                      </th>
                    ))}
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payload.rows.map((row) => (
                  <tr key={row.studentId}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 tabular-nums">
                      {String(row.index).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      {row.rollNumber}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {row.fullName}
                    </td>
                    {payload.mode === 'stream' &&
                      'subjectStatuses' in row &&
                      row.subjectStatuses.map((ss) => (
                        <td
                          key={ss.subjectId}
                          className="px-3 py-3 text-center text-xs font-bold"
                        >
                          {ss.status === 'Present' ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              Present
                            </span>
                          ) : ss.status === 'Absent' ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              Absent
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      ))}
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold ${
                          row.status === 'Present'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                            : row.status === 'Absent'
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {row.status === 'Present' && <Check className="h-3.5 w-3.5" />}
                        {row.status === 'Absent' && <X className="h-3.5 w-3.5" />}
                        <span>{row.status}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
