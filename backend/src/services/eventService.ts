import { z } from 'zod';
import type { AppDatabase } from '../db/database';
import type { EventRecord } from '../types';
import { AppError } from '../utils/errors';

const isoDateSchema = z
  .string({ required_error: 'Date and time is required' })
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date and time format')
  .transform((val) => new Date(val).toISOString());

const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(1, 'Event code is required')
    .max(50),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(1, 'Event name is required')
    .max(150),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(1, 'Venue is required')
    .max(150),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(1, 'Category is required')
    .max(60)
    .transform((val) => val.toLowerCase()),
  dateTime: isoDateSchema,
  ticketPrice: z
    .number({ required_error: 'Ticket price is required' })
    .finite('Ticket price must be a finite number')
    .min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z
    .number({ required_error: 'Seats available is required' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
  description: z.string().trim().max(1000).optional().default(''),
});

const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Number of seats is required',
      invalid_type_error: 'Seats must be a whole number',
    })
    .int('Seats must be a whole number')
    .min(1, 'Must add at least 1 seat'),
});

const updateEventSchema = createEventSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided for update',
);

export interface RawEventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: string;
  ticket_price: number;
  seats_available: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface SearchEventsQuery {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  q?: string;
}

/**
 * Maps a raw SQLite row from the `events` table into the API camelCase representation.
 */
