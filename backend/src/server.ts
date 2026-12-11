import 'dotenv/config';
import { createApp } from './app';
import { createDatabase } from './db/database';
import { seedDatabase } from './db/seedData';

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || 4000;
  const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const dbPath = process.env.DATABASE_PATH || './data/events.db';
  const adminInviteCode = process.env.ADMIN_INVITE_CODE || undefined;
  const corsOrigin = process.env.CORS_ORIGIN || '*';

  const db = createDatabase(dbPath);

  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const seeded = await seedDatabase(db);
    console.log(
      `Initialized empty database with ${seeded.seededUsers} users and ${seeded.seededEvents} sample events.`,
    );
  }

  const app = createApp(db, {
    jwtSecret,
    adminInviteCode,
    corsOrigin,
  });

  app.listen(port, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
