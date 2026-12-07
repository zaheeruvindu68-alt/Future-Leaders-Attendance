import React, { useCallback, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileImage,
  FlaskConical,
  GraduationCap,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { CalendarView } from './components/CalendarView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ExportView } from './components/ExportView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { MarkAttendanceView } from './components/MarkAttendanceView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { StudentsView } from './components/StudentsView.tsx';
import { SubjectsView } from './components/SubjectsView.tsx';
import { NavPage } from './types/attendance.ts';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

function AppShell() {
  const { appUser, isAdmin, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Cross-page navigation context (e.g. jump to Mark Attendance for a specific session/date)
  const [markStreamSlug, setMarkStreamSlug] = useState<string | undefined>(undefined);
  const [markSubjectId, setMarkSubjectId] = useState<number | undefined>(undefined);
  const [markDate, setMarkDate] = useState<string | undefined>(undefined);
  const [historyDate, setHistoryDate] = useState<string>('');

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now();
      setToast({ id, message, type });
      window.setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 4500);
    },
    []
  );

  const handleNavigate = useCallback(
    (page: NavPage, params?: { streamSlug?: string; date?: string }) => {
      if (page === 'mark-attendance') {
        setMarkStreamSlug(params?.streamSlug);
        setMarkSubjectId(undefined);
        setMarkDate(params?.date);
      } else if (page === 'history') {
        setHistoryDate(params?.date || '');
      }
      setActivePage(page);
      setMobileMenuOpen(false);
    },
    []
  );

  const handleEditSession = useCallback(
    (params: { streamSlug: string; subjectId: number; date: string }) => {
      setMarkStreamSlug(params.streamSlug);
      setMarkSubjectId(params.subjectId);
      setMarkDate(params.date);
      setActivePage('mark-attendance');
      setMobileMenuOpen(false);
    },
    []
  );

  const handleMarkDate = useCallback((date: string) => {
    setMarkStreamSlug(undefined);
    setMarkSubjectId(undefined);
    setMarkDate(date);
    setActivePage('mark-attendance');
    setMobileMenuOpen(false);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
            <GraduationCap className="h-6 w-6" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
            Loading Smart Attendance...
          </p>
        </div>
      </div>
    );
  }

  if (!appUser) {
    return <AuthScreen />;
  }

  const navItems: Array<{
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'mark-attendance',
      label: 'Mark Attendance',
      icon: ClipboardCheck,
      adminOnly: true,
    },
    { id: 'commerce', label: 'Commerce Students', icon: TrendingUp },
    { id: 'science', label: 'Science Students', icon: FlaskConical },
    { id: 'subjects', label: 'Subjects', icon: BookOpen },
    { id: 'history', label: 'Attendance History', icon: History },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'export', label: 'Export Attendance', icon: FileImage },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'auth', label: 'Login / Sign Up', icon: LogIn },
  ];

  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);
  const currentNavLabel =
    navItems.find((n) => n.id === activePage)?.label || 'Dashboard';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div>
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Smart Attendance
          </span>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary Navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-400'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Account Footer */}
      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="mb-3">
          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
            {appUser.displayName || 'Signed-in User'}
          </p>
          <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {appUser.email}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            {isAdmin ? 'Administrator' : 'Student / Viewer'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden font-medium text-slate-400 sm:inline">
                Smart Attendance
              </span>
              <span
                className="hidden text-slate-300 sm:inline dark:text-slate-700"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Toggle light or dark mode"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {isAdmin && activePage !== 'mark-attendance' && (
              <button
                type="button"
                onClick={() => handleNavigate('mark-attendance')}
                className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 sm:inline-flex"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Mark Attendance</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activePage === 'dashboard' && (
                <DashboardView isAdmin={isAdmin} onNavigate={handleNavigate} />
              )}
              {activePage === 'mark-attendance' && (
                <MarkAttendanceView
                  isAdmin={isAdmin}
                  initialStreamSlug={markStreamSlug}
                  initialSubjectId={markSubjectId}
                  initialDate={markDate}
                  onNotify={notify}
                />
              )}
              {activePage === 'commerce' && (
                <StudentsView
                  streamSlug="commerce"
                  isAdmin={isAdmin}
                  onNavigate={handleNavigate}
                  onNotify={notify}
                />
              )}
              {activePage === 'science' && (
                <StudentsView
                  streamSlug="science"
                  isAdmin={isAdmin}
                  onNavigate={handleNavigate}
                  onNotify={notify}
                />
              )}
              {activePage === 'subjects' && (
                <SubjectsView isAdmin={isAdmin} onNotify={notify} />
              )}
              {activePage === 'history' && (
                <HistoryView
                  isAdmin={isAdmin}
                  initialDate={historyDate}
                  onEditSession={handleEditSession}
                  onNavigate={handleNavigate}
                  onNotify={notify}
                />
              )}
              {activePage === 'calendar' && (
                <CalendarView
                  isAdmin={isAdmin}
                  onEditSession={handleEditSession}
                  onMarkDate={handleMarkDate}
                  onNotify={notify}
                />
              )}
              {activePage === 'export' && <ExportView onNotify={notify} />}
              {activePage === 'settings' && (
                <SettingsView onNavigate={handleNavigate} />
              )}
              {activePage === 'auth' && (
                <AuthScreen
                  embedded
                  onSuccess={() => handleNavigate('dashboard')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-900 dark:bg-slate-900 dark:text-emerald-300'
              : 'border-rose-200 bg-white text-rose-800 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
