import { Calendar, Edit3, MapPin, PlusCircle, Ticket, Trash2, Users } from 'lucide-react';
import type { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDate,
  getCategoryBadgeClass,
  hasEventStarted,
} from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit?: (event: EventItem) => void;
  onAddSeats?: (event: EventItem) => void;
  onDelete?: (event: EventItem) => void;
}

export function EventCard({
  event,
  isAdmin,
  onBook,
  onEdit,
  onAddSeats,
  onDelete,
}: EventCardProps) {
  const soldOut = event.seatsAvailable <= 0;
  const started = hasEventStarted(event.dateTime);
  const bookDisabled = soldOut || started;

  let seatBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  let seatLabel = `${event.seatsAvailable} seats available`;
  if (soldOut) {
    seatBadgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
    seatLabel = 'Sold Out';
  } else if (event.seatsAvailable <= 20) {
    seatBadgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
    seatLabel = `Only ${event.seatsAvailable} left`;
  }

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
            {event.name}
          </h3>
          {event.description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{event.description}</p>
          )}
        </div>

        <dl className="space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <dd>{formatEventDate(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <dd className="truncate">{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <Users className="h-4 w-4 shrink-0 text-indigo-500" />
            <dd>
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${seatBadgeClass}`}>
                {seatLabel}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="block text-xs font-medium text-slate-500">Ticket Price</span>
            <span className="text-xl font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>

          <button
            type="button"
            disabled={bookDisabled}
            onClick={() => onBook(event)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Ticket className="h-4 w-4" />
            {started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book'}
          </button>
        </div>

        {isAdmin && (
          <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => onAddSeats?.(event)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
              Add Seats
            </button>
            <button
              type="button"
              onClick={() => onEdit?.(event)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5 text-indigo-600" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(event)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
