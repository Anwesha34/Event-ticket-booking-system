import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAuthUser, createTestContext, daysFromNow, type TestContext } from './helpers/testApp';

describe('Bookings & Seat Management API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let aliceToken: string;
  let bobToken: string;
  let upcomingEventId: number;
  let pastEventId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await createAuthUser(ctx.app, {
      name: 'Admin',
      email: 'admin@bookings.test',
      isAdmin: true,
    });
    const alice = await createAuthUser(ctx.app, {
      name: 'Alice',
      email: 'alice@bookings.test',
    });
    const bob = await createAuthUser(ctx.app, {
      name: 'Bob',
      email: 'bob@bookings.test',
    });
    adminToken = admin.token;
    aliceToken = alice.token;
    bobToken = bob.token;

    const upcomingRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'LIVE-2026',
        name: 'Symphony Under Stars',
        venue: 'City Amphitheater',
        category: 'concert',
        dateTime: daysFromNow(7),
        ticketPrice: 49.5,
        seatsAvailable: 10,
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-2025',
        name: 'Yesterday Theatre',
        venue: 'Old Playhouse',
        category: 'theatre',
        dateTime: daysFromNow(-1),
        ticketPrice: 35,
        seatsAvailable: 20,
      });
    pastEventId = pastRes.body.event.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, deducts available seats, and computes totalPrice at booking time', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        id: expect.any(Number),
        eventId: upcomingEventId,
        tickets: 3,
        unitPrice: 49.5,
        totalPrice: 148.5,
        status: 'confirmed',
      });
      expect(bookRes.body.booking.bookedAt).toBeTypeOf('string');

      // Verify seatsAvailable decreased from 10 to 7
      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(7);

      // Update event price later — existing booking must keep original totalPrice
      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99 });

      const myBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(148.5);
    });

    it('rejects invalid ticket counts (0, negative, fractional, non-numeric) without altering seats', async () => {
      const invalidPayloads = [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}];

      for (const payload of invalidPayloads) {
        const res = await request(ctx.app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send(payload);
        expect(res.status).toBe(400);
        expect(res.body.error).toBeTypeOf('string');
      }

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);
    });

    it('rejects booking more tickets than available seats without changing seats', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seats/i);

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);
    });

    it('rejects booking a past event', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|already started/i);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(ctx.app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats to an event and rejects non-admin or invalid seat counts', async () => {
      const userAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ seats: 50 });
      expect(userAttempt.status).toBe(403);

      const invalidAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(invalidAttempt.status).toBe(400);

      const okRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.seatsAvailable).toBe(60);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('lists only the logged-in user bookings with event details', async () => {
      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });

      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 4 });

      const aliceBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(aliceBookings.status).toBe(200);
      expect(aliceBookings.body.bookings).toHaveLength(1);
      expect(aliceBookings.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 99,
        status: 'confirmed',
        event: {
          id: upcomingEventId,
          eventCode: 'LIVE-2026',
          name: 'Symphony Under Stars',
        },
      });
    });

    it('cancels a booking, restores seats, and prevents cancelling twice', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');
      expect(cancelRes.body.booking.cancelledAt).toBeTypeOf('string');

      // Seats restored to 10
      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(eventsRes.body.events[0].seatsAvailable).toBe(10);

      // Cannot cancel twice
      const secondCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);

      // Seats still 10 (not double-restored)
      const eventsAfter = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(eventsAfter.body.events[0].seatsAvailable).toBe(10);
    });

    it('forbids another user (even admin) from cancelling someone else booking', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      const bobAttempt = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobAttempt.status).toBe(403);

      const adminAttempt = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminAttempt.status).toBe(403);
    });

    it('prevents cancelling a booking after the event has started', async () => {
      // Create an event starting in 10 seconds, book it, then move its date into the past
      const soonRes = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SOON-1',
          name: 'Starting Soon Show',
          venue: 'Main Stage',
          category: 'concert',
          dateTime: daysFromNow(1),
          ticketPrice: 40,
          seatsAvailable: 10,
        });
      const eventId = soonRes.body.event.id;

      const bookRes = await request(ctx.app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      // Simulate time passing by updating event date to the past
      await request(ctx.app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: daysFromNow(-1) });

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|passed/i);
    });
  });
});
