import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  LogOut,
  Plus,
  Shield,
  Ticket,
  Users,
} from 'lucide-react';
import { api, ApiError } from './api/client';
import { AddSeatsModal } from './components/AddSeatsModal';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AdminEventModal } from './components/AdminEventModal';
import { AuthView } from './components/AuthView';
import { BookTicketsModal } from './components/BookTicketsModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { EventCard } from './components/EventCard';
import { EventSearchBar } from './components/EventSearchBar';
import { MyBookingsView } from './components/MyBookingsView';
import type { BookingItem, EventItem, SearchFilters, User } from './types';

const TOKEN_STORAGE_KEY = 'ticketflow_token';
const USER_STORAGE_KEY = 'ticketflow_user';

type ActiveTab = 'events' | 'bookings' | 'admin';

function loadSavedAuth(): { token: string | null; user: User | null } {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !rawUser) return { token: null, user: null };
    return { token, user: JSON.parse(rawUser) as User };
  } catch {
    return { token: null, user: null };
  }
}

export function App() {
  const initialAuth = loadSavedAuth();
  const [token, setToken] = useState<string | null>(initialAuth.token);
  const [user, setUser] = useState<User | null>(initialAuth.user);
  const [activeTab, setActiveTab] = useState<ActiveTab>('events');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [includePastAdmin, setIncludePastAdmin] = useState(false);
  const [bookings, setBookings] = useState<BookingItem[]>([]);

  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setAdminEvents([]);
    setBookings([]);
    setActiveTab('events');
  }, []);

  const handleAuthenticated = (nextToken: string, nextUser: User) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setBannerError(null);
  };

  const fetchUpcomingEvents = useCallback(async () => {
    if (!token) return;
    setLoadingEvents(true);
    setBannerError(null);
    try {
      const res = await api.listEvents(token, false);
      setEvents(res.events);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
        return;
      }
      setBannerError(err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setLoadingEvents(false);
    }
  }, [token, handleLogout]);

  const fetchAdminEvents = useCallback(
    async (includePast: boolean) => {
      if (!token || user?.role !== 'admin') return;
      try {
        const res = await api.listEvents(token, includePast);
        setAdminEvents(res.events);
      } catch (err) {
        setBannerError(err instanceof ApiError ? err.message : 'Failed to load admin events');
      }
    },
    [token, user],
  );

  const fetchBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
        return;
      }
      setBannerError(err instanceof ApiError ? err.message : 'Failed to load bookings');
    } finally {
      setLoadingBookings(false);
    }
  }, [token, handleLogout]);

  useEffect(() => {
    if (!token) return;
    fetchUpcomingEvents();
    fetchBookings();
    if (user?.role === 'admin') {
      fetchAdminEvents(includePastAdmin);
    }
  }, [token, user, includePastAdmin, fetchUpcomingEvents, fetchBookings, fetchAdminEvents]);

  const handleSearch = async (filters: SearchFilters) => {
    if (!token) return;
    setLoadingEvents(true);
    setBannerError(null);
    try {
      const res = await api.searchEvents(token, filters);
      setEvents(res.events);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Search failed');
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    if (!token) return;
    setCancellingId(bookingId);
    setBannerError(null);
    try {
      await api.cancelBooking(token, bookingId);
      await Promise.all([fetchBookings(), fetchUpcomingEvents()]);
      if (user?.role === 'admin') {
        await fetchAdminEvents(includePastAdmin);
      }
      showToast('Booking cancelled and seats returned to inventory.');
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Unable to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  const refreshAllData = async () => {
    await Promise.all([fetchUpcomingEvents(), fetchBookings()]);
    if (user?.role === 'admin') {
      await fetchAdminEvents(includePastAdmin);
    }
  };

  if (!token || !user) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  const isAdmin = user.role === 'admin';
  const totalSeats = events.reduce((sum, evt) => sum + evt.seatsAvailable, 0);
  const confirmedBookingsCount = bookings.filter((b) => b.status === 'confirmed').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Ticket className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">TicketFlow</span>
              <span className="block text-[11px] font-medium text-slate-500">
                Event Booking Platform
              </span>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                activeTab === 'events'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Events
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bookings')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                activeTab === 'bookings'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Bookings
              {confirmedBookingsCount > 0 && (
                <span className="rounded-full bg-indigo-100 px-1.5 py-0.2 text-xs text-indigo-700">
                  {confirmedBookingsCount}
                </span>
              )}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  activeTab === 'admin'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Admin Console
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">
                {isAdmin ? 'Administrator' : 'Member'} · {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-xs"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {toastMessage}
          </div>
        )}

        {bannerError && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {bannerError}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Upcoming Events
              </span>
              <CalendarDays className="h-4 w-4 text-indigo-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{events.length}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Available Seats
              </span>
              <Users className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{totalSeats}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Confirmed Bookings
              </span>
              <Ticket className="h-4 w-4 text-fuchsia-500" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{confirmedBookingsCount}</p>
          </div>
        </section>

        {activeTab === 'events' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Upcoming Events
                </h1>
                <p className="text-sm text-slate-500">
                  Browse live experiences and reserve your seats instantly.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEvent(null);
                    setEventModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Event
                </button>
              )}
            </div>

            <EventSearchBar
              onSearch={handleSearch}
              onReset={fetchUpcomingEvents}
              loading={loadingEvents}
            />

            {loadingEvents ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading upcoming events...
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <p className="text-base font-semibold text-slate-800">No matching events found</p>
                <p className="mt-1 text-sm text-slate-500">
                  Try clearing or adjusting your search filters.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isAdmin={isAdmin}
                    onBook={setBookingEvent}
                    onEdit={(evt) => {
                      setEditingEvent(evt);
                      setEventModalOpen(true);
                    }}
                    onAddSeats={setAddSeatsEvent}
                    onDelete={setDeletingEvent}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'bookings' && (
          <section className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Bookings</h1>
              <p className="text-sm text-slate-500">
                Review your ticket reservations and cancel confirmed bookings before event start.
              </p>
            </div>
            <MyBookingsView
              bookings={bookings}
              loading={loadingBookings}
              cancellingId={cancellingId}
              onCancelBooking={handleCancelBooking}
              onBrowseEvents={() => setActiveTab('events')}
            />
          </section>
        )}

        {activeTab === 'admin' && isAdmin && (
          <section className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h1>
              <p className="text-sm text-slate-500">
                Create, update, delete events, and manage seat inventory.
              </p>
            </div>
            <AdminConsoleView
              events={adminEvents}
              includePast={includePastAdmin}
              onToggleIncludePast={setIncludePastAdmin}
              onCreateNew={() => {
                setEditingEvent(null);
                setEventModalOpen(true);
              }}
              onEdit={(evt) => {
                setEditingEvent(evt);
                setEventModalOpen(true);
              }}
              onAddSeats={setAddSeatsEvent}
              onDelete={setDeletingEvent}
            />
          </section>
        )}
      </main>

      <BookTicketsModal
        event={bookingEvent}
        token={token}
        onClose={() => setBookingEvent(null)}
        onBooked={async (booking) => {
          setBookingEvent(null);
          await refreshAllData();
          showToast(
            `Booked ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${booking.event.name}!`,
          );
        }}
      />

      <AdminEventModal
        open={eventModalOpen}
        editingEvent={editingEvent}
        token={token}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        onSaved={async (saved, isEdit) => {
          setEventModalOpen(false);
          setEditingEvent(null);
          await refreshAllData();
          showToast(isEdit ? `Updated "${saved.name}".` : `Created "${saved.name}".`);
        }}
      />

      <AddSeatsModal
        event={addSeatsEvent}
        token={token}
        onClose={() => setAddSeatsEvent(null)}
        onUpdated={async (updated) => {
          setAddSeatsEvent(null);
          await refreshAllData();
          showToast(`Updated "${updated.name}" to ${updated.seatsAvailable} available seats.`);
        }}
      />

      <ConfirmDeleteModal
        event={deletingEvent}
        token={token}
        onClose={() => setDeletingEvent(null)}
        onDeleted={async () => {
          const name = deletingEvent?.name ?? 'Event';
          setDeletingEvent(null);
          await refreshAllData();
          showToast(`Deleted "${name}".`);
        }}
      />
    </div>
  );
}

export default App;
