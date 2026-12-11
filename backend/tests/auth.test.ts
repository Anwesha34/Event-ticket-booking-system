import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './helpers/testApp';

describe('Auth API (POST /api/auth/register & POST /api/auth/login)', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT and sanitized user object', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'securePassword123',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toEqual({
        id: expect.any(Number),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password_hash).toBeUndefined();
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Alice Clone',
        email: 'ALICE@example.com',
        password: 'password456',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it('rejects invalid input (bad email, short password, missing name)', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTypeOf('string');
    });

    it('prevents self-assigning admin role without a valid admin invite code', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'password123',
        role: 'admin',
      });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/admin/i);
    });

    it('allows registering an admin when valid adminInviteCode is provided', async () => {
      const res = await request(ctx.app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'adminPassword123',
        adminInviteCode: 'TEST_ADMIN_INVITE',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('admin');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(ctx.app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'mySecretPassword',
      });
    });

    it('logs in an existing user with valid credentials', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'mySecretPassword',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toEqual({
        id: expect.any(Number),
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'user',
      });
    });

    it('rejects incorrect password with 401 Unauthorized', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'wrongPassword',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('rejects unknown email with 401 Unauthorized', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'mySecretPassword',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('rejects missing credentials with 400 Bad Request', async () => {
      const res = await request(ctx.app).post('/api/auth/login').send({
        email: 'bob@example.com',
      });

      expect(res.status).toBe(400);
    });
  });

  describe('Authentication middleware', () => {
    it('rejects unauthenticated requests to protected routes with 401', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('rejects invalid bearer token with 401', async () => {
      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
    });
  });
});
