import express from 'express';
import { query } from './db/pool.js';
import { v1Router } from './routes.js';
import { notFoundHandler, errorHandler } from './middlewares/error-handler.js';

// Séparé de server.js pour que les tests importent l'app sans ouvrir de port.
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.use('/v1', v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
