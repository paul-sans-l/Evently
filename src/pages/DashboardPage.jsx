import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MapPin,
  Printer,
  QrCode,
  Ticket,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatFullDateTime, formatPrice } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('upcoming');
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiRequest('/api/bookings');
      setBookings(data.bookings || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function handleCancelBooking(bookingId) {
    setCancellingId(bookingId);
    setFeedback('');
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
        body: { reason: 'Cancelled by attendee from dashboard' },
      });
      setConfirmCancelId(null);
      setFeedback('Booking cancelled successfully. Your tickets have been released back to the event.');
      await loadBookings();
    } catch (err) {
      setFeedback(err.message || 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  }

  function copyText(text) {
    navigator.clipboard?.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(''), 1800);
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 to-violet-600 text-white shadow-lg">
          <Ticket className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-slate-900">Your Evently Ticket Wallet</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to view your upcoming and previous bookings, download your unique entrance QR codes, or
          cancel eligible reservations.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="rounded-full bg-gradient-to-r from-rose-500 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-md"
          >
            Sign In to View Tickets
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const upcoming = bookings.filter((b) => b.bucket === 'upcoming');
  const past = bookings.filter((b) => b.bucket === 'past');
  const cancelled = bookings.filter((b) => b.bucket === 'cancelled');
  const visible = tab === 'upcoming' ? upcoming : tab === 'past' ? past : cancelled;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">My Bookings &amp; QR Passes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Signed in as <strong className="text-slate-800">{user.name}</strong> ({user.email})
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Passes
          </button>
          <Link
            to="/"
            className="rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            Discover More Events
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { id: 'past', label: 'Previous', count: past.length },
          { id: 'cancelled', label: 'Cancelled', count: cancelled.length },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
              tab === t.id
                ? 'bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                tab === t.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
            No {tab} bookings yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {tab === 'upcoming'
              ? 'Explore live concerts, festivals, conferences, and more to book your next experience.'
              : 'Your records in this category will appear here.'}
          </p>
          {tab === 'upcoming' && (
            <Link
              to="/"
              className="mt-4 inline-block rounded-full bg-rose-600 px-5 py-2.5 text-xs font-bold text-white"
            >
              Browse Events
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {visible.map((b) => (
            <div
              key={b.id}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
            >
              {/* Booking Summary Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 p-5">
                <div className="flex items-start gap-4">
                  <Link to={`/events/${b.event.slug}`} className="shrink-0">
                    <img
                      src={b.event.coverImage}
                      alt={b.event.title}
                      className="h-20 w-28 rounded-2xl object-cover shadow-sm"
                    />
                  </Link>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-violet-700 bg-violet-100 rounded-full px-2.5 py-0.5">
                        {b.bookingCode}
                      </span>
                      {b.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Confirmed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                          <XCircle className="h-3 w-3" />
                          Cancelled
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Mail className="h-3 w-3" />
                        Receipt sent to {b.attendeeEmail}
                      </span>
                    </div>

                    <Link
                      to={`/events/${b.event.slug}`}
                      className="block font-display text-xl font-bold text-slate-900 hover:text-rose-600"
                    >
                      {b.event.title}
                    </Link>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-rose-500" />
                        {formatFullDateTime(b.event.startDate)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-violet-500" />
                        {b.event.venueName}, {b.event.city}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-[11px] font-medium text-slate-500">
                      {b.tickets.length} Ticket{b.tickets.length > 1 ? 's' : ''} · Total Paid
                    </div>
                    <div className="font-display text-xl font-extrabold text-slate-900">
                      {formatPrice(b.totalCents)}
                    </div>
                  </div>

                  {b.status === 'confirmed' && (
                    <div className="no-print">
                      {b.canCancel ? (
                        confirmCancelId === b.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={cancellingId === b.id}
                              onClick={() => handleCancelBooking(b.id)}
                              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                            >
                              {cancellingId === b.id ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(b.id)}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
                          >
                            Cancel Booking
                          </button>
                        )
                      ) : (
                        <span
                          title={b.cancelDisabledReason || ''}
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-500"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {b.cancelDisabledReason}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Unique QR Passes Grid */}
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  <QrCode className="h-4 w-4 text-rose-500" />
                  Individual Ticket QR Passes
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {b.tickets.map((t, idx) => (
                    <div
                      key={t.id}
                      className={`relative flex items-center gap-3.5 rounded-2xl border p-3.5 ${
                        t.status === 'cancelled'
                          ? 'border-rose-100 bg-rose-50/40 opacity-70'
                          : t.status === 'checked_in'
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={t.qrDataUrl}
                          alt={`QR ${t.ticketCode}`}
                          className={`h-24 w-24 rounded-xl border border-slate-100 bg-white p-1 ${
                            t.status === 'cancelled' ? 'grayscale opacity-40' : ''
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 truncate">
                            #{idx + 1} · {t.tierName}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 truncate">{t.holderName}</div>

                        <div className="flex items-center gap-1.5">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                            {t.ticketCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(t.qrPayload)}
                            title="Copy QR code payload for scanner"
                            className="no-print rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            {copiedCode === t.qrPayload ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        <div>
                          {t.status === 'valid' && (
                            <span className="inline-block rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                              Valid · Ready for Gate Scan
                            </span>
                          )}
                          {t.status === 'checked_in' && (
                            <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Checked In {t.checkedInAt ? new Date(t.checkedInAt).toLocaleDateString() : ''}
                            </span>
                          )}
                          {t.status === 'cancelled' && (
                            <span className="inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              Void / Cancelled
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
