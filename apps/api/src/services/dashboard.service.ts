import type { DashboardFilterQuery, DashboardOverview } from '@avisena/shared';
import { emrSql, masterSql } from '../db/index.js';
import { getReferenceData } from './reference.service.js';
import { getEffectiveRevenueSummary } from './revenue.service.js';

function formatDateWibYMD(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function resolveDateRange(startDate?: string, endDate?: string) {
  const now = new Date();
  const resolvedEnd = endDate ?? formatDateWibYMD(now);

  let resolvedStart = startDate;
  if (!resolvedStart) {
    const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
    resolvedStart = formatDateWibYMD(start);
  }

  const startTs = `${resolvedStart} 00:00:00+07`;
  const endTs = `${resolvedEnd} 23:59:59.999+07`;

  return { startDate: resolvedStart, endDate: resolvedEnd, startTs, endTs };
}

export async function getDashboardOverview(
  filters: DashboardFilterQuery
): Promise<DashboardOverview> {
  const range = resolveDateRange(filters.startDate, filters.endDate);
  const refs = await getReferenceData();

  const unitId = filters.unitId || undefined;
  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;

  const outpUnitFilter = unitId ? emrSql`AND unit_id = ${unitId}::uuid` : emrSql``;
  const outpDoctorFilter = doctorId ? emrSql`AND doctor_id = ${doctorId}::uuid` : emrSql``;
  const outpInsurerJoin = insurerId
    ? emrSql`JOIN patient_insurers pi ON pi.id = o.insurer_id AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const erDoctorFilter = doctorId ? emrSql`AND attendant_doctor_id = ${doctorId}::uuid` : emrSql``;
  const erInsurerJoin = insurerId
    ? emrSql`JOIN patient_insurers pi ON pi.id = e.patient_insurer_id AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const inpUnitFilter = unitId ? emrSql`AND ward_id = ${unitId}::uuid` : emrSql``;
  const inpDoctorFilter = doctorId ? emrSql`AND assigned_doctor_id = ${doctorId}::uuid` : emrSql``;
  const inpInsurerJoin = insurerId
    ? emrSql`JOIN patient_insurers pi ON pi.id = i.patient_insurer_id AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const invUnitFilter = unitId ? emrSql`AND unit_id = ${unitId}::uuid` : emrSql``;

  const [
    [activeInpatientRow],
    [prescriptionCountRow],
    revenueData,
    bedStatsRows,
    bedByUnitRows,
    outpatientSummaryRows,
    dailyErRows,
    dailyInpatientRows,
    topUnitRows,
    recentInvoiceRows,
  ] = await Promise.all([
    emrSql`
      WITH base AS MATERIALIZED (
        SELECT id, patient_insurer_id
        FROM inpatients
        WHERE deleted_at IS NULL
          AND status = 'INBED'
          ${inpUnitFilter}
          ${inpDoctorFilter}
      )
      SELECT COUNT(*)::int AS total
      FROM base i
      ${inpInsurerJoin}
    `,
    emrSql`
      SELECT COUNT(*)::int AS total
      FROM prescriptions
      WHERE deleted_at IS NULL
        AND created_at >= ${range.startTs}::timestamptz
        AND created_at <= ${range.endTs}::timestamptz
        ${invUnitFilter}
    `,
    getEffectiveRevenueSummary({
      startTs: range.startTs,
      endTs: range.endTs,
      filters,
    }),
    masterSql`
      SELECT b.status, COUNT(*)::int AS cnt
      FROM beds b
      LEFT JOIN rooms r ON b.room_id = r.id
      WHERE b.deleted_at IS NULL
        AND COALESCE(r.room_no, '') <> 'GARNET 3.5 (Transit)'
      GROUP BY b.status
    `,
    masterSql`
      SELECT
        COALESCE(u.name, 'Lainnya') AS unit_name,
        COUNT(*)::int AS total_beds,
        COUNT(*) FILTER (WHERE b.status = 'INBED')::int AS occupied_beds,
        COUNT(*) FILTER (WHERE b.status = 'AVAILABLE')::int AS available_beds
      FROM beds b
      LEFT JOIN rooms r ON b.room_id = r.id
      LEFT JOIN units u ON r.unit_id = u.id
      WHERE b.deleted_at IS NULL
        AND COALESCE(r.room_no, '') <> 'GARNET 3.5 (Transit)'
      GROUP BY u.name
      ORDER BY total_beds DESC
    `,
    emrSql`
      WITH base AS MATERIALIZED (
        SELECT treatment_date, insurer_id
        FROM outpatients
        WHERE deleted_at IS NULL
          AND treatment_date >= ${range.startTs}::timestamptz
          AND treatment_date <= ${range.endTs}::timestamptz
          ${outpUnitFilter}
          ${outpDoctorFilter}
      )
      SELECT
        TO_CHAR(o.treatment_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt,
        COUNT(*)::int AS cnt
      FROM base o
      ${outpInsurerJoin}
      GROUP BY dt
      ORDER BY dt ASC
    `,
    emrSql`
      WITH base AS MATERIALIZED (
        SELECT check_in_date, patient_insurer_id
        FROM ers
        WHERE deleted_at IS NULL
          AND check_in_date >= ${range.startTs}::timestamptz
          AND check_in_date <= ${range.endTs}::timestamptz
          ${erDoctorFilter}
      )
      SELECT
        TO_CHAR(e.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt,
        COUNT(*)::int AS cnt
      FROM base e
      ${erInsurerJoin}
      GROUP BY dt
      ORDER BY dt ASC
    `,
    emrSql`
      WITH base AS MATERIALIZED (
        SELECT check_in_date, patient_insurer_id
        FROM inpatients
        WHERE deleted_at IS NULL
          AND check_in_date >= ${range.startTs}::timestamptz
          AND check_in_date <= ${range.endTs}::timestamptz
          ${inpUnitFilter}
          ${inpDoctorFilter}
      )
      SELECT
        TO_CHAR(i.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt,
        COUNT(*)::int AS cnt
      FROM base i
      ${inpInsurerJoin}
      GROUP BY dt
      ORDER BY dt ASC
    `,
    emrSql`
      WITH base AS MATERIALIZED (
        SELECT unit_id, insurer_id
        FROM outpatients
        WHERE deleted_at IS NULL
          AND unit_id IS NOT NULL
          AND treatment_date >= ${range.startTs}::timestamptz
          AND treatment_date <= ${range.endTs}::timestamptz
          ${outpUnitFilter}
          ${outpDoctorFilter}
      )
      SELECT
        o.unit_id::text AS unit_id,
        COUNT(*)::int AS cnt
      FROM base o
      ${outpInsurerJoin}
      GROUP BY o.unit_id
      ORDER BY cnt DESC
      LIMIT 8
    `,
    emrSql`
      SELECT
        invoice_no,
        payor_name,
        (COALESCE(sub_total, 0) + COALESCE(service_fee_amount, 0))::float8 AS total,
        status,
        payment_method,
        created_at
      FROM invoices
      WHERE deleted_at IS NULL
        ${invUnitFilter}
      ORDER BY created_at DESC
      LIMIT 10
    `,
  ]);

  let totalBeds = 0;
  let availableBeds = 0;
  let occupiedBeds = 0;
  for (const row of bedStatsRows) {
    const cnt = Number(row.cnt ?? 0);
    totalBeds += cnt;
    if (row.status === 'AVAILABLE') availableBeds += cnt;
    if (row.status === 'INBED') occupiedBeds += cnt;
  }
  const borPercentage =
    totalBeds > 0 ? Number(((occupiedBeds / totalBeds) * 100).toFixed(1)) : 0;

  let totalOutpatients = 0;
  let totalEr = 0;

  const visitsMap = new Map<
    string,
    { date: string; outpatient: number; er: number; inpatient: number }
  >();
  const ensureDate = (dt: string) => {
    if (!visitsMap.has(dt)) {
      visitsMap.set(dt, { date: dt, outpatient: 0, er: 0, inpatient: 0 });
    }
    return visitsMap.get(dt)!;
  };
  for (const r of outpatientSummaryRows) {
    const cnt = Number(r.cnt ?? 0);
    totalOutpatients += cnt;
    ensureDate(String(r.dt)).outpatient = cnt;
  }
  for (const r of dailyErRows) {
    const cnt = Number(r.cnt ?? 0);
    totalEr += cnt;
    ensureDate(String(r.dt)).er = cnt;
  }
  for (const r of dailyInpatientRows) {
    ensureDate(String(r.dt)).inpatient = Number(r.cnt ?? 0);
  }
  const dailyVisits = Array.from(visitsMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    range: {
      startDate: range.startDate,
      endDate: range.endDate,
    },
    summary: {
      totalOutpatients,
      totalEr,
      activeInpatients: Number(activeInpatientRow?.total ?? 0),
      totalBeds,
      availableBeds,
      occupiedBeds,
      borPercentage,
      totalRevenue: revenueData.totalTarifRs,
      paidInvoicesCount: revenueData.paidInvoiceCount,
      totalPrescriptions: Number(prescriptionCountRow?.total ?? 0),
    },
    dailyVisits,
    revenueTrend: revenueData.dailyTrend,
    topUnits: topUnitRows.map((r) => ({
      unitId: String(r.unit_id),
      unitName: refs.unitMap.get(String(r.unit_id)) ?? 'Unit Tidak Diketahui',
      count: Number(r.cnt ?? 0),
    })),
    paymentMethods: revenueData.paymentMethods,
    serviceBreakdown: revenueData.serviceBreakdown,
    bedOccupancyByUnit: bedByUnitRows.map((r) => {
      const total = Number(r.total_beds ?? 0);
      const occupied = Number(r.occupied_beds ?? 0);
      const available = Number(r.available_beds ?? 0);
      return {
        unitName: String(r.unit_name),
        totalBeds: total,
        occupiedBeds: occupied,
        availableBeds: available,
        borPercentage:
          total > 0 ? Number(((occupied / total) * 100).toFixed(1)) : 0,
      };
    }),
    recentInvoices: recentInvoiceRows.map((r) => ({
      invoiceNo: String(r.invoice_no ?? '-'),
      payorName: r.payor_name ? String(r.payor_name) : null,
      total: Number(r.total ?? 0),
      status: String(r.status ?? '-'),
      paymentMethod: r.payment_method ? String(r.payment_method) : null,
      createdAt: new Date(r.created_at).toISOString(),
    })),
  };
}
