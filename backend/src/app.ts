import cors from 'cors';
import express, { type Express } from 'express';
import type { AppDatabase } from './db/database';
import { createAuthMiddleware } from './middleware/auth';
import { createAuthRouter } from './routes/authRoutes';
import { AuthService } from './services/authService';
import type { AppConfig } from './types';
import { errorHandler } from './utils/errors';

/**
 * Constructs and configures the Express application with injected database and config.
 */
export function createApp(db: AppDatabase, config: AppConfig): Express {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin ?? '*',
    }),
  );
  app.use(express.json());

  const authenticate = createAuthMiddleware(config.jwtSecret);
  const authService = new AuthService(db, config.jwtSecret, config.adminInviteCode);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authService));

  // Protected events route placeholder (full events CRUD implemented in next TDD step)
  app.get('/api/events', authenticate, (_req, res) => {
    res.status(200).json({ events: [] });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
