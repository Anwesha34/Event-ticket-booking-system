import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDatabase, type AppDatabase } from '../../src/db/database';

export interface TestContext {
  app: Express;
  db: AppDatabase;
  dbPath: string;
  cleanup: () => void;
}

/**
 * Creates an isolated file-backed SQLite database and Express app instance for tests.
 */
export function createTestContext(): TestContext {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'etbs-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  const db = createDatabase(dbPath);
  const app = createApp(db, {
    jwtSecret: 'test-jwt-secret-key',
    adminInviteCode: 'TEST_ADMIN_INVITE',
  });

  return {
    app,
    db,
    dbPath,
    cleanup: () => {
      db.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

/**
 * Registers and returns credentials + JWT for a regular or admin test user.
 */
export async function createAuthUser(
  app: Express,
  options: { name?: string; email: string; password?: string; isAdmin?: boolean },
): Promise<{ token: string; userId: number }> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: options.name ?? 'Test User',
      email: options.email,
      password: options.password ?? 'password123',
      ...(options.isAdmin ? { adminInviteCode: 'TEST_ADMIN_INVITE' } : {}),
    });

  return {
    token: res.body.token as string,
    userId: res.body.user.id as number,
  };
}

/**
 * Returns an ISO timestamp offset from now by the given number of days.
 */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}
