import type { DashboardFilterQuery } from '@avisena/shared';
import { emrSql } from '../db/index.js';

export const BPJS_PARTNER_ID = '42dcf6dd-dc5b-4a88-a99b-3f7baefc4708';

export interface EffectiveRevenueSummary {
  totalTarifRs: number;
  paidInvoiceCount: number;
  dailyTrend: { date: string; revenue: number; invoiceCount: number }[];
  paymentMethods: { method: string; total: number; count: number }[];
  serviceBreakdown: { service: string; total: number; count: number }[];
  serviceInsurerBreakdown: {
    service: string;
    partnerId: string | null;
    total: number;
    count: number;
  }[];
  serviceDailyRevenue: {
    date: string;
    service: string;
    total: number;
  }[];
}

export async function getEffectiveRevenueSummary(params: {
  startTs: string;
  endTs: string;
  filters: DashboardFilterQuery;
  servicePrefix?: 'OUT/%' | 'INP/%' | 'AER/%';
}): Promise<EffectiveRevenueSummary> {
  const { startTs, endTs, filters, servicePrefix } = params;

  const unitId = filters.unitId || undefined;
  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;

  const prefixFilter = servicePrefix
    ? emrSql`AND emr.register_no LIKE ${servicePrefix}`
    : emrSql``;

  const unitFilter = unitId
    ? emrSql`AND COALESCE(op.unit_id, inp.ward_id, emr.unit_id) = ${unitId}::uuid`
    : emrSql``;

  const doctorFilter = doctorId
    ? emrSql`AND COALESCE(op.doctor_id, inp.assigned_doctor_id, er.attendant_doctor_id) = ${doctorId}::uuid`
    : emrSql``;

  const insurerFilter = insurerId
    ? emrSql`AND ins.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  // Single-pass query:
  // 1) Pre-bounds inv.created_at by +-60 days so Postgres uses the created_at index
  // 2) Resolves patient_insurer_id directly from op/inp/er/emr (avoiding slow vw_emr_insurers lateral scan)
  // 3) Groups by (dt, method, service_name) once and aggregates in JS
  const rows = await emrSql`
    WITH revenue_base AS (
      SELECT
        (COALESCE(inv.sub_total, 0) + COALESCE(inv.service_fee_amount, 0))::float8 AS tarif_rs,
        COALESCE(NULLIF(TRIM(inv.payment_method), ''), 'LAINNYA') AS method,
        ins.company_partner_id::text AS partner_id,
        CASE
          WHEN emr.register_no LIKE 'OUT/%' THEN 'Rawat Jalan'
          WHEN emr.register_no LIKE 'INP/%' THEN 'Rawat Inap'
          WHEN emr.register_no LIKE 'AER/%' THEN 'IGD'
          WHEN emr.register_no LIKE 'MCS/%' THEN 'Penunjang Medis'
          WHEN emr.register_no LIKE 'PCY/%' THEN 'Farmasi'
          WHEN emr.register_no LIKE 'SRU/%' THEN 'Bedah'
          ELSE 'Lainnya'
        END AS service_name,
        CASE
          WHEN emr.register_no LIKE 'OUT/%' AND ins.company_partner_id = ${BPJS_PARTNER_ID}::uuid
            THEN COALESCE(op.treatment_date, inv.created_at)
          WHEN emr.register_no LIKE 'AER/%' AND ins.company_partner_id = ${BPJS_PARTNER_ID}::uuid
            THEN COALESCE(er.check_in_date, inv.created_at)
          WHEN emr.register_no LIKE 'INP/%'
            THEN COALESCE(inp.check_out_date, inv.created_at)
          ELSE inv.created_at
        END AS effective_at
      FROM invoices inv
      JOIN emr_episodes emr
        ON inv.emr_episode_id = emr.id
        AND emr.deleted_at IS NULL
        AND emr.status <> 'CANCELED'
      LEFT JOIN outpatients op ON op.emr_episode_id = emr.id AND op.deleted_at IS NULL
      LEFT JOIN inpatients inp ON inp.emr_episode_id = emr.id AND inp.deleted_at IS NULL
      LEFT JOIN ers er ON er.emr_episode_id = emr.id AND er.deleted_at IS NULL
      LEFT JOIN patient_insurers ins
        ON ins.id = COALESCE(op.insurer_id, inp.patient_insurer_id, er.patient_insurer_id, emr.patient_insurer_id)
      WHERE inv.deleted_at IS NULL
        AND inv.status = 'PAID'
        AND inv.created_at >= (${startTs}::timestamptz - interval '60 days')
        AND inv.created_at <= (${endTs}::timestamptz + interval '60 days')
        ${prefixFilter}
        ${unitFilter}
        ${doctorFilter}
        ${insurerFilter}
    )
    SELECT
      TO_CHAR(effective_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt,
      method,
      service_name,
      partner_id,
      COALESCE(SUM(tarif_rs), 0)::float8 AS revenue,
      COUNT(*)::int AS cnt
    FROM revenue_base
    WHERE effective_at >= ${startTs}::timestamptz
      AND effective_at <= ${endTs}::timestamptz
    GROUP BY dt, method, service_name, partner_id
    ORDER BY dt ASC
  `;

  let totalTarifRs = 0;
  let paidInvoiceCount = 0;
  const dailyMap = new Map<string, { date: string; revenue: number; invoiceCount: number }>();
  const methodMap = new Map<string, { method: string; total: number; count: number }>();
  const serviceMap = new Map<string, { service: string; total: number; count: number }>();
  const serviceInsurerMap = new Map<
    string,
    { service: string; partnerId: string | null; total: number; count: number }
  >();
  const serviceDailyMap = new Map<
    string,
    { date: string; service: string; total: number }
  >();

  for (const r of rows) {
    const partnerId = r.partner_id ? String(r.partner_id) : null;
    const siKey = `${r.service_name}__${partnerId ?? 'none'}`;
    const si = serviceInsurerMap.get(siKey) ?? {
      service: String(r.service_name),
      partnerId,
      total: 0,
      count: 0,
    };
    si.total += Number(r.revenue ?? 0);
    si.count += Number(r.cnt ?? 0);
    serviceInsurerMap.set(siKey, si);

    const sdKey = `${r.dt}__${r.service_name}`;
    const sd = serviceDailyMap.get(sdKey) ?? {
      date: String(r.dt),
      service: String(r.service_name),
      total: 0,
    };
    sd.total += Number(r.revenue ?? 0);
    serviceDailyMap.set(sdKey, sd);
  }

  for (const r of rows) {
    const dt = String(r.dt);
    const method = String(r.method);
    const service = String(r.service_name);
    const rev = Number(r.revenue ?? 0);
    const cnt = Number(r.cnt ?? 0);

    totalTarifRs += rev;
    paidInvoiceCount += cnt;

    const d = dailyMap.get(dt) ?? { date: dt, revenue: 0, invoiceCount: 0 };
    d.revenue += rev;
    d.invoiceCount += cnt;
    dailyMap.set(dt, d);

    const m = methodMap.get(method) ?? { method, total: 0, count: 0 };
    m.total += rev;
    m.count += cnt;
    methodMap.set(method, m);

    const s = serviceMap.get(service) ?? { service, total: 0, count: 0 };
    s.total += rev;
    s.count += cnt;
    serviceMap.set(service, s);
  }

  return {
    totalTarifRs,
    paidInvoiceCount,
    dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    paymentMethods: Array.from(methodMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 6),
    serviceBreakdown: Array.from(serviceMap.values()).sort((a, b) => b.total - a.total),
    serviceInsurerBreakdown: Array.from(serviceInsurerMap.values()).sort(
      (a, b) => b.total - a.total
    ),
    serviceDailyRevenue: Array.from(serviceDailyMap.values()),
  };
}
