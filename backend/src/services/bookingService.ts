import { z } from 'zod';
import { withImmediateTransaction, type AppDatabase } from '../db/database';
import type { BookingStatus, BookingWithEvent } from '../types';
import { AppError } from '../utils/errors';
import type { RawEventRow } from './eventService';

const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Number of tickets is required',
      invalid_type_error: 'Number of tickets must be a whole number',
    })
    .int('Number of tickets must be a whole number')
    .min(1, 'Number of tickets must be at least 1'),
});

interface RawBookingJoinedRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  unit_price: number;
  total_price: number;
  booked_at: string;
  status: BookingStatus;
  cancelled_at: string | null;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date: string;
  event_ticket_price: number;
}

function mapBookingJoinedRow(row: RawBookingJoinedRow): BookingWithEvent {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPrice: Number(row.unit_price),
    totalPrice: Number(row.total_price),
    bookedAt: row.booked_at,
    status: row.status,
    cancelledAt: row.cancelled_at,
    event: {
      id: row.event_id,
      eventCode: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      category: row.event_category,
      dateTime: row.event_date,
      ticketPrice: Number(row.event_ticket_price),
    },
  };
}

const BOOKING_JOIN_SELECT = `
  SELECT
    b.id,
    b.user_id,
    b.event_id,
    b.tickets,
    b.unit_price,
    b.total_price,
    b.booked_at,
    b.status,
    b.cancelled_at,
    e.event_code AS event_code,
    e.name AS event_name,
    e.venue AS event_venue,
    e.category AS event_category,
    e.event_date AS event_date,
    e.ticket_price AS event_ticket_price
  FROM bookings b
  INNER JOIN events e ON e.id = b.event_id
`;

/**
 * Handles ticket booking, user booking history, and transactional cancellations.
 */
export class BookingService {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  public bookTickets(userId: number, eventId: number, input: unknown): BookingWithEvent {
    const parsed = bookTicketsSchema.parse(input);
    const ticketCount = parsed.tickets;

    return withImmediateTransaction(this.db, () => {
      const event = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as unknown as RawEventRow | undefined;

      if (!event) {
        throw new AppError(404, 'Event not found');
      }

      const nowMs = Date.now();
      if (Date.parse(event.event_date) <= nowMs) {
        throw new AppError(400, 'Cannot book tickets for a past or already started event');
      }

      if (event.seats_available < ticketCount) {
        throw new AppError(
          400,
          event.seats_available === 0
            ? 'Event is sold out (0 seats available)'
            : `Only ${event.seats_available} seats available`,
        );
      }

      const nowIso = new Date(nowMs).toISOString();
      const unitPrice = Number(event.ticket_price);
      const totalPrice = Math.round(unitPrice * ticketCount * 100) / 100;

      this.db
        .prepare('UPDATE events SET seats_available = seats_available - ?, updated_at = ? WHERE id = ?')
        .run(ticketCount, nowIso, eventId);

      const insertResult = this.db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, ?, 'confirmed')`,
        )
        .run(userId, eventId, ticketCount, unitPrice, totalPrice, nowIso);

      return this.getBookingById(Number(insertResult.lastInsertRowid));
    });
  }

  public getUserBookings(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(`${BOOKING_JOIN_SELECT} WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`)
      .all(userId) as unknown as RawBookingJoinedRow[];

    return rows.map(mapBookingJoinedRow);
  }

  public cancelBooking(bookingId: number, userId: number): BookingWithEvent {
    return withImmediateTransaction(this.db, () => {
      const booking = this.db
        .prepare(`${BOOKING_JOIN_SELECT} WHERE b.id = ?`)
        .get(bookingId) as unknown as RawBookingJoinedRow | undefined;

      if (!booking) {
        throw new AppError(404, 'Booking not found');
      }

      if (booking.user_id !== userId) {
        throw new AppError(403, 'You can only cancel your own bookings');
      }

      if (booking.status === 'cancelled') {
        throw new AppError(400, 'Booking is already cancelled');
      }

      const nowMs = Date.now();
      if (Date.parse(booking.event_date) <= nowMs) {
        throw new AppError(400, 'Cannot cancel a booking after the event has started');
      }

      const nowIso = new Date(nowMs).toISOString();
      this.db
        .prepare(`UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?`)
        .run(nowIso, bookingId);

      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
        .run(booking.tickets, nowIso, booking.event_id);

      return this.getBookingById(bookingId);
    });
  }

  private getBookingById(bookingId: number): BookingWithEvent {
    const row = this.db
      .prepare(`${BOOKING_JOIN_SELECT} WHERE b.id = ?`)
      .get(bookingId) as unknown as RawBookingJoinedRow | undefined;

    if (!row) {
      throw new AppError(404, 'Booking not found');
    }
    return mapBookingJoinedRow(row);
  }
}
