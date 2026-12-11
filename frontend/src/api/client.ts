import type { BookingItem, EventItem, EventPayload, SearchFilters, User } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data.error || 'Request failed');
  }
  return data as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string }): Promise<{ token: string; user: User }> {
    return requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<{ token: string; user: User }> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listEvents(token: string, includePast = false): Promise<{ events: EventItem[] }> {
    const suffix = includePast ? '?includePast=true' : '';
    return requestJson(`/api/events${suffix}`, {}, token);
  },

  searchEvents(token: string, filters: SearchFilters): Promise<{ events: EventItem[] }> {
    const params = new URLSearchParams();
    if (filters.name.trim()) params.set('name', filters.name.trim());
    if (filters.venue.trim()) params.set('venue', filters.venue.trim());
    if (filters.category.trim()) params.set('category', filters.category.trim());
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.minPrice.trim()) params.set('minPrice', filters.minPrice.trim());
    if (filters.maxPrice.trim()) params.set('maxPrice', filters.maxPrice.trim());

    const qs = params.toString();
    const path = qs ? `/api/events/search?${qs}` : '/api/events';
    return requestJson(path, {}, token);
  },

  createEvent(token: string, payload: EventPayload): Promise<{ event: EventItem }> {
    return requestJson(
      '/api/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  updateEvent(
    token: string,
    eventId: number,
    payload: Partial<EventPayload>,
  ): Promise<{ event: EventItem }> {
    return requestJson(
      `/api/events/${eventId}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteEvent(token: string, eventId: number): Promise<{ message: string }> {
    return requestJson(
      `/api/events/${eventId}`,
      {
        method: 'DELETE',
      },
      token,
    );
  },

  addSeats(token: string, eventId: number, seats: number): Promise<{ event: EventItem }> {
    return requestJson(
      `/api/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
      token,
    );
  },

  bookTickets(token: string, eventId: number, tickets: number): Promise<{ booking: BookingItem }> {
    return requestJson(
      `/api/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      },
      token,
    );
  },

  getMyBookings(token: string): Promise<{ bookings: BookingItem[] }> {
    return requestJson('/api/bookings/me', {}, token);
  },

  cancelBooking(token: string, bookingId: number): Promise<{ booking: BookingItem }> {
    return requestJson(
      `/api/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      },
      token,
    );
  },
};
