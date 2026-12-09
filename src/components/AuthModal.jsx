import { useEffect, useState } from 'react';
import { Briefcase, Sparkles, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, login, register } = useAuth();
  const [mode, setMode] = useState(authModalMode);
  const [role, setRole] = useState('attendee');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizerName, setOrganizerName] = useState('');
  const [organizerBio, setOrganizerBio] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
    setError('');
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          password,
          role,
          organizerName: role === 'organizer' ? organizerName : undefined,
          organizerBio: role === 'organizer' ? organizerBio : undefined,
        });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(demoEmail) {
    setError('');
    setBusy(true);
    try {
      await login(demoEmail, 'Evently123!');
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 px-6 py-5 text-white">
          <button
            type="button"
            onClick={closeAuthModal}
            className="absolute right-4 top-4 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/90">
            <Sparkles className="h-4 w-4" />
            Evently Account
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold">
            {mode === 'login' ? 'Welcome back' : 'Join Evently'}
          </h2>
          <p className="text-xs text-white/85">
            {mode === 'login'
              ? 'Sign in to book tickets, access QR passes, or manage events.'
              : 'Create an attendee or organizer account in seconds.'}
          </p>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Quick Demo Accounts */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Instant Demo Accounts
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('alex@evently.demo')}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-rose-300 hover:bg-rose-50/40 transition"
              >
                <span className="flex items-center gap-1 text-xs font-bold text-slate-900">
                  <User className="h-3.5 w-3.5 text-rose-500" />
                  Attendee
                </span>
                <span className="text-[11px] text-slate-500">Alex Rivera</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoLogin('maya@sonicwave.demo')}
                className="flex flex-col items-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-violet-300 hover:bg-violet-50/40 transition"
              >
                <span className="flex items-center gap-1 text-xs font-bold text-slate-900">
                  <Briefcase className="h-3.5 w-3.5 text-violet-600" />
                  Organizer
                </span>
                <span className="text-[11px] text-slate-500">Maya (SonicWave)</span>
              </button>
            </div>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('attendee')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      role === 'attendee'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold">Attendee</div>
                    <div className="text-[11px] opacity-80">Discover & book</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('organizer')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                      role === 'organizer'
                        ? 'border-violet-500 bg-violet-50 text-violet-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold">Event Organizer</div>
                    <div className="text-[11px] opacity-80">Publish & scan QR</div>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                  />
                </div>

                {role === 'organizer' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Organization / Brand Name
                      </label>
                      <input
                        type="text"
                        required
                        value={organizerName}
                        onChange={(e) => setOrganizerName(e.target.value)}
                        placeholder="Starlight Productions"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Organizer Bio (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={organizerBio}
                        onChange={(e) => setOrganizerBio(e.target.value)}
                        placeholder="What kind of events do you host?"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-violet-400 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:opacity-95 disabled:opacity-60 transition"
            >
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Evently Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
