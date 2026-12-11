import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import type { BookingItem } from '../types';
import {
  formatCurrency,
  formatEventDate,
  getCategoryBadgeClass,
  hasEventStarted,
} from '../utils/formatters';

interface MyBookingsViewProps {
  bookings: BookingItem[];
  loading: boolean;
  cancellingId: number | null;
  onCancelBooking: (bookingId: number) => void;
  onBrowseEvents: () => void;
}

export function MyBookingsView({
  bookings,
  loading,
  cancellingId,
  onCancelBooking,
  onBrowseEvents,
}: MyBookingsViewProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading your bookings...
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <Ticket className="mx-auto mb-3 h-10 w-10 text-slate-300" />
        <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
        <p className="mt-1 text-sm text-slate-500">
          Explore upcoming concerts, conferences, sports, and theatre events to reserve your seats.
        </p>
        <button
          type="button"
          onClick={onBrowseEvents}
          className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Discover Upcoming Events
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bookings.map((booking) => {
        const isConfirmed = booking.status === 'confirmed';
        const eventStarted = hasEventStarted(booking.event.dateTime);
        const canCancel = isConfirmed && !eventStarted;

        return (
          <article
            key={booking.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(booking.event.category)}`}
                >
                  {booking.event.category}
                </span>
                <span className="font-mono text-xs text-slate-500">{booking.event.eventCode}</span>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isConfirmed
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isConfirmed ? 'Confirmed' : 'Cancelled'}
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-900">{booking.event.name}</h3>

              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  {formatEventDate(booking.event.dateTime)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {booking.event.venue}
                </span>
              </div>

              <p className="text-xs text-slate-500">
                Booked on {formatEventDate(booking.bookedAt)} · Booking #{booking.id}
                {booking.cancelledAt ? ` · Cancelled on ${formatEventDate(booking.cancelledAt)}` : ''}
              </p>
            </div>

            <div className="flex flex-row items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
              <div className="text-left sm:text-right">
                <p className="text-xs font-medium text-slate-500">
                  {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ×{' '}
                  {formatCurrency(booking.unitPrice)}
                </p>
                <p className="text-xl font-bold text-slate-900">
                  {formatCurrency(booking.totalPrice)}
                </p>
              </div>

              {canCancel ? (
                <button
                  type="button"
                  disabled={cancellingId === booking.id}
                  onClick={() => onCancelBooking(booking.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                </button>
              ) : (
                <span className="text-xs font-medium text-slate-400">
                  {!isConfirmed ? 'Already cancelled' : 'Event started'}
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
