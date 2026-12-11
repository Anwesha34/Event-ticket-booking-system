import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../types';
import { ModalDialog } from './ModalDialog';

interface ConfirmDeleteModalProps {
  event: EventItem | null;
  token: string;
  onClose: () => void;
  onDeleted: (eventId: number) => void;
}

export function ConfirmDeleteModal({ event, token, onClose, onDeleted }: ConfirmDeleteModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!event) return null;

  const handleDelete = async () => {
    setError(null);
    setDeleting(true);
    try {
      await api.deleteEvent(token, event.id);
      onDeleted(event.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete event');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalDialog open={Boolean(event)} onClose={onClose} title="Delete Event?">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">
              Are you sure you want to delete &ldquo;{event.name}&rdquo;?
            </p>
            <p className="mt-1 text-xs text-rose-700">
              Event code <span className="font-mono">{event.eventCode}</span> and any associated booking records will be permanently removed.
            </p>
          </div>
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

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Keep Event
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete Event'}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
