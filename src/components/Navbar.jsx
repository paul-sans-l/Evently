import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Compass,
  LogOut,
  Menu,
  Search,
  Sparkles,
  Ticket,
  User,
  X,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, openAuthModal, logout } = useAuth();
  const [quickQuery, setQuickQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  function handleQuickSearch(e) {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
    setMobileOpen(false);
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 via-fuchsia-500 to-violet-600 text-white shadow-md shadow-rose-500/25">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight text-slate-900">
              Evently
            </span>
            <span className="hidden sm:block text-[10px] font-semibold uppercase tracking-widest text-rose-600 -mt-1">
              Live Marketplace
            </span>
          </div>
        </Link>

        {/* Quick Search */}
        <form onSubmit={handleQuickSearch} className="hidden md:flex flex-1 max-w-md items-center">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search concerts, festivals, conferences..."
              className="w-full rounded-full border border-slate-200 bg-slate-50/90 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>
        </form>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Compass className="h-4 w-4" />
            Explore
          </NavLink>

          <NavLink
            to="/bookings"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Ticket className="h-4 w-4" />
            My Tickets
          </NavLink>

          <NavLink
            to="/organizer"
            className={({ isActive }) =>
              `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-sm'
                  : 'text-violet-700 bg-violet-50 hover:bg-violet-100'
              }`
            }
          >
            <Briefcase className="h-4 w-4" />
            Organizer Studio
          </NavLink>
        </nav>

        {/* Auth Actions */}
        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-violet-600 text-xs font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-bold text-slate-900">{user.name}</div>
                  <div className="text-[10px] font-medium capitalize text-slate-500">
                    {user.role === 'organizer' ? user.organizerName || 'Organizer' : 'Attendee'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-rose-500/20 hover:opacity-95 transition"
              >
                Create Account
              </button>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden space-y-3">
          <form onSubmit={handleQuickSearch} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search events, cities, venues..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm"
            />
          </form>
          <div className="grid grid-cols-1 gap-1.5">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Calendar className="h-4 w-4 text-rose-500" />
              Explore Events
            </Link>
            <Link
              to="/bookings"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Ticket className="h-4 w-4 text-fuchsia-500" />
              My Tickets & Bookings
            </Link>
            <Link
              to="/organizer"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-violet-700 bg-violet-50"
            >
              <Briefcase className="h-4 w-4" />
              Organizer Studio & Check-In
            </Link>
          </div>
          <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
            {user ? (
              <>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <User className="h-4 w-4 text-slate-500" />
                  {user.name}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal('login');
                  }}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-sm font-semibold text-slate-700"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal('register');
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-violet-600 py-2 text-sm font-semibold text-white"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
