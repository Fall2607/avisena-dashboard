import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { emrSql, masterSql } from './db/index.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { startReportScheduler } from './services/scheduler.service.js';

const app = new Hono();

app.use('*', logger());
app.use(
  '*',
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

app.get('/health', async (c) => {
  try {
    await Promise.all([emrSql`SELECT 1`, masterSql`SELECT 1`]);
    return c.json({ status: 'ok', databases: ['sirs_emr', 'sirs_masterdata'] });
  } catch (err) {
    return c.json(
      {
        status: 'error',
        message: err instanceof Error ? err.message : 'Database connection failed',
      },
      500
    );
  }
});

app.route('/api/dashboard', dashboardRoutes);

const port = Number(process.env.PORT ?? 4000);
console.log(`Avisena API server running on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});

startReportScheduler();
