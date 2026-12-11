import { Edit3, Plus, PlusCircle, Trash2 } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatEventDate, getCategoryBadgeClass, hasEventStarted } from '../utils/formatters';

interface AdminConsoleViewProps {
  events: EventItem[];
  includePast: boolean;
  onToggleIncludePast: (next: boolean) => void;
  onCreateNew: () => void;
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function AdminConsoleView({
  events,
  includePast,
  onToggleIncludePast,
  onCreateNew,
  onEdit,
  onAddSeats,
  onDelete,
}: AdminConsoleViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <input
            id="include-past-toggle"
            type="checkbox"
            checked={includePast}
            onChange={(e) => onToggleIncludePast(e.target.checked)}
            className="h-4 w-4 rounded accent-indigo-600"
          />
          <label htmlFor="include-past-toggle" className="text-sm font-medium text-slate-700">
            Include past events
          </label>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add New Event
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Date &amp; Time</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No events found. Click &ldquo;Add New Event&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                events.map((event) => {
                  const started = hasEventStarted(event.dateTime);
                  return (
                    <tr key={event.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                        {event.eventCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{event.name}</div>
                        <div className="text-xs text-slate-500">{event.venue}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(event.category)}`}
                        >
                          {event.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        <span>{formatEventDate(event.dateTime)}</span>
                        {started && (
                          <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                            PAST
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {formatCurrency(event.ticketPrice)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`font-semibold ${
                            event.seatsAvailable === 0 ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {event.seatsAvailable}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAddSeats(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
                            Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5 text-indigo-600" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
