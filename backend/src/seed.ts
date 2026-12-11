import 'dotenv/config';
import { createDatabase } from './db/database';
import { seedDatabase } from './db/seedData';

async function main(): Promise<void> {
  const dbPath = process.env.DATABASE_PATH || './data/events.db';
  const db = createDatabase(dbPath);
  const result = await seedDatabase(db);
  console.log(
    `Seed complete (${dbPath}): added ${result.seededUsers} users and ${result.seededEvents} events.`,
  );
  db.close();
}

main().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});
