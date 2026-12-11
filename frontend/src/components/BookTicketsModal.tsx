import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, Ticket } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { BookingItem, EventItem } from '../types';
import { formatCurrency, formatEventDate } from '../utils/formatters';
import { ModalDialog } from './ModalDialog';

interface BookTicketsModalProps {
  event: EventItem | null;
  token: string;
  onClose: () => void;
  onBooked: (booking: BookingItem) => void;
}

export function BookTicketsModal({ event, token, onClose, onBooked }: BookTicketsModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTickets(1);
    setError(null);
  }, [event]);

  if (!event) return null;

  const maxSeats = Math.max(1, event.seatsAvailable);
  const totalPrice = event.ticketPrice * tickets;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await api.bookTickets(token, event.id, tickets);
      onBooked(res.booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to complete booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={Boolean(event)} onClose={onClose} title="Book Event Tickets">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono text-xs font-semibold text-indigo-600">
                {event.eventCode}
              </span>
              <h2 className="text-base font-bold text-slate-900">{event.name}</h2>
              <p className="mt-0.5 text-xs text-slate-600">{event.venue}</p>
              <p className="text-xs text-slate-500">{formatEventDate(event.dateTime)}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500">Unit Price</span>
              <p className="text-base font-bold text-slate-900">
                {formatCurrency(event.ticketPrice)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs font-medium text-emerald-700">
            {event.seatsAvailable} seats currently available
          </p>
        </div>

        <div>
          <label htmlFor="book-tickets-count" className="mb-2 block text-sm font-medium text-slate-700">
            Number of Tickets
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease tickets"
              onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
              disabled={tickets <= 1}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              id="book-tickets-count"
              name="tickets"
              type="number"
              min={1}
              max={maxSeats}
              step={1}
              required
              autoFocus
              value={tickets}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                setTickets(Number.isNaN(parsed) ? 1 : parsed);
              }}
              className="h-11 w-24 rounded-xl border border-slate-300 text-center text-base font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Increase tickets"
              onClick={() => setTickets((prev) => Math.min(maxSeats, prev + 1))}
              disabled={tickets >= maxSeats}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
          <span className="text-sm font-medium text-indigo-900">Total Amount</span>
          <span className="text-xl font-bold text-indigo-700">{formatCurrency(totalPrice)}</span>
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

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Ticket className="h-4 w-4" />
            {submitting ? 'Confirming...' : `Confirm Booking (${formatCurrency(totalPrice)})`}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
