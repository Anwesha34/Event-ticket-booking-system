import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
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
