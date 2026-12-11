import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/db/seedData';
import { createAuthUser, createTestContext, daysFromNow, type TestContext } from './helpers/testApp';

describe('Edge Cases, Validation, and Seeding', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('returns 200 on /api/health and 404 on unknown routes', async () => {
    const health = await request(ctx.app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    const missing = await request(ctx.app).get('/api/unknown-endpoint');
    expect(missing.status).toBe(404);
  });

  it('rejects malformed JSON bodies with 400 Bad Request', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "bad-json"');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid json/i);
  });

  it('rejects non-numeric IDs on event and booking endpoints with 400', async () => {
    const { token } = await createAuthUser(ctx.app, { email: 'check@test.dev' });

    const bookRes = await request(ctx.app)
      .post('/api/events/abc/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(400);

    const cancelRes = await request(ctx.app)
      .post('/api/bookings/not-an-id/cancel')
      .set('Authorization', `Bearer ${token}`);
    expect(cancelRes.status).toBe(400);
  });

  it('allows admins to query past events via includePast=true while hiding them for normal users', async () => {
    const admin = await createAuthUser(ctx.app, { email: 'admin@edge.dev', isAdmin: true });
    const user = await createAuthUser(ctx.app, { email: 'user@edge.dev' });

    await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        eventCode: 'PAST-99',
        name: 'Archived Gala',
        venue: 'Old Hall',
        category: 'concert',
        dateTime: daysFromNow(-3),
        ticketPrice: 25,
        seatsAvailable: 10,
      });

    const userList = await request(ctx.app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${user.token}`);
    expect(userList.status).toBe(200);
    expect(userList.body.events).toHaveLength(0);

    const adminList = await request(ctx.app)
      .get('/api/events?includePast=true')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.events).toHaveLength(1);
    expect(adminList.body.events[0].eventCode).toBe('PAST-99');
  });

  it('rejects invalid date range and invalid q/date search inputs cleanly', async () => {
    const { token } = await createAuthUser(ctx.app, { email: 'search@edge.dev' });

    const badDate = await request(ctx.app)
      .get('/api/events/search?startDate=invalid-date')
      .set('Authorization', `Bearer ${token}`);
    expect(badDate.status).toBe(400);

    const invertedDates = await request(ctx.app)
      .get('/api/events/search?startDate=2027-05-10&endDate=2027-05-01')
      .set('Authorization', `Bearer ${token}`);
    expect(invertedDates.status).toBe(400);
  });

  it('seeds demo users and events idempotently', async () => {
    const first = await seedDatabase(ctx.db);
    expect(first.seededUsers).toBe(2);
    expect(first.seededEvents).toBe(6);

    const second = await seedDatabase(ctx.db);
    expect(second.seededUsers).toBe(0);
    expect(second.seededEvents).toBe(0);

    const loginRes = await request(ctx.app).post('/api/auth/login').send({
      email: 'admin@ticketflow.dev',
      password: 'Admin@1234',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('admin');
  });
});
