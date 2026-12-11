import bcrypt from 'bcryptjs';
import type { AppDatabase } from './database';

function futureIso(daysAhead: number, hour = 19): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

/**
 * Seeds default demo accounts (admin + regular user) and sample events idempotently.
 */
export async function seedDatabase(db: AppDatabase): Promise<{ seededUsers: number; seededEvents: number }> {
  const now = new Date().toISOString();
  let seededUsers = 0;
  let seededEvents = 0;

  const users = [
    {
      name: 'Event Admin',
      email: 'admin@ticketflow.dev',
      password: 'Admin@1234',
      role: 'admin',
    },
    {
      name: 'Alex Rivera',
      email: 'alex@ticketflow.dev',
      password: 'User@1234',
      role: 'user',
    },
  ];

  for (const user of users) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(user.email);
    if (!existing) {
      const passwordHash = await bcrypt.hash(user.password, 10);
      db.prepare(
        'INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(user.name, user.email, passwordHash, user.role, now);
      seededUsers += 1;
    }
  }

  const events = [
    {
      eventCode: 'CON-2026-01',
      name: 'Aurora Synthwave Night',
      venue: 'Starlight Amphitheater',
      category: 'concert',
      dateTime: futureIso(5, 20),
      ticketPrice: 68.0,
      seatsAvailable: 45,
      description: 'An immersive electronic music experience with live visual projections.',
    },
    {
      eventCode: 'CONF-2026-02',
      name: 'NextGen Architecture Summit',
      venue: 'Grand Metro Convention Hall',
      category: 'conference',
      dateTime: futureIso(12, 9),
      ticketPrice: 189.0,
      seatsAvailable: 120,
      description: 'Two-day deep dive into distributed systems, AI tooling, and resilient APIs.',
    },
    {
      eventCode: 'SPT-2026-03',
      name: 'Metropolitan Derby Finals',
      venue: 'Olympic Dome',
      category: 'sports',
      dateTime: futureIso(18, 17),
      ticketPrice: 95.5,
      seatsAvailable: 18,
      description: 'Championship showdown under the lights at the Olympic Dome.',
    },
    {
      eventCode: 'THT-2026-04',
      name: 'The Glass Orchestra',
      venue: 'Royal Lyric Playhouse',
      category: 'theatre',
      dateTime: futureIso(24, 19),
      ticketPrice: 112.0,
      seatsAvailable: 0,
      description: 'Critically acclaimed contemporary stage production with live chamber ensemble.',
    },
    {
      eventCode: 'CON-2026-05',
      name: 'Harbor Jazz & Blues Evening',
      venue: 'Blue Note Waterfront',
      category: 'concert',
      dateTime: futureIso(30, 20),
      ticketPrice: 54.0,
      seatsAvailable: 64,
      description: 'Acoustic quartet performances overlooking the harbor.',
    },
    {
      eventCode: 'CONF-2026-06',
      name: 'Design Systems Workshop',
      venue: 'Innovation Hub Auditorium',
      category: 'conference',
      dateTime: futureIso(40, 10),
      ticketPrice: 135.0,
      seatsAvailable: 30,
      description: 'Hands-on workshop on accessible UI engineering and Tailwind architecture.',
    },
  ];

  for (const event of events) {
    const existing = db.prepare('SELECT id FROM events WHERE event_code = ?').get(event.eventCode);
    if (!existing) {
      db.prepare(
        `INSERT INTO events
          (event_code, name, venue, category, event_date, ticket_price, seats_available, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.dateTime,
        event.ticketPrice,
        event.seatsAvailable,
        event.description,
        now,
        now,
      );
      seededEvents += 1;
    }
  }

  return { seededUsers, seededEvents };
}
