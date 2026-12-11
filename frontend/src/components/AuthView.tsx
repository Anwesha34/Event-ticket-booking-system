import { useState, type FormEvent } from 'react';
import { CalendarCheck2, Eye, EyeOff, ShieldCheck, Sparkles, Ticket, UserCheck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { User } from '../types';

interface AuthViewProps {
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, password });
      onAuthenticated(response.token, response.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reach server');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-4 py-10 text-white sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-2">
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Real-time seat inventory &amp; instant reservations
          </div>

          <div className="space-y-3">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              TicketFlow
            </h1>
            <p className="text-lg text-slate-300">
              Reserve seats for concerts, tech conferences, sports finals, and theatre shows with live inventory locking and one-click cancellations.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-indigo-300">
                <Ticket className="h-4 w-4" />
                Live Seat Allocation
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Transactional seat checks prevent overselling and update availability immediately.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <CalendarCheck2 className="h-4 w-4" />
                Flexible Cancellations
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Cancel anytime before showtime and seats return automatically to inventory.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Quick Demo Access
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('alex@ticketflow.dev', 'User@1234')}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-3 py-2 text-xs font-medium text-indigo-100 transition hover:bg-indigo-500/30"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Fill Demo User
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@ticketflow.dev', 'Admin@1234')}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-2 text-xs font-medium text-amber-100 transition hover:bg-amber-500/30"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Fill Demo Admin
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
          <div role="tablist" aria-label="Authentication mode" className="mb-6 flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="mb-1 text-xl font-bold text-slate-900">
            {mode === 'login' ? 'Welcome back' : 'Create your TicketFlow account'}
          </h2>
          <p className="mb-5 text-sm text-slate-500">
            {mode === 'login'
              ? 'Sign in to browse upcoming events and manage your bookings.'
              : 'Register in seconds to start booking live events.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full name <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 shadow-xs transition focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email address <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 shadow-xs transition focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                  Password <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={6}
                required
                aria-describedby={mode === 'register' ? 'password-hint' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 shadow-xs transition focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
              {mode === 'register' && (
                <p id="password-hint" className="mt-1 text-xs text-slate-500">
                  Minimum 6 characters.
                </p>
              )}
            </div>

            {error && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
