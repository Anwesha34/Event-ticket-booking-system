import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { BookingItem, EventItem } from '../types';

const futureIso = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();
const pastIso = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 1,
    eventCode: 'CON-1',
    name: 'Aurora Synthwave Night',
    venue: 'Starlight Amphitheater',
    category: 'concert',
    dateTime: futureIso(5),
    ticketPrice: 60,
    seatsAvailable: 12,
    description: 'Live electronic show.',
    createdAt: pastIso(1),
    updatedAt: pastIso(1),
  },
  {
    id: 2,
    eventCode: 'THT-2',
    name: 'Sold Out Opera',
    venue: 'Royal Playhouse',
    category: 'theatre',
    dateTime: futureIso(10),
    ticketPrice: 90,
    seatsAvailable: 0,
    description: 'Sold out performance.',
    createdAt: pastIso(1),
    updatedAt: pastIso(1),
  },
  {
    id: 3,
    eventCode: 'OLD-3',
    name: 'Already Started Show',
    venue: 'Civic Stage',
    category: 'concert',
    dateTime: pastIso(1),
    ticketPrice: 40,
    seatsAvailable: 15,
    description: 'Started yesterday.',
    createdAt: pastIso(5),
    updatedAt: pastIso(5),
  },
];

describe('TicketFlow Frontend Application', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('signs in via Demo User, disables Book on sold-out and started events, and books tickets', async () => {
    const user = userEvent.setup();
    let bookingsList: BookingItem[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/auth/login') && method === 'POST') {
        return new Response(
          JSON.stringify({
            token: 'jwt-user-token',
            user: { id: 2, name: 'Alex Rivera', email: 'alex@ticketflow.dev', role: 'user' },
          }),
          { status: 200 },
        );
      }

      if (url.endsWith('/api/events') && method === 'GET') {
        return new Response(JSON.stringify({ events: sampleEvents }), { status: 200 });
      }

      if (url.endsWith('/api/bookings/me') && method === 'GET') {
        return new Response(JSON.stringify({ bookings: bookingsList }), { status: 200 });
      }

      if (url.endsWith('/api/events/1/book') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { tickets: number };
        const booking: BookingItem = {
          id: 101,
          userId: 2,
          eventId: 1,
          tickets: body.tickets,
          unitPrice: 60,
          totalPrice: 60 * body.tickets,
          bookedAt: new Date().toISOString(),
          status: 'confirmed',
          cancelledAt: null,
          event: {
            id: 1,
            eventCode: 'CON-1',
            name: 'Aurora Synthwave Night',
            venue: 'Starlight Amphitheater',
            category: 'concert',
            dateTime: sampleEvents[0].dateTime,
            ticketPrice: 60,
          },
        };
        bookingsList = [booking];
        return new Response(JSON.stringify({ booking }), { status: 201 });
      }

      if (url.endsWith('/api/bookings/101/cancel') && method === 'POST') {
        bookingsList = [{ ...bookingsList[0], status: 'cancelled', cancelledAt: new Date().toISOString() }];
        return new Response(JSON.stringify({ booking: bookingsList[0] }), { status: 200 });
      }

      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    // Click Fill Demo User and sign in
    await user.click(screen.getByRole('button', { name: /fill demo user/i }));
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    // Dashboard renders all 3 events; Admin Console tab is hidden for regular users
    expect(await screen.findByText('Aurora Synthwave Night')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /admin console/i })).not.toBeInTheDocument();

    const auroraCard = screen.getByText('Aurora Synthwave Night').closest('article')!;
    const soldOutCard = screen.getByText('Sold Out Opera').closest('article')!;
    const startedCard = screen.getByText('Already Started Show').closest('article')!;

    expect(within(auroraCard).getByRole('button', { name: /^book$/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(within(startedCard).getByRole('button', { name: /event started/i })).toBeDisabled();

    // Open Book modal and book 2 tickets
    await user.click(within(auroraCard).getByRole('button', { name: /^book$/i }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /increase tickets/i }));
    expect(within(dialog).getByRole('button', { name: /confirm booking \(\$120\.00\)/i })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/booked 2 tickets for aurora synthwave night/i)).toBeInTheDocument();

    // Navigate to My Bookings and cancel the booking
    await user.click(screen.getByRole('button', { name: /my bookings/i }));
    expect(await screen.findByText(/booking #101/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await waitFor(() => {
      expect(screen.getByText(/already cancelled/i)).toBeInTheDocument();
    });
  });

  it('shows Admin Console for admin users and supports creating a new event', async () => {
    const user = userEvent.setup();
    let eventsState = [...sampleEvents];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/auth/login') && method === 'POST') {
        return new Response(
          JSON.stringify({
            token: 'jwt-admin-token',
            user: { id: 1, name: 'Event Admin', email: 'admin@ticketflow.dev', role: 'admin' },
          }),
          { status: 200 },
        );
      }

      if (url.includes('/api/events') && method === 'GET') {
        return new Response(JSON.stringify({ events: eventsState }), { status: 200 });
      }

      if (url.endsWith('/api/bookings/me') && method === 'GET') {
        return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
      }

      if (url.endsWith('/api/events') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Omit<EventItem, 'id' | 'createdAt' | 'updatedAt'>;
        const created: EventItem = {
          ...body,
          id: 99,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        eventsState = [...eventsState, created];
        return new Response(JSON.stringify({ event: created }), { status: 201 });
      }

      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    await user.click(screen.getByRole('button', { name: /fill demo admin/i }));
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    const adminTab = await screen.findByRole('button', { name: /admin console/i });
    await user.click(adminTab);

    await user.click(screen.getByRole('button', { name: /add new event/i }));
    const dialog = screen.getByRole('dialog');

    await user.type(within(dialog).getByLabelText(/event code/i), 'NEW-2026');
    await user.type(within(dialog).getByLabelText(/event name/i), 'Frontend Live Expo');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Tech Arena');

    await user.click(within(dialog).getByRole('button', { name: /create event/i }));
    expect(await screen.findByText(/created "frontend live expo"/i)).toBeInTheDocument();
  });

  it('supports user registration and searching events with filters', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/auth/register') && method === 'POST') {
        return new Response(
          JSON.stringify({
            token: 'jwt-new-user',
            user: { id: 5, name: 'Maya Lin', email: 'maya@example.com', role: 'user' },
          }),
          { status: 201 },
        );
      }

      if (url.endsWith('/api/events') && method === 'GET') {
        return new Response(JSON.stringify({ events: sampleEvents }), { status: 200 });
      }

      if (url.includes('/api/events/search') && method === 'GET') {
        return new Response(JSON.stringify({ events: [sampleEvents[0]] }), { status: 200 });
      }

      if (url.endsWith('/api/bookings/me') && method === 'GET') {
        return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
      }

      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    await user.click(screen.getByRole('tab', { name: /create account/i }));
    await user.type(screen.getByLabelText(/full name/i), 'Maya Lin');
    await user.type(screen.getByLabelText(/email address/i), 'maya@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /^create account$/i }));

    expect(await screen.findByText('Aurora Synthwave Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Aurora');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.queryByText('Sold Out Opera')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Aurora Synthwave Night')).toBeInTheDocument();
  });
});
