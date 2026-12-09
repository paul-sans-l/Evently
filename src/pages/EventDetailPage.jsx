import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import {
  CATEGORY_META,
  apiRequest,
  formatFullDateTime,
  formatPrice,
} from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import EventCard from '../components/EventCard.jsx';
import BookingConfirmationModal from '../components/BookingConfirmationModal.jsx';

export default function EventDetailPage() {
  const { slug } = useParams();
  const { user, openAuthModal } = useAuth();

  const [event, setEvent] = useState(null);
  const [organizerEvents, setOrganizerEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantities, setQuantities] = useState({});
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadEvent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/events/${encodeURIComponent(slug)}`);
      setEvent(data.event);
      setOrganizerEvents(data.organizerEvents || []);
      setActiveImageIndex(0);
      setQuantities({});
    } catch (err) {
      setError(err.message || 'Could not load event.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  useEffect(() => {
    if (user) {
      setAttendeeName((prev) => prev || user.name);
      setAttendeeEmail((prev) => prev || user.email);
    }
  }, [user]);

  const selectedSummary = useMemo(() => {
    if (!event) return { count: 0, totalCents: 0, items: [] };
    let count = 0;
    let totalCents = 0;
    const items = [];
    for (const tier of event.tiers) {
      const q = quantities[tier.id] || 0;
      if (q > 0) {
        count += q;
        totalCents += q * tier.priceCents;
        items.push({ tierId: tier.id, quantity: q, tier });
      }
    }
    return { count, totalCents, items };
  }, [event, quantities]);

  function adjustQty(tier, delta) {
    setBookingError('');
    setQuantities((prev) => {
      const current = prev[tier.id] || 0;
      const maxAllowed = Math.min(tier.remainingQuantity, 10);
      const next = Math.max(0, Math.min(maxAllowed, current + delta));
      return { ...prev, [tier.id]: next };
    });
  }

  async function handleBook(e) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (selectedSummary.count === 0) {
      setBookingError('Please select at least one ticket.');
      return;
    }

    setBookingBusy(true);
    setBookingError('');
    try {
      const data = await apiRequest('/api/bookings', {
        method: 'POST',
        body: {
          eventId: event.id,
          items: selectedSummary.items.map((i) => ({ tierId: i.tierId, quantity: i.quantity })),
          attendeeName: attendeeName.trim() || user.name,
          attendeeEmail: attendeeEmail.trim() || user.email,
        },
      });
      setConfirmedBooking(data.booking);
      setQuantities({});
      // Refresh event so remaining ticket counts reflect the booking immediately
      await loadEvent();
    } catch (err) {
      setBookingError(err.message || 'Booking failed. Please refresh ticket availability.');
      await loadEvent();
    } finally {
      setBookingBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="font-display text-2xl font-bold text-slate-900">Event not found</h2>
        <p className="mt-2 text-sm text-slate-500">{error}</p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Evently
        </Link>
      </div>
    );
  }

  const cat = CATEGORY_META[event.category] || CATEGORY_META.other;
  const images = event.images?.length ? event.images : [{ url: event.coverImage, caption: event.title }];
  const activeImg = images[activeImageIndex] || images[0];
  const isPast = new Date(event.endDate).getTime() < Date.now();

  return (
    <div className="pb-16">
      {/* Breadcrumb bar */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            All Events
          </Link>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${cat.badge}`}>{cat.label}</span>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN: Gallery, Details, Highlights, Organizer */}
          <div className="space-y-8 lg:col-span-7 xl:col-span-8">
            {/* Image Gallery */}
            <div className="space-y-3">
              <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-slate-900 shadow-lg">
                <img
                  src={activeImg.url}
                  alt={activeImg.caption || event.title}
                  className="h-full w-full object-cover"
                />
                {activeImg.caption && (
                  <div className="absolute bottom-3 left-3 rounded-full bg-slate-950/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur">
                    {activeImg.caption}
                  </div>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={`${img.url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative h-20 w-32 shrink-0 overflow-hidden rounded-2xl border-2 transition ${
                        idx === activeImageIndex
                          ? 'border-rose-500 ring-2 ring-rose-500/20'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt={img.caption || `Photo ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Event Header Info */}
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {event.title}
              </h1>
              {event.subtitle && <p className="mt-2 text-lg text-slate-600">{event.subtitle}</p>}

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Date &amp; Time</div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatFullDateTime(event.startDate)}
                    </div>
                    <div className="text-xs text-slate-500">Ends {formatFullDateTime(event.endDate)}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Location</div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">{event.venueName}</div>
                    <div className="text-xs text-slate-500">
                      {event.address}, {event.city}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Description & Highlights */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">About This Event</h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {event.description}
                </p>
              </div>

              {event.highlights?.length > 0 && (
                <div className="border-t border-slate-100 pt-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Event Highlights
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {event.highlights.map((h, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Organizer Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-violet-600 font-display text-xl font-bold text-white shadow-md">
                    {event.organizerName?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Hosted By
                    </div>
                    <div className="flex items-center gap-1.5 font-display text-lg font-bold text-slate-900">
                      {event.organizerName}
                      {event.organizerVerified && (
                        <BadgeCheck className="h-5 w-5 text-sky-500" title="Verified Organizer" />
                      )}
                    </div>
                    {event.organizerBio && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 max-w-xl">
                        {event.organizerBio}
                      </p>
                    )}
                    {event.organizerWebsite && (
                      <a
                        href={event.organizerWebsite}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-violet-600 hover:underline"
                      >
                        Visit organizer website <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Ticket Checkout Sidebar */}
          <div className="lg:col-span-5 xl:col-span-4">
            <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
                    <Ticket className="h-4 w-4" />
                    Select Tickets
                  </div>
                  <h2 className="mt-0.5 font-display text-xl font-bold text-slate-900">
                    {isPast ? 'Event Ended' : event.totalRemaining > 0 ? 'Reserve Your Spot' : 'Sold Out'}
                  </h2>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
                    <Users className="h-3.5 w-3.5 text-violet-500" />
                    {event.totalRemaining} left
                  </div>
                  <div className="text-[11px] text-slate-400">of {event.totalCapacity} total</div>
                </div>
              </div>

              <form onSubmit={handleBook} className="mt-5 space-y-4">
                {/* Tiers */}
                <div className="space-y-3">
                  {event.tiers.map((tier) => {
                    const qty = quantities[tier.id] || 0;
                    const unavailable = isPast || tier.salesPaused || tier.remainingQuantity === 0;

                    return (
                      <div
                        key={tier.id}
                        className={`rounded-2xl border p-4 transition ${
                          qty > 0
                            ? 'border-rose-400 bg-rose-50/40'
                            : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-slate-900">{tier.name}</div>
                            {tier.description && (
                              <p className="mt-0.5 text-xs text-slate-500">{tier.description}</p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-display text-base font-extrabold text-slate-900">
                              {formatPrice(tier.priceCents)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div>
                            {tier.salesPaused ? (
                              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                Sales Paused
                              </span>
                            ) : tier.remainingQuantity === 0 ? (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                                Sold Out
                              </span>
                            ) : (
                              <span
                                className={`text-xs font-semibold ${
                                  tier.remainingQuantity <= 10 ? 'text-amber-600' : 'text-emerald-600'
                                }`}
                              >
                                {tier.remainingQuantity} remaining
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={unavailable || qty === 0}
                              onClick={() => adjustQty(tier, -1)}
                              aria-label={`Decrease ${tier.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-bold text-slate-900">{qty}</span>
                            <button
                              type="button"
                              disabled={unavailable || qty >= Math.min(tier.remainingQuantity, 10)}
                              onClick={() => adjustQty(tier, 1)}
                              aria-label={`Increase ${tier.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Attendee Contact Info when tickets selected */}
                {selectedSummary.count > 0 && !isPast && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Ticket Holder &amp; Confirmation
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={attendeeName}
                        onChange={(e) => setAttendeeName(e.target.value)}
                        placeholder="Name on QR passes"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Confirmation Email
                      </label>
                      <input
                        type="email"
                        required
                        value={attendeeEmail}
                        onChange={(e) => setAttendeeEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                      />
                    </div>
                  </div>
                )}

                {bookingError && (
                  <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{bookingError}</span>
                  </div>
                )}

                {/* Order Total & Submit */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-600">
                      Total ({selectedSummary.count} ticket{selectedSummary.count === 1 ? '' : 's'})
                    </span>
                    <span className="font-display text-2xl font-extrabold text-slate-900">
                      {selectedSummary.count > 0 ? formatPrice(selectedSummary.totalCents) : '$0'}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isPast || event.totalRemaining === 0 || bookingBusy}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 hover:opacity-95 disabled:opacity-50 transition"
                  >
                    <Sparkles className="h-4 w-4" />
                    {isPast
                      ? 'Event Has Ended'
                      : bookingBusy
                        ? 'Securing Your Tickets...'
                        : user
                          ? 'Book Now & Get QR Tickets'
                          : 'Sign In to Book Tickets'}
                  </button>
                </div>

                {/* Cancellation Policy & Safety */}
                <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Clock className="h-3.5 w-3.5 text-violet-500" />
                    {event.allowCancellation
                      ? `Free cancellation up to ${event.cancellationDeadlineHours}h before start`
                      : 'Non-refundable ticket policy'}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Unique encrypted QR code per ticket · Atomic inventory lock
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* More Events from Organizer */}
        {organizerEvents.length > 0 && (
          <section className="mt-14 border-t border-slate-200 pt-10">
            <h2 className="font-display text-2xl font-bold text-slate-900 mb-5">
              More from {event.organizerName}
            </h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {organizerEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </section>
        )}
      </div>

      <BookingConfirmationModal
        booking={confirmedBooking}
        onClose={() => setConfirmedBooking(null)}
      />
    </div>
  );
}
