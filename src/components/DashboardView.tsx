import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { DashboardSummary, NavPage } from '../types/attendance.ts';

interface DashboardViewProps {
  isAdmin: boolean;
  onNavigate: (page: NavPage, params?: { streamSlug?: string; date?: string }) => void;
}

export function DashboardView({ isAdmin, onNavigate }: DashboardViewProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [streamFilter, setStreamFilter] = useState<'all' | 'commerce' | 'science'>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<DashboardSummary>(`/api/dashboard?date=${todayStr}`)
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [todayStr]);

  const formattedToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
        {error || 'Dashboard data is unavailable.'}
      </div>
    );
  }

  const hasTodayActivity = summary.todayPresent + summary.todayAbsent > 0;
  const displayPresent = hasTodayActivity ? summary.todayPresent : summary.overallPresent;
  const displayAbsent = hasTodayActivity ? summary.todayAbsent : summary.overallAbsent;
  const displayPercentage = hasTodayActivity
    ? summary.todayPercentage
    : summary.overallPercentage;

  const filteredStudents = summary.studentAttendanceSummary.filter((st) => {
    const matchesStream = streamFilter === 'all' || st.streamSlug === streamFilter;
    const matchesSearch =
      !search.trim() ||
      st.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (st.rollNumber || '').toLowerCase().includes(search.toLowerCase());
    return matchesStream && matchesSearch;
  });

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formattedToday} · {summary.totalSubjects} Active Subjects
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Attendance Overview
          </h1>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('mark-attendance')}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Mark Attendance</span>
          </button>
        )}
      </div>

      {/* 4 KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold tracking-wide uppercase">
              Total Students
            </span>
            <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
            {summary.totalStudents}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {summary.streamSummaries.map((s) => `${s.name}: ${s.studentCount}`).join(' · ')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
            <span className="text-xs font-semibold tracking-wide uppercase">
              {hasTodayActivity ? 'Present Today' : 'Total Present'}
            </span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {displayPresent}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {hasTodayActivity
              ? `All-time present: ${summary.overallPresent}`
              : 'Across all recorded sessions'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-rose-700 dark:text-rose-400">
            <span className="text-xs font-semibold tracking-wide uppercase">
              {hasTodayActivity ? 'Absent Today' : 'Total Absent'}
            </span>
            <XCircle className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {displayAbsent}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {hasTodayActivity
              ? `All-time absent: ${summary.overallAbsent}`
              : 'Across all recorded sessions'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-violet-700 dark:text-violet-400">
            <span className="text-xs font-semibold tracking-wide uppercase">
              {hasTodayActivity ? "Today's Rate" : 'Attendance Rate'}
            </span>
            <CalendarDays className="h-4 w-4" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-blue-600 tabular-nums dark:text-blue-400">
            {displayPercentage.toFixed(1)}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {hasTodayActivity
              ? `Overall rate: ${summary.overallPercentage.toFixed(1)}%`
              : `${summary.todayDate} · Ready to mark`}
          </p>
        </div>
      </div>

      {/* Quick Access to Commerce and Science Streams */}
      <div className="grid gap-4 md:grid-cols-2">
        {summary.streamSummaries.map((stream) => {
          const isCommerce = stream.slug === 'commerce';
          return (
            <div
              key={stream.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-blue-600 uppercase dark:text-blue-400">
                    Academic Stream
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                    {stream.name} Stream
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {stream.studentCount} enrolled students · Today:{' '}
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {stream.todayPresent} Present
                    </span>{' '}
                    /{' '}
                    <span className="font-medium text-rose-600 dark:text-rose-400">
                      {stream.todayAbsent} Absent
                    </span>
                  </p>
                </div>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {stream.todayPercentage.toFixed(0)}%
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(isCommerce ? 'commerce' : 'science')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span>View {stream.name} Students</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('mark-attendance', { streamSlug: stream.slug })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <span>Mark {stream.name}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Attendance Sessions */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Recent Attendance Records
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest recorded subject sessions across Commerce and Science
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
          >
            <span>Open Full History</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {summary.recentSessions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No attendance sessions have been recorded yet.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isAdmin
                ? 'Start by marking attendance for Commerce or Science students.'
                : 'Attendance records will appear here once the administrator marks a session.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('mark-attendance')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Mark First Session
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Stream</th>
                  <th className="px-6 py-3">Subject</th>
                  <th className="px-6 py-3 text-right">Present</th>
                  <th className="px-6 py-3 text-right">Absent</th>
                  <th className="px-6 py-3 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {summary.recentSessions.map((session) => (
                  <tr
                    key={session.id}
                    onClick={() => onNavigate('history', { date: session.sessionDate })}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-6 py-3.5 font-mono text-xs font-medium text-slate-700 tabular-nums dark:text-slate-300">
                      {session.sessionDate}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                      {session.streamName}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700 dark:text-slate-300">
                      {session.subjectName}{' '}
                      <span className="font-mono text-xs text-slate-400">
                        {session.subjectCode}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {session.presentCount}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                      {session.absentCount}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {session.percentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Attendance Directory */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-6 py-4 md:flex-row md:items-center dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Student Attendance Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cumulative attendance standing per student across recorded sessions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'commerce', 'science'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStreamFilter(tab)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                    streamFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student..."
                className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-6 py-3">Roll No.</th>
                <th className="px-6 py-3">Student Name</th>
                <th className="px-6 py-3">Stream</th>
                <th className="px-6 py-3 text-right">Present</th>
                <th className="px-6 py-3 text-right">Absent</th>
                <th className="px-6 py-3 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredStudents.map((st) => (
                <tr
                  key={st.studentId}
                  className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <td className="px-6 py-3 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {st.rollNumber || '—'}
                  </td>
                  <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {st.fullName}
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {st.streamName}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {st.presentCount}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                    {st.absentCount}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {st.totalClasses > 0 ? `${st.percentage.toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
