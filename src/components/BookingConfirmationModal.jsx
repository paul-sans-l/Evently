import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Mail, MapPin, Printer, QrCode, Ticket, X } from 'lucide-react';
import { formatFullDateTime, formatPrice } from '../api.js';

export default function BookingConfirmationModal({ booking, onClose }) {
  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Top Banner */}
        <div className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-6 py-6 text-white">
          <button
            type="button"
            onClick={onClose}
            className="no-print absolute right-4 top-4 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <CheckCircle2 className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-50">
                Booking Confirmed · {booking.bookingCode}
              </div>
              <h2 className="font-display text-2xl font-bold">You&apos;re going to {booking.event.title}!</h2>
            </div>
          </div>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6 space-y-5">
          {/* Confirmation Notice */}
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
            <Mail className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <div className="font-bold">Confirmation Receipt Issued</div>
              <div className="text-xs text-emerald-800 mt-0.5">
                Your booking confirmation (<strong>{booking.bookingCode}</strong>) and {booking.tickets.length}{' '}
                unique QR pass{booking.tickets.length > 1 ? 'es' : ''} have been saved to your account for{' '}
                <strong>{booking.attendeeEmail}</strong>. Total paid:{' '}
                <strong>{formatPrice(booking.totalCents)}</strong>.
              </div>
            </div>
          </div>

          {/* Event Summary */}
          <div className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <img
              src={booking.event.coverImage}
              alt={booking.event.title}
              className="h-24 w-full sm:w-36 rounded-xl object-cover"
            />
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="font-display text-base font-bold text-slate-900">{booking.event.title}</div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-rose-500" />
                <span>{formatFullDateTime(booking.event.startDate)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-violet-500" />
                <span>
                  {booking.event.venueName}, {booking.event.address}, {booking.event.city}
                </span>
              </div>
            </div>
          </div>

          {/* Individual Unique QR Tickets */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              <QrCode className="h-4 w-4 text-rose-500" />
              Your Entrance QR Passes ({booking.tickets.length})
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {booking.tickets.map((ticket, index) => (
                <div
                  key={ticket.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
                >
                  <img
                    src={ticket.qrDataUrl}
                    alt={`QR code for ${ticket.ticketCode}`}
                    className="h-24 w-24 shrink-0 rounded-xl border border-slate-100 bg-white p-1"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-violet-600">
                      Ticket #{index + 1} · {ticket.tierName}
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate">{ticket.holderName}</div>
                    <div className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 rounded-md px-2 py-0.5 inline-block">
                      {ticket.ticketCode}
                    </div>
                    <div className="text-[11px] font-medium text-emerald-600">
                      Present QR at entrance
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print Passes
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Keep Browsing
              </button>
              <Link
                to="/bookings"
                onClick={onClose}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-md"
              >
                <Ticket className="h-4 w-4" />
                Go to My Tickets
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
