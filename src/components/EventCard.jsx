import { Link } from 'react-router-dom';
import { BadgeCheck, Calendar, Flame, MapPin, Ticket } from 'lucide-react';
import { CATEGORY_META, formatEventDate, formatEventTime, formatPrice } from '../api.js';

export default function EventCard({ event }) {
  const cat = CATEGORY_META[event.category] || CATEGORY_META.other;
  const isSoldOut = event.totalRemaining <= 0;
  const isLowStock = !isSoldOut && event.totalRemaining <= 15;
  const isPast = new Date(event.endDate).getTime() < Date.now();

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-rose-200 hover:shadow-xl hover:shadow-rose-500/10"
    >
      {/* Artwork / Cover */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-900">
        <img
          src={event.coverImage}
          alt={event.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />

        {/* Top badges */}
        <div className="absolute left-3.5 top-3.5 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${cat.badge}`}
          >
            {cat.label}
          </span>
          {event.isFeatured && (
            <span className="flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-sm">
              <Flame className="h-3 w-3" />
              Featured
            </span>
          )}
        </div>

        {/* Bottom Price & Stock Pill */}
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-slate-900 shadow-md">
            {event.minPriceCents === 0
              ? 'Free'
              : event.minPriceCents === event.maxPriceCents
                ? formatPrice(event.minPriceCents)
                : `From ${formatPrice(event.minPriceCents)}`}
          </span>

          {isPast ? (
            <span className="rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
              Past Event
            </span>
          ) : isSoldOut ? (
            <span className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
              Sold Out
            </span>
          ) : isLowStock ? (
            <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-sm">
              Only {event.totalRemaining} left!
            </span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              <Ticket className="h-3 w-3 text-rose-300" />
              {event.totalRemaining} left
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
          <Calendar className="h-3.5 w-3.5" />
          <span>
            {formatEventDate(event.startDate)} · {formatEventTime(event.startDate)}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-slate-900 group-hover:text-rose-600 transition-colors line-clamp-2">
          {event.title}
        </h3>

        {event.subtitle && (
          <p className="mt-1 text-xs text-slate-500 line-clamp-2">{event.subtitle}</p>
        )}

        <div className="mt-auto pt-4 space-y-2 border-t border-slate-100 mt-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {event.venueName} · <strong className="text-slate-800">{event.city}</strong>
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1 font-medium text-slate-700 truncate">
              by {event.organizerName}
              {event.organizerVerified && <BadgeCheck className="h-3.5 w-3.5 text-sky-500 shrink-0" />}
            </span>
            <span className="font-bold text-violet-600 group-hover:translate-x-0.5 transition-transform">
              Get Tickets →
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