export function mapEventRow(row: RawEventRow): EventRecord {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.event_date,
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: row.seats_available,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Parses and validates a positive integer route parameter ID.
 */
export function parsePositiveIntId(rawId: string, label = 'ID'): number {
  if (!/^\d+$/.test(rawId)) {
    throw new AppError(400, `Invalid ${label}`);
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(400, `Invalid ${label}`);
  }
  return id;
}

/**
 * Manages event creation, listing, multi-criteria searching, updates, and deletion.
 */
export class EventService {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  public createEvent(input: unknown): EventRecord {
    const parsed = createEventSchema.parse(input);
    this.ensureUniqueEventCode(parsed.eventCode);

    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO events
          (event_code, name, venue, category, event_date, ticket_price, seats_available, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        parsed.eventCode,
        parsed.name,
        parsed.venue,
        parsed.category,
        parsed.dateTime,
        Math.round(parsed.ticketPrice * 100) / 100,
        parsed.seatsAvailable,
        parsed.description,
        now,
        now,
      );

    return this.getEventById(Number(result.lastInsertRowid));
  }

  public listUpcomingEvents(includePast = false): EventRecord[] {
    const now = new Date().toISOString();
    const sql = includePast
      ? 'SELECT * FROM events ORDER BY event_date ASC'
      : 'SELECT * FROM events WHERE event_date > ? ORDER BY event_date ASC';

    const rows = (includePast
      ? this.db.prepare(sql).all()
      : this.db.prepare(sql).all(now)) as unknown as RawEventRow[];

    return rows.map(mapEventRow);
  }

  public searchEvents(query: SearchEventsQuery): EventRecord[] {
    const now = new Date().toISOString();
    const clauses: string[] = ['event_date > ?'];
    const params: Array<string | number> = [now];

    if (query.q && query.q.trim()) {
      const pattern = `%${query.q.trim().toLowerCase()}%`;
      clauses.push('(LOWER(name) LIKE ? OR LOWER(venue) LIKE ? OR LOWER(event_code) LIKE ?)');
      params.push(pattern, pattern, pattern);
    }

    if (query.name && query.name.trim()) {
      clauses.push('LOWER(name) LIKE ?');
      params.push(`%${query.name.trim().toLowerCase()}%`);
    }

    if (query.venue && query.venue.trim()) {
      clauses.push('LOWER(venue) LIKE ?');
      params.push(`%${query.venue.trim().toLowerCase()}%`);
    }

    if (query.category && query.category.trim()) {
      clauses.push('LOWER(category) = LOWER(?)');
      params.push(query.category.trim());
    }

    const startIso = this.parseFilterDate(query.startDate, 'startDate', false);
    const endIso = this.parseFilterDate(query.endDate, 'endDate', true);
    if (startIso && endIso && startIso > endIso) {
      throw new AppError(400, 'startDate cannot be after endDate');
    }
    if (startIso) {
      clauses.push('event_date >= ?');
      params.push(startIso);
    }
    if (endIso) {
      clauses.push('event_date <= ?');
      params.push(endIso);
    }

    const minPrice = this.parseFilterPrice(query.minPrice, 'minPrice');
    const maxPrice = this.parseFilterPrice(query.maxPrice, 'maxPrice');
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new AppError(400, 'minPrice cannot exceed maxPrice');
    }
    if (minPrice !== undefined) {
      clauses.push('ticket_price >= ?');
      params.push(minPrice);
    }
    if (maxPrice !== undefined) {
      clauses.push('ticket_price <= ?');
      params.push(maxPrice);
    }

    const sql = `SELECT * FROM events WHERE ${clauses.join(' AND ')} ORDER BY event_date ASC`;
    const rows = this.db.prepare(sql).all(...params) as unknown as RawEventRow[];
    return rows.map(mapEventRow);
  }

  public updateEvent(eventId: number, input: unknown): EventRecord {
    const existing = this.getEventById(eventId);
    const parsed = updateEventSchema.parse(input);

    if (parsed.eventCode !== undefined) {
      this.ensureUniqueEventCode(parsed.eventCode, eventId);
    }

    const updatedAt = new Date().toISOString();
    const nextPrice =
      parsed.ticketPrice !== undefined
        ? Math.round(parsed.ticketPrice * 100) / 100
        : existing.ticketPrice;

    this.db
      .prepare(
        `UPDATE events
         SET event_code = ?,
             name = ?,
             venue = ?,
             category = ?,
             event_date = ?,
             ticket_price = ?,
             seats_available = ?,
             description = ?,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(
        parsed.eventCode ?? existing.eventCode,
        parsed.name ?? existing.name,
        parsed.venue ?? existing.venue,
        parsed.category ?? existing.category,
        parsed.dateTime ?? existing.dateTime,
        nextPrice,
        parsed.seatsAvailable ?? existing.seatsAvailable,
        parsed.description ?? existing.description,
        updatedAt,
        eventId,
      );

    return this.getEventById(eventId);
  }

  public deleteEvent(eventId: number): void {
    this.getEventById(eventId);
    this.db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
  }

  public addSeats(eventId: number, input: unknown): EventRecord {
    const parsed = addSeatsSchema.parse(input);
    this.getEventById(eventId);

    const updatedAt = new Date().toISOString();
    this.db
      .prepare('UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?')
      .run(parsed.seats, updatedAt, eventId);

    return this.getEventById(eventId);
  }

  public getEventById(eventId: number): EventRecord {
    const row = this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(eventId) as unknown as RawEventRow | undefined;

    if (!row) {
      throw new AppError(404, 'Event not found');
    }
    return mapEventRow(row);
  }

  private ensureUniqueEventCode(eventCode: string, excludeEventId?: number): void {
    const sql = excludeEventId
      ? 'SELECT id FROM events WHERE event_code = ? AND id != ?'
      : 'SELECT id FROM events WHERE event_code = ?';
    const existing = (excludeEventId
      ? this.db.prepare(sql).get(eventCode, excludeEventId)
      : this.db.prepare(sql).get(eventCode)) as { id: number } | undefined;

    if (existing) {
      throw new AppError(409, `Event code '${eventCode}' already exists`);
    }
  }

  private parseFilterDate(raw: string | undefined, label: string, isEndOfDay: boolean): string | undefined {
    if (!raw || !raw.trim()) {
      return undefined;
    }
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return isEndOfDay ? `${trimmed}T23:59:59.999Z` : `${trimmed}T00:00:00.000Z`;
    }
    const timestamp = Date.parse(trimmed);
    if (Number.isNaN(timestamp)) {
      throw new AppError(400, `Invalid ${label} parameter`);
    }
    return new Date(timestamp).toISOString();
  }

  private parseFilterPrice(raw: string | undefined, label: string): number | undefined {
    if (raw === undefined || raw.trim() === '') {
      return undefined;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      throw new AppError(400, `Invalid ${label} parameter`);
    }
    return value;
  }
}
