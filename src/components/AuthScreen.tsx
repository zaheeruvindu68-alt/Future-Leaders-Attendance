import React, { useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  Lock,
  Mail,
  Moon,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';

interface AuthScreenProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

export function AuthScreen({ embedded = false, onSuccess }: AuthScreenProps) {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    authError,
    clearAuthError,
    appUser,
    isAdmin,
    logout,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setLocalError(null);
    setNotice(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onSuccess?.();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setNotice(null);
    clearAuthError();

    if (!email.trim()) {
      setLocalError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        setNotice('Password reset instructions have been sent to your email.');
      } else if (mode === 'signup') {
        if (!name.trim()) {
          setLocalError('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setLocalError('Password must be at least 6 characters.');
          setSubmitting(false);
          return;
        }
        await registerWithEmail(name, email, password);
        onSuccess?.();
      } else {
        if (!password) {
          setLocalError('Please enter your password.');
          setSubmitting(false);
          return;
        }
        await loginWithEmail(email, password);
        onSuccess?.();
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const errorBanner = localError || authError;

  const authCard = (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {mode === 'signin'
            ? 'Sign in to Smart Attendance'
            : mode === 'signup'
              ? 'Create your account'
              : 'Reset your password'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          {mode === 'signin'
            ? 'Access Commerce and Science attendance registers and history.'
            : mode === 'signup'
              ? 'Students and staff can register to view attendance records.'
              : 'Enter your registered email to receive a reset link.'}
        </p>
      </div>

      {appUser && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/80 p-3.5 text-sm dark:border-blue-900/60 dark:bg-blue-950/40">
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-slate-100">
              Signed in as {appUser.displayName || appUser.email}
            </p>
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              {appUser.email} · {isAdmin ? 'Administrator' : 'Viewer'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Sign Out
          </button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {errorBanner}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}

      {mode !== 'reset' && (
        <>
          <button
            type="button"
            onClick={handleGoogle}
            disabled={submitting}
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs font-medium text-slate-400">or with email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
        </>
      )}

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setLocalError(null);
            setNotice(null);
          }}
          className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
            mode === 'signin'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setLocalError(null);
            setNotice(null);
          }}
          className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
            mode === 'signup'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@school.edu"
              autoComplete="email"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {mode !== 'reset' && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setLocalError(null);
                    setNotice(null);
                  }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
        >
          <span>
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>

        {mode === 'reset' && (
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setLocalError(null);
              setNotice(null);
            }}
            className="w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Back to Sign In
          </button>
        )}
      </form>
    </div>
  );

  if (embedded) {
    return (
      <div className="flex flex-col items-center justify-center py-6">
        {authCard}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:grid lg:grid-cols-12">
      {/* Left Brand / Campus Visual Column */}
      <div className="relative hidden overflow-hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
        <img
          src="/src/assets/images/campus_login_backdrop_1795614365533.jpg"
          alt="Modern school courtyard and academic building"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-blue-950/60" />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15 text-white backdrop-blur-xs">
            <GraduationCap className="h-6 w-6" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Smart Attendance
          </span>
        </div>

        <div className="relative z-10 p-10">
          <p className="text-xs font-semibold tracking-wider text-blue-300 uppercase">
            School Management System
          </p>
          <h1 className="mt-3 max-w-lg font-display text-4xl font-bold leading-tight text-white text-balance">
            Accurate attendance for Commerce and Science streams.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200">
            Track subject-wise daily registers, review historical trends on an
            interactive calendar, and export high-resolution attendance sheets.
          </p>
          <div className="mt-8 flex items-center gap-6 border-t border-white/15 pt-6 text-xs text-slate-300">
            <span>Commerce &amp; Science Streams</span>
            <span aria-hidden="true">·</span>
            <span>Subject-Wise Registers</span>
            <span aria-hidden="true">·</span>
            <span>PNG Sheet Export</span>
          </div>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="relative flex min-h-screen flex-col justify-between p-6 sm:p-10 lg:col-span-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Smart Attendance
            </span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="my-auto flex justify-center py-8">{authCard}</div>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          SMART ATTENDANCE – SCHOOL MANAGEMENT SYSTEM
        </p>
      </div>
    </div>
  );
}
