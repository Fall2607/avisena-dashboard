import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import {
  DashboardFilterQuerySchema,
  RajalDayQuerySchema,
  SendReportEmailSchema,
} from '@avisena/shared';
import { withCache } from '../lib/cache.js';
import { getDashboardOverview } from '../services/dashboard.service.js';
import { getReferenceData } from '../services/reference.service.js';
import {
  getIgdOverview,
  getRajalDayDetail,
  getRajalOverview,
  getRanapOverview,
} from '../services/service-modules.service.js';
import { getDashboardReport } from '../services/report.service.js';
import { sendReportEmail } from '../services/mailer.service.js';
import { runDailyCutoffReportJob } from '../services/scheduler.service.js';

export const dashboardRoutes = new Hono();

dashboardRoutes.get('/filters', async (c) => {
  const refs = await getReferenceData();
  return c.json(refs.options);
});

dashboardRoutes.get(
  '/overview',
  zValidator('query', DashboardFilterQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`overview:${JSON.stringify(query)}`, () =>
      getDashboardOverview(query)
    );
    return c.json(data);
  }
);

dashboardRoutes.get(
  '/report',
  zValidator('query', DashboardFilterQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`report:${JSON.stringify(query)}`, () =>
      getDashboardReport(query)
    );
    return c.json(data);
  }
);

dashboardRoutes.post(
  '/report/email',
  zValidator('json', SendReportEmailSchema),
  async (c) => {
    const body = c.req.valid('json');
    const result = await sendReportEmail(body);
    return c.json({ ok: true, ...result });
  }
);

dashboardRoutes.post('/report/trigger-cutoff', async (c) => {
  const result = await runDailyCutoffReportJob();
  return c.json({ ok: true, result });
});

dashboardRoutes.get(
  '/rajal',
  zValidator('query', DashboardFilterQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`rajal:${JSON.stringify(query)}`, () =>
      getRajalOverview(query)
    );
    return c.json(data);
  }
);

dashboardRoutes.get(
  '/rajal/day',
  zValidator('query', RajalDayQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`rajal-day:${JSON.stringify(query)}`, () =>
      getRajalDayDetail(query.date, query)
    );
    return c.json(data);
  }
);

dashboardRoutes.get(
  '/ranap',
  zValidator('query', DashboardFilterQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`ranap:${JSON.stringify(query)}`, () =>
      getRanapOverview(query)
    );
    return c.json(data);
  }
);

dashboardRoutes.get(
  '/igd',
  zValidator('query', DashboardFilterQuerySchema),
  async (c) => {
    const query = c.req.valid('query');
    const data = await withCache(`igd:${JSON.stringify(query)}`, () =>
      getIgdOverview(query)
    );
    return c.json(data);
  }
);
