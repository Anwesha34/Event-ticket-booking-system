import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAuthUser, createTestContext, daysFromNow, type TestContext } from './helpers/testApp';

describe('Events API (/api/events)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await createAuthUser(ctx.app, {
      name: 'Admin',
      email: 'admin@events.test',
      isAdmin: true,
    });
    const user = await createAuthUser(ctx.app, {
      name: 'Customer',
      email: 'user@events.test',
    });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  const sampleEvent = (overrides: Record<string, unknown> = {}) => ({
    eventCode: 'CONF-2026-01',
    name: 'Global TypeScript Summit',
    venue: 'Grand Convention Center',
    category: 'conference',
    dateTime: daysFromNow(10),
    ticketPrice: 149.99,
    seatsAvailable: 200,
    description: 'Annual conference on modern TypeScript.',
    ...overrides,
  });

  describe('POST /api/events', () => {
    it('allows an admin to create a new event', async () => {
      const payload = sampleEvent();
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: 'CONF-2026-01',
        name: 'Global TypeScript Summit',
        venue: 'Grand Convention Center',
        category: 'conference',
        ticketPrice: 149.99,
        seatsAvailable: 200,
      });
    });

    it('rejects event creation by a non-admin user with 403 Forbidden', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEvent());

      expect(res.status).toBe(403);
    });

    it('rejects duplicate event codes (case-insensitive) with 409 Conflict', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'MUSIC-101' }));

      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'music-101', name: 'Another Concert' }));

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    });

    it('rejects invalid event fields (negative price, fractional seats, bad date)', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(
          sampleEvent({
            ticketPrice: -10,
            seatsAvailable: 5.5,
            dateTime: 'not-a-date',
          }),
        );

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTypeOf('string');
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events ordered chronologically', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'PAST-1', name: 'Past Show', dateTime: daysFromNow(-2) }));

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'FUT-2', name: 'Later Event', dateTime: daysFromNow(15) }));

      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'FUT-1', name: 'Sooner Event', dateTime: daysFromNow(3) }));

      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-1',
        'FUT-2',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const fixtures = [
        sampleEvent({
          eventCode: 'CON-1',
          name: 'Midnight Jazz Gala',
          venue: 'Blue Note Hall',
          category: 'concert',
          dateTime: daysFromNow(5),
          ticketPrice: 75,
        }),
        sampleEvent({
          eventCode: 'TECH-1',
          name: 'Cloud Native Conf',
          venue: 'Metro Arena',
          category: 'conference',
          dateTime: daysFromNow(12),
          ticketPrice: 220,
        }),
        sampleEvent({
          eventCode: 'SPT-1',
          name: 'Championship Finals',
          venue: 'Metro Arena',
          category: 'sports',
          dateTime: daysFromNow(20),
          ticketPrice: 120,
        }),
        sampleEvent({
          eventCode: 'OLD-1',
          name: 'Midnight Jazz Old',
          venue: 'Blue Note Hall',
          category: 'concert',
          dateTime: daysFromNow(-5),
          ticketPrice: 50,
        }),
      ];

      for (const fixture of fixtures) {
        await request(ctx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(fixture);
      }
    });

    it('filters upcoming events by name and venue', async () => {
      const byName = await request(ctx.app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-1']);

      const byVenue = await request(ctx.app)
        .get('/api/events/search?venue=metro')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'TECH-1',
        'SPT-1',
      ]);
    });

    it('filters by category, price range, and date range', async () => {
      const byCategory = await request(ctx.app)
        .get('/api/events/search?category=sports')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('SPT-1');

      const byPrice = await request(ctx.app)
        .get('/api/events/search?minPrice=100&maxPrice=250')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'TECH-1',
        'SPT-1',
      ]);

      const start = daysFromNow(10);
      const end = daysFromNow(15);
      const byDate = await request(ctx.app)
        .get(`/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['TECH-1']);
    });

    it('rejects invalid price range parameters with 400 Bad Request', async () => {
      const res = await request(ctx.app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows admin to update event details and preserves uniqueness check on eventCode', async () => {
      const create1 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'EVT-A' }));
      const create2 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'EVT-B', name: 'Event B' }));

      const id1 = create1.body.event.id;
      const id2 = create2.body.event.id;

      // Updating event 1 with its own code and new price succeeds
      const okRes = await request(ctx.app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-A', ticketPrice: 199.5, name: 'Updated Summit' });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.name).toBe('Updated Summit');
      expect(okRes.body.event.ticketPrice).toBe(199.5);

      // Updating event 2 with event 1's code fails with 409
      const dupRes = await request(ctx.app)
        .put(`/api/events/${id2}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'evt-a' });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/event code/i);
    });

    it('rejects update from non-admin with 403 and returns 404 for missing event', async () => {
      const userRes = await request(ctx.app)
        .put('/api/events/999')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(userRes.status).toBe(403);

      const missingRes = await request(ctx.app)
        .put('/api/events/999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });
      expect(missingRes.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows admin to delete an event and rejects non-admin or missing IDs', async () => {
      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent({ eventCode: 'DEL-1' }));
      const eventId = created.body.event.id;

      const userAttempt = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userAttempt.status).toBe(403);

      const delRes = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const listRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.body.events).toHaveLength(0);

      const secondDel = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(secondDel.status).toBe(404);
    });
  });
});
