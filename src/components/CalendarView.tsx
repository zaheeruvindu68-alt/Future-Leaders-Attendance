import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Edit3,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  CalendarDaySummary,
  CalendarMonthResponse,
} from '../types/attendance.ts';

interface CalendarViewProps {
  isAdmin: boolean;
  onEditSession: (params: {
    streamSlug: string;
    subjectId: number;
    date: string;
  }) => void;
  onMarkDate: (date: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  isAdmin,
  onEditSession,
  onMarkDate,
  onNotify,
}: CalendarViewProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [monthStr, setMonthStr] = useState(() => todayStr.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [days, setDays] = useState<CalendarDaySummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<CalendarMonthResponse>(
        `/api/calendar?month=${monthStr}`
      );
      setDays(data.days);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load calendar data.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [monthStr, onNotify]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const [yearNum, monthNum] = monthStr.split('-').map(Number);
  const firstDayOfMonth = new Date(yearNum, monthNum - 1, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

  const shiftMonth = (delta: number) => {
    const dt = new Date(yearNum, monthNum - 1 + delta, 1);
    const next = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    setMonthStr(next);
  };

  const dayMap = new Map(days.map((d) => [d.date, d]));
  const selectedDayData = dayMap.get(selectedDate) || null;

  const monthLabel = firstDayOfMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const cells: Array<{ dayNum: number | null; dateStr: string | null }> = [];
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ dayNum: null, dateStr: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${monthStr}-${String(d).padStart(2, '0')}`;
    cells.push({ dayNum: d, dateStr });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Attendance Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse daily sessions by calendar date and inspect or edit historical
            registers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-40 text-center font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMonthStr(todayStr.slice(0, 7));
              setSelectedDate(todayStr);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2">
                {w}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="py-20 text-center text-sm text-slate-500">
              Loading month...
            </div>
          ) : (
            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {cells.map((cell, idx) => {
                if (!cell.dayNum || !cell.dateStr) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-lg" />;
                }

                const summary = dayMap.get(cell.dateStr);
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className={`flex h-20 flex-col justify-between rounded-lg border p-2 text-left transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          isToday
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {summary && (
                        <span className="font-mono text-[11px] font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {summary.percentage.toFixed(0)}%
                        </span>
                      )}
                    </div>

                    {summary ? (
                      <div className="space-y-0.5">
                        <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {summary.sessionCount}{' '}
                          {summary.sessionCount === 1 ? 'session' : 'sessions'}
                        </p>
                        <div className="h-1 w-full overflow-hidden rounded-sm bg-rose-200 dark:bg-rose-950">
                          <div
                            className="h-full bg-emerald-600 dark:bg-emerald-500"
                            style={{ width: `${summary.percentage}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 dark:text-slate-600">
                        —
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Date Details Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-blue-600 uppercase dark:text-blue-400">
                Selected Date
              </p>
              <h2 className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {selectedDate}
              </h2>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onMarkDate(selectedDate)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Mark</span>
              </button>
            )}
          </div>

          {!selectedDayData ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No sessions recorded on {selectedDate}.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onMarkDate(selectedDate)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Mark Attendance for {selectedDate}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Present Marks
                  </p>
                  <p className="font-mono text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {selectedDayData.presentCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Absent Marks
                  </p>
                  <p className="font-mono text-lg font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {selectedDayData.absentCount}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayData.sessions.map((session) => (
                  <div key={session.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {session.subjectName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {session.streamName} ·{' '}
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {session.presentCount}P
                          </span>{' '}
                          /{' '}
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            {session.absentCount}A
                          </span>{' '}
                          · {session.percentage.toFixed(0)}%
                        </p>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            onEditSession({
                              streamSlug: session.streamSlug,
                              subjectId: session.subjectId,
                              date: session.sessionDate,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:border-slate-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
