import { useEffect, useState, type FormEvent } from 'react';
import { PlusCircle } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../types';
import { ModalDialog } from './ModalDialog';

interface AddSeatsModalProps {
  event: EventItem | null;
  token: string;
  onClose: () => void;
  onUpdated: (event: EventItem) => void;
}

export function AddSeatsModal({ event, token, onClose, onUpdated }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeats('25');
    setError(null);
  }, [event]);

  if (!event) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const count = Number.parseInt(seats, 10);
      const res = await api.addSeats(token, event.id, count);
      onUpdated(res.event);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add seats');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={Boolean(event)} onClose={onClose} title="Add Seats to Event">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="text-xs text-slate-500">
            Code: <span className="font-mono">{event.eventCode}</span> · Current seats:{' '}
            <strong className="text-slate-800">{event.seatsAvailable}</strong>
          </p>
        </div>

        <div>
          <label htmlFor="add-seats-count" className="mb-1 block text-sm font-medium text-slate-700">
            Additional Seats <span aria-hidden="true" className="text-rose-600">*</span>
          </label>
          <input
            id="add-seats-count"
            name="seats"
            type="number"
            min="1"
            step="1"
            required
            autoFocus
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-600 focus:outline-none"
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
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            {submitting ? 'Adding...' : 'Add Seats'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
