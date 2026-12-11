import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../types';
import { toDateTimeLocalValue } from '../utils/formatters';
import { ModalDialog } from './ModalDialog';

interface AdminEventModalProps {
  open: boolean;
  editingEvent: EventItem | null;
  token: string;
  onClose: () => void;
  onSaved: (event: EventItem, isEdit: boolean) => void;
}

export function AdminEventModal({
  open,
  editingEvent,
  token,
  onClose,
  onSaved,
}: AdminEventModalProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('50');
  const [seatsAvailable, setSeatsAvailable] = useState('100');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTime(toDateTimeLocalValue(editingEvent.dateTime));
      setTicketPrice(String(editingEvent.ticketPrice));
      setSeatsAvailable(String(editingEvent.seatsAvailable));
      setDescription(editingEvent.description ?? '');
    } else {
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      nextWeek.setHours(19, 0, 0, 0);
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTime(toDateTimeLocalValue(nextWeek.toISOString()));
      setTicketPrice('65');
      setSeatsAvailable('100');
      setDescription('');
    }
  }, [editingEvent, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const isoDate = new Date(dateTime).toISOString();
      const payload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim().toLowerCase(),
        dateTime: isoDate,
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number.parseInt(seatsAvailable, 10),
        description: description.trim(),
      };

      const res = editingEvent
        ? await api.updateEvent(token, editingEvent.id, payload)
        : await api.createEvent(token, payload);

      onSaved(res.event, Boolean(editingEvent));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save event');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingEvent ? `Edit Event (${editingEvent.eventCode})` : 'Create New Event'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-code" className="mb-1 block text-sm font-medium text-slate-700">
              Event Code <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="event-code"
              name="eventCode"
              type="text"
              required
              autoFocus
              spellCheck={false}
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CON-2026-10"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-category" className="mb-1 block text-sm font-medium text-slate-700">
              Category <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <select
              id="event-category"
              name="category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="event-name" className="mb-1 block text-sm font-medium text-slate-700">
            Event Name <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="event-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Electric Horizon Live"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-venue" className="mb-1 block text-sm font-medium text-slate-700">
              Venue <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="event-venue"
              name="venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Grand Civic Hall"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-datetime" className="mb-1 block text-sm font-medium text-slate-700">
              Date &amp; Time <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="event-datetime"
              name="dateTime"
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-price" className="mb-1 block text-sm font-medium text-slate-700">
              Ticket Price ($) <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="event-price"
              name="ticketPrice"
              type="number"
              min="0"
              step="0.01"
              required
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="event-seats" className="mb-1 block text-sm font-medium text-slate-700">
              Seats Available <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id="event-seats"
              name="seatsAvailable"
              type="number"
              min="0"
              step="1"
              required
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="event-description" className="mb-1 block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="event-description"
            name="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief event overview for attendees..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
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
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingEvent
                ? 'Save Changes'
                : 'Create Event'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
