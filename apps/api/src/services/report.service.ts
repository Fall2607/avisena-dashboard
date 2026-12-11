import type {
  DashboardFilterQuery,
  DashboardReport,
  ReportDailyDoctorRow,
  ReportDailyItem,
  ReportDoctorRow,
  ReportInsurerCount,
  ReportRevenueInsurerRow,
  ReportServiceDailyRow,
  ReportServiceSection,
} from '@avisena/shared';
import { emrSql } from '../db/index.js';
import { resolveDateRange } from './dashboard.service.js';
import { getReferenceData } from './reference.service.js';
import { getEffectiveRevenueSummary } from './revenue.service.js';

function resolveInsurerName(
  partnerId: string | null | undefined,
  insurerMap: Map<string, string>
): string {
  return partnerId
    ? insurerMap.get(String(partnerId)) ?? 'Penjamin Lainnya'
    : 'Umum / Pribadi';
}

function aggregateServiceVisits(params: {
  rows: Record<string, unknown>[];
  doctorKey: string;
  secondaryKey: string;
  secondaryValueCheck?: (val: unknown) => boolean;
  doctorMap: Map<string, string>;
  insurerMap: Map<string, string>;
  fallbackDoctorName: string;
}) {
  const {
    rows,
    doctorKey,
    secondaryKey,
    secondaryValueCheck,
    doctorMap,
    insurerMap,
    fallbackDoctorName,
  } = params;

  const uniquePatients = new Set<string>();
  let secondaryCount = 0;

  const insurerTotals = new Map<string, number>();
  const docTotals = new Map<
    string,
    {
      doctorName: string;
      total: number;
      secondary: number;
      insurers: Map<string, number>;
    }
  >();

  for (const r of rows) {
    if (r.patient_id) uniquePatients.add(String(r.patient_id));
    const isSecondary = secondaryValueCheck
      ? secondaryValueCheck(r[secondaryKey])
      : Boolean(r[secondaryKey]);
    if (isSecondary) secondaryCount += 1;

    const insName = resolveInsurerName(
      r.company_partner_id ? String(r.company_partner_id) : null,
      insurerMap
    );
    insurerTotals.set(insName, (insurerTotals.get(insName) ?? 0) + 1);

    const docId = r[doctorKey] ? String(r[doctorKey]) : 'unassigned';
    const docName =
      docId === 'unassigned'
        ? fallbackDoctorName
        : doctorMap.get(docId) ?? fallbackDoctorName;

    const d = docTotals.get(docId) ?? {
      doctorName: docName,
      total: 0,
      secondary: 0,
      insurers: new Map<string, number>(),
    };
    d.total += 1;
    if (isSecondary) d.secondary += 1;
    d.insurers.set(insName, (d.insurers.get(insName) ?? 0) + 1);
    docTotals.set(docId, d);
  }

  const visitsByInsurer: ReportInsurerCount[] = Array.from(insurerTotals.entries())
    .map(([insurerName, count]) => ({ insurerName, count }))
    .sort((a, b) => b.count - a.count);

  const doctors: ReportDoctorRow[] = Array.from(docTotals.values())
    .map((d) => ({
      doctorName: d.doctorName,
      total: d.total,
      secondary: d.secondary,
      insurers: Array.from(d.insurers.entries())
        .map(([insurerName, count]) => ({ insurerName, count }))
        .sort((a, b) => b.count - a.count),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    totalVisits: rows.length,
    uniquePatients: uniquePatients.size,
    secondaryCount,
    visitsByInsurer,
    doctors,
  };
}

export async function getDashboardReport(
  filters: Pick<DashboardFilterQuery, 'startDate' | 'endDate' | 'insurerId'>
): Promise<DashboardReport> {
  const range = resolveDateRange(filters.startDate, filters.endDate);
  const refs = await getReferenceData();
  const insurerId = filters.insurerId || undefined;

  const iFilter = insurerId
    ? emrSql`AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const [
    rajalRows,
    ranapRows,
    igdRows,
    [careDaysRow],
    [erTurnaroundRow],
    [queueTimeRow],
    revenueData,
  ] = await Promise.all([
    emrSql`
      WITH outp_base AS MATERIALIZED (
        SELECT
          o.patient_id,
          o.doctor_id,
          o.insurer_id,
          COALESCE(o.is_inpatient, false) AS is_inpatient,
          (o.is_online_registration = true OR o.mjkn_kode_poli IS NOT NULL) AS is_online,
          TO_CHAR(o.treatment_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM outpatients o
        WHERE o.deleted_at IS NULL
          AND o.treatment_date >= ${range.startTs}::timestamptz
          AND o.treatment_date <= ${range.endTs}::timestamptz
      )
      SELECT
        b.patient_id::text AS patient_id,
        b.doctor_id::text AS doctor_id,
        b.is_inpatient,
        b.is_online,
        b.dt,
        pi.company_partner_id::text AS company_partner_id
      FROM outp_base b
      LEFT JOIN patient_insurers pi ON b.insurer_id = pi.id
      WHERE 1=1
        ${iFilter}
    `,
    emrSql`
      WITH inp_base AS MATERIALIZED (
        SELECT
          i.patient_id,
          i.assigned_doctor_id,
          i.patient_insurer_id,
          COALESCE(i.status, '-') AS status,
          COALESCE(i.receive_via::text, '-') AS receive_via,
          TO_CHAR(i.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM inpatients i
        WHERE i.deleted_at IS NULL
          AND i.check_in_date >= ${range.startTs}::timestamptz
          AND i.check_in_date <= ${range.endTs}::timestamptz
      )
      SELECT
        b.patient_id::text AS patient_id,
        b.assigned_doctor_id::text AS doctor_id,
        b.status,
        b.receive_via,
        b.dt,
        pi.company_partner_id::text AS company_partner_id
      FROM inp_base b
      LEFT JOIN patient_insurers pi ON b.patient_insurer_id = pi.id
      WHERE 1=1
        ${iFilter}
    `,
    emrSql`
      WITH er_base AS MATERIALIZED (
        SELECT
          e.emr_episode_id,
          e.patient_id,
          e.attendant_doctor_id,
          e.patient_insurer_id,
          COALESCE(e.is_inpatient, false) AS is_inpatient,
          TO_CHAR(e.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM ers e
        WHERE e.deleted_at IS NULL
          AND e.check_in_date >= ${range.startTs}::timestamptz
          AND e.check_in_date <= ${range.endTs}::timestamptz
      ),
      igd_notes AS MATERIALIZED (
        SELECT DISTINCT ON (notes.emr_episode_id)
          notes.emr_episode_id,
          notes.created_by AS first_doctor_id
        FROM (
          SELECT n.emr_episode_id, n.created_by, n.created_at
          FROM integrated_notes n
          WHERE n.deleted_at IS NULL
            AND n.created_by = ANY(${refs.doctorIds}::uuid[])
            AND n.emr_episode_id IN (SELECT emr_episode_id FROM er_base WHERE emr_episode_id IS NOT NULL)
          UNION ALL
          SELECT a.emr_episode_id, a.created_by, a.created_at
          FROM anamnesas a
          WHERE a.deleted_at IS NULL
            AND a.created_by = ANY(${refs.doctorIds}::uuid[])
            AND a.emr_episode_id IN (SELECT emr_episode_id FROM er_base WHERE emr_episode_id IS NOT NULL)
        ) notes
        ORDER BY notes.emr_episode_id, notes.created_at ASC
      )
      SELECT
        b.patient_id::text AS patient_id,
        COALESCE(n.first_doctor_id, b.attendant_doctor_id)::text AS doctor_id,
        b.is_inpatient,
        b.dt,
        pi.company_partner_id::text AS company_partner_id
      FROM er_base b
      LEFT JOIN igd_notes n ON b.emr_episode_id = n.emr_episode_id
      LEFT JOIN patient_insurers pi ON b.patient_insurer_id = pi.id
      WHERE 1=1
        ${iFilter}
    `,
    emrSql`
      SELECT
        COALESCE(
          SUM(
            GREATEST(
              0,
              EXTRACT(
                EPOCH FROM (
                  LEAST(COALESCE(i.check_out_date, ${range.endTs}::timestamptz), ${range.endTs}::timestamptz)
                  - GREATEST(i.check_in_date, ${range.startTs}::timestamptz)
                )
              ) / 86400.0
            )
          ),
          0
        )::float8 AS care_days,
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (i.check_out_date - i.check_in_date)) / 86400.0)
          FILTER (WHERE i.check_out_date IS NOT NULL AND i.check_in_date IS NOT NULL),
          0
        )::float8 AS avg_los_days
      FROM inpatients i
      WHERE i.deleted_at IS NULL
        AND i.check_in_date <= ${range.endTs}::timestamptz
        AND (
          i.check_out_date >= ${range.startTs}::timestamptz
          OR (i.check_out_date IS NULL AND i.status = 'INBED')
        )
    `,
    emrSql`
      SELECT
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (e.checkout_time - e.check_in_date)) / 60.0)
          FILTER (WHERE e.checkout_time > e.check_in_date AND EXTRACT(EPOCH FROM (e.checkout_time - e.check_in_date)) < 86400),
          0
        )::float8 AS avg_er_stay_min
      FROM ers e
      WHERE e.deleted_at IS NULL
        AND e.check_in_date >= ${range.startTs}::timestamptz
        AND e.check_in_date <= ${range.endTs}::timestamptz
    `,
    emrSql`
      SELECT
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (paid_at - created_at)) / 60.0)
          FILTER (WHERE paid_at > created_at AND EXTRACT(EPOCH FROM (paid_at - created_at)) < 43200),
          0
        )::float8 AS avg_queue_to_paid_min
      FROM queues
      WHERE deleted_at IS NULL
        AND created_at >= ${range.startTs}::timestamptz
        AND created_at <= ${range.endTs}::timestamptz
    `,
    getEffectiveRevenueSummary({
      startTs: range.startTs,
      endTs: range.endTs,
      filters: {
        startDate: range.startDate,
        endDate: range.endDate,
        insurerId,
      },
    }),
  ]);

  const rajalAgg = aggregateServiceVisits({
    rows: rajalRows,
    doctorKey: 'doctor_id',
    secondaryKey: 'is_inpatient',
    doctorMap: refs.doctorMap,
    insurerMap: refs.insurerMap,
    fallbackDoctorName: 'Dokter Belum Terisi',
  });

  const ranapAgg = aggregateServiceVisits({
    rows: ranapRows,
    doctorKey: 'doctor_id',
    secondaryKey: 'status',
    secondaryValueCheck: (val) => String(val) === 'CHECKOUT',
    doctorMap: refs.doctorMap,
    insurerMap: refs.insurerMap,
    fallbackDoctorName: 'Dokter Belum Terisi',
  });

  const igdAgg = aggregateServiceVisits({
    rows: igdRows,
    doctorKey: 'doctor_id',
    secondaryKey: 'is_inpatient',
    doctorMap: refs.doctorMap,
    insurerMap: refs.insurerMap,
    fallbackDoctorName: 'Dokter Jaga / Belum Terisi',
  });

  const getRevForService = (serviceLabel: string) => {
    const srv = revenueData.serviceBreakdown.find((s) => s.service === serviceLabel);
    const byInsurerMap = new Map<string, { revenue: number; invoiceCount: number }>();

    for (const item of revenueData.serviceInsurerBreakdown) {
      if (item.service !== serviceLabel) continue;
      const insName = resolveInsurerName(item.partnerId, refs.insurerMap);
      const cur = byInsurerMap.get(insName) ?? { revenue: 0, invoiceCount: 0 };
      cur.revenue += item.total;
      cur.invoiceCount += item.count;
      byInsurerMap.set(insName, cur);
    }

    const revenueByInsurer: ReportRevenueInsurerRow[] = Array.from(byInsurerMap.entries())
      .map(([insurerName, v]) => ({
        insurerName,
        revenue: v.revenue,
        invoiceCount: v.invoiceCount,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      totalRevenue: srv?.total ?? 0,
      paidInvoiceCount: srv?.count ?? 0,
      revenueByInsurer,
    };
  };

  const rajalRev = getRevForService('Rawat Jalan');
  const ranapRev = getRevForService('Rawat Inap');
  const igdRev = getRevForService('IGD');

  const buildServiceDailyRows = (
    rows: Record<string, unknown>[],
    serviceLabel: string,
    fallbackDoc: string,
    getMetrics: (r: Record<string, unknown>) => { a: boolean; b: boolean; secondary: boolean }
  ): ReportServiceDailyRow[] => {
    const revByDate = new Map<string, number>();
    for (const sd of revenueData.serviceDailyRevenue) {
      if (sd.service === serviceLabel) {
        revByDate.set(sd.date, (revByDate.get(sd.date) ?? 0) + sd.total);
      }
    }

    const dayMap = new Map<
      string,
      {
        date: string;
        totalVisits: number;
        metricA: number;
        metricB: number;
        revenue: number;
        docMap: Map<
          string,
          {
            doctorName: string;
            total: number;
            secondary: number;
            insurers: Map<string, number>;
          }
        >;
      }
    >();

    const ensure = (dt: string) => {
      let cur = dayMap.get(dt);
      if (!cur) {
        cur = {
          date: dt,
          totalVisits: 0,
          metricA: 0,
          metricB: 0,
          revenue: revByDate.get(dt) ?? 0,
          docMap: new Map(),
        };
        dayMap.set(dt, cur);
      }
      return cur;
    };

    for (const r of rows) {
      const dt = String(r.dt);
      const cur = ensure(dt);
      cur.totalVisits += 1;
      const m = getMetrics(r);
      if (m.a) cur.metricA += 1;
      if (m.b) cur.metricB += 1;

      const docId = r.doctor_id ? String(r.doctor_id) : 'unassigned';
      const docName =
        docId === 'unassigned'
          ? fallbackDoc
          : refs.doctorMap.get(docId) ?? fallbackDoc;
      const insName = resolveInsurerName(
        r.company_partner_id ? String(r.company_partner_id) : null,
        refs.insurerMap
      );

      const dEntry = cur.docMap.get(docId) ?? {
        doctorName: docName,
        total: 0,
        secondary: 0,
        insurers: new Map<string, number>(),
      };
      dEntry.total += 1;
      if (m.secondary) dEntry.secondary += 1;
      dEntry.insurers.set(insName, (dEntry.insurers.get(insName) ?? 0) + 1);
      cur.docMap.set(docId, dEntry);
    }

    for (const [dt] of revByDate.entries()) {
      ensure(dt);
    }

    return Array.from(dayMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        date: d.date,
        totalVisits: d.totalVisits,
        metricA: d.metricA,
        metricB: d.metricB,
        revenue: d.revenue,
        doctors: Array.from(d.docMap.values())
          .map((doc) => ({
            doctorName: doc.doctorName,
            total: doc.total,
            secondary: doc.secondary,
            insurers: Array.from(doc.insurers.entries())
              .map(([insurerName, count]) => ({ insurerName, count }))
              .sort((a, b) => b.count - a.count),
          }))
          .sort((a, b) => b.total - a.total),
      }));
  };

  const rajalDaily = buildServiceDailyRows(
    rajalRows,
    'Rawat Jalan',
    'Dokter Belum Terisi',
    (r) => ({
      a: Boolean(r.is_online),
      b: Boolean(r.is_inpatient),
      secondary: Boolean(r.is_inpatient),
    })
  );
  const ranapDaily = buildServiceDailyRows(
    ranapRows,
    'Rawat Inap',
    'Dokter Belum Terisi',
    (r) => ({
      a: String(r.status) === 'CHECKOUT',
      b: String(r.receive_via) === 'er',
      secondary: String(r.status) === 'CHECKOUT',
    })
  );
  const igdDaily = buildServiceDailyRows(
    igdRows,
    'IGD',
    'Dokter Jaga / Belum Terisi',
    (r) => ({
      a: !Boolean(r.is_inpatient),
      b: Boolean(r.is_inpatient),
      secondary: Boolean(r.is_inpatient),
    })
  );

  // Fixed 150 beds denominator for management report until SIMRS masterdata is adjusted
  const totalBeds = 150;
  const periodDays = Math.max(
    1,
    Math.round(
      (new Date(range.endDate).getTime() - new Date(range.startDate).getTime()) /
        86400000
    ) + 1
  );
  const careDays = Number(careDaysRow?.care_days ?? 0);
  const bedDaysCapacity = totalBeds * periodDays;
  const borPeriodPercentage =
    bedDaysCapacity > 0
      ? Number(((careDays / bedDaysCapacity) * 100).toFixed(1))
      : 0;
  const btoTimes =
    totalBeds > 0 ? Number((ranapAgg.secondaryCount / totalBeds).toFixed(2)) : 0;
  const toiDays =
    ranapAgg.secondaryCount > 0 && bedDaysCapacity > careDays
      ? Number(((bedDaysCapacity - careDays) / ranapAgg.secondaryCount).toFixed(1))
      : 0;

  const sections: ReportServiceSection[] = [
    {
      key: 'rajal',
      title: 'Rawat Jalan (Rajal)',
      totalVisits: rajalAgg.totalVisits,
      uniquePatients: rajalAgg.uniquePatients,
      secondaryLabel: 'Naik Ranap',
      secondaryCount: rajalAgg.secondaryCount,
      totalRevenue: rajalRev.totalRevenue,
      paidInvoiceCount: rajalRev.paidInvoiceCount,
      arpp:
        rajalAgg.totalVisits > 0
          ? Math.round(rajalRev.totalRevenue / rajalAgg.totalVisits)
          : 0,
      avgTurnaroundMin: Number(
        Number(queueTimeRow?.avg_queue_to_paid_min ?? 0).toFixed(1)
      ),
      visitsByInsurer: rajalAgg.visitsByInsurer,
      revenueByInsurer: rajalRev.revenueByInsurer,
      doctors: rajalAgg.doctors,
      dailyRows: rajalDaily,
    },
    {
      key: 'ranap',
      title: 'Rawat Inap (Ranap)',
      totalVisits: ranapAgg.totalVisits,
      uniquePatients: ranapAgg.uniquePatients,
      secondaryLabel: 'Pasien Pulang',
      secondaryCount: ranapAgg.secondaryCount,
      totalRevenue: ranapRev.totalRevenue,
      paidInvoiceCount: ranapRev.paidInvoiceCount,
      arpp:
        ranapAgg.totalVisits > 0
          ? Math.round(ranapRev.totalRevenue / ranapAgg.totalVisits)
          : 0,
      ranapIndicators: {
        totalBeds,
        borPeriodPercentage,
        avgLosDays: Number(Number(careDaysRow?.avg_los_days ?? 0).toFixed(1)),
        toiDays,
        btoTimes,
      },
      visitsByInsurer: ranapAgg.visitsByInsurer,
      revenueByInsurer: ranapRev.revenueByInsurer,
      doctors: ranapAgg.doctors,
      dailyRows: ranapDaily,
    },
    {
      key: 'igd',
      title: 'IGD (Gawat Darurat)',
      totalVisits: igdAgg.totalVisits,
      uniquePatients: igdAgg.uniquePatients,
      secondaryLabel: 'Naik Ranap',
      secondaryCount: igdAgg.secondaryCount,
      totalRevenue: igdRev.totalRevenue,
      paidInvoiceCount: igdRev.paidInvoiceCount,
      arpp:
        igdAgg.totalVisits > 0
          ? Math.round(igdRev.totalRevenue / igdAgg.totalVisits)
          : 0,
      avgTurnaroundMin: Number(
        Number(erTurnaroundRow?.avg_er_stay_min ?? 0).toFixed(1)
      ),
      visitsByInsurer: igdAgg.visitsByInsurer,
      revenueByInsurer: igdRev.revenueByInsurer,
      doctors: igdAgg.doctors,
      dailyRows: igdDaily,
    },
  ];

  // Daily Breakdown aggregation (per date across Rajal, Ranap, IGD)
  const dailyMap = new Map<
    string,
    {
      date: string;
      rajalVisits: number;
      ranapVisits: number;
      igdVisits: number;
      totalRevenue: number;
      detailsMap: Map<string, ReportDailyDoctorRow>;
    }
  >();

  const ensureDay = (dt: string) => {
    let entry = dailyMap.get(dt);
    if (!entry) {
      entry = {
        date: dt,
        rajalVisits: 0,
        ranapVisits: 0,
        igdVisits: 0,
        totalRevenue: 0,
        detailsMap: new Map(),
      };
      dailyMap.set(dt, entry);
    }
    return entry;
  };

  const addDailyRows = (
    rows: Record<string, unknown>[],
    service: ReportDailyDoctorRow['service'],
    fallbackDoc: string
  ) => {
    for (const r of rows) {
      const dt = String(r.dt);
      const day = ensureDay(dt);
      if (service === 'Rawat Jalan') day.rajalVisits += 1;
      else if (service === 'Rawat Inap') day.ranapVisits += 1;
      else day.igdVisits += 1;

      const docName = r.doctor_id
        ? refs.doctorMap.get(String(r.doctor_id)) ?? fallbackDoc
        : fallbackDoc;
      const insName = resolveInsurerName(
        r.company_partner_id ? String(r.company_partner_id) : null,
        refs.insurerMap
      );
      const key = `${service}__${docName}__${insName}`;
      const cur = day.detailsMap.get(key) ?? {
        service,
        doctorName: docName,
        insurerName: insName,
        count: 0,
      };
      cur.count += 1;
      day.detailsMap.set(key, cur);
    }
  };

  addDailyRows(rajalRows, 'Rawat Jalan', 'Dokter Belum Terisi');
  addDailyRows(ranapRows, 'Rawat Inap', 'Dokter Belum Terisi');
  addDailyRows(igdRows, 'IGD', 'Dokter Jaga / Belum Terisi');

  for (const rev of revenueData.dailyTrend) {
    ensureDay(rev.date).totalRevenue = rev.revenue;
  }

  const dailyBreakdown: ReportDailyItem[] = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: d.date,
      rajalVisits: d.rajalVisits,
      ranapVisits: d.ranapVisits,
      igdVisits: d.igdVisits,
      totalVisits: d.rajalVisits + d.ranapVisits + d.igdVisits,
      totalRevenue: d.totalRevenue,
      doctorDetails: Array.from(d.detailsMap.values()).sort(
        (a, b) => a.service.localeCompare(b.service) || b.count - a.count
      ),
    }));

  return {
    generatedAt: new Date().toISOString(),
    range: { startDate: range.startDate, endDate: range.endDate },
    insurerFilterName: insurerId ? refs.insurerMap.get(insurerId) ?? null : null,
    grandTotal: {
      visits: rajalAgg.totalVisits + ranapAgg.totalVisits + igdAgg.totalVisits,
      revenue: rajalRev.totalRevenue + ranapRev.totalRevenue + igdRev.totalRevenue,
    },
    sections,
    dailyBreakdown,
  };
}
