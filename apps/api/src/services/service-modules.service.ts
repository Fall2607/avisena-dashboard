import type {
  DashboardFilterQuery,
  IgdOverview,
  RajalDayDetail,
  RajalOverview,
  RanapOverview,
} from '@avisena/shared';
import { emrSql, masterSql } from '../db/index.js';
import { resolveDateRange } from './dashboard.service.js';
import { getReferenceData } from './reference.service.js';
import { getEffectiveRevenueSummary } from './revenue.service.js';

export async function getRajalOverview(
  filters: DashboardFilterQuery
): Promise<RajalOverview> {
  const range = resolveDateRange(filters.startDate, filters.endDate);
  const refs = await getReferenceData();

  const unitId = filters.unitId || undefined;
  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;

  const uFilter = unitId ? emrSql`AND o.unit_id = ${unitId}::uuid` : emrSql``;
  const dFilter = doctorId ? emrSql`AND o.doctor_id = ${doctorId}::uuid` : emrSql``;
  const iFilter = insurerId
    ? emrSql`AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const [outpRows, [queueTimeRow], revenueData] = await Promise.all([
    emrSql`
      WITH outp_base AS MATERIALIZED (
        SELECT
          o.patient_id,
          o.unit_id,
          o.doctor_id,
          o.insurer_id,
          o.emr_episode_id,
          o.treatment_date,
          COALESCE(o.is_new_patient, false) AS is_new_patient,
          (o.is_online_registration = true OR o.mjkn_kode_poli IS NOT NULL) AS is_online,
          COALESCE(o.is_inpatient, false) AS is_inpatient,
          COALESCE(o.status, '-') AS status,
          TO_CHAR(o.treatment_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM outpatients o
        WHERE o.deleted_at IS NULL
          AND o.treatment_date >= ${range.startTs}::timestamptz
          AND o.treatment_date <= ${range.endTs}::timestamptz
          ${uFilter} ${dFilter}
      )
      SELECT
        b.*,
        pi.company_partner_id::text AS company_partner_id,
        COALESCE(ee.register_no, '-') AS register_no,
        COALESCE(p.full_name, '-') AS patient_name
      FROM outp_base b
      LEFT JOIN patient_insurers pi ON b.insurer_id = pi.id
      LEFT JOIN emr_episodes ee ON b.emr_episode_id = ee.id
      LEFT JOIN patients p ON b.patient_id = p.id
      WHERE 1=1
        ${iFilter}
      ORDER BY b.treatment_date DESC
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
      filters,
      servicePrefix: 'OUT/%',
    }),
  ]);

  const uniquePatients = new Set<string>();
  let newPatients = 0;
  let onlineRegistrations = 0;
  let admittedToInpatient = 0;
  const dailyMap = new Map<string, { date: string; visits: number; online: number; walkIn: number }>();
  const unitMap = new Map<string, number>();
  const doctorMap = new Map<string, number>();
  const insurerMap = new Map<string, number>();

  for (const r of outpRows) {
    if (r.patient_id) uniquePatients.add(String(r.patient_id));
    if (r.is_new_patient) newPatients += 1;
    if (r.is_online) onlineRegistrations += 1;
    if (r.is_inpatient) admittedToInpatient += 1;

    const dt = String(r.dt);
    const d = dailyMap.get(dt) ?? { date: dt, visits: 0, online: 0, walkIn: 0 };
    d.visits += 1;
    if (r.is_online) d.online += 1;
    else d.walkIn += 1;
    dailyMap.set(dt, d);

    if (r.unit_id) {
      const uid = String(r.unit_id);
      unitMap.set(uid, (unitMap.get(uid) ?? 0) + 1);
    }
    if (r.doctor_id) {
      const did = String(r.doctor_id);
      doctorMap.set(did, (doctorMap.get(did) ?? 0) + 1);
    }

    const insName = r.company_partner_id
      ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin Lainnya'
      : 'Umum / Pribadi';
    insurerMap.set(insName, (insurerMap.get(insName) ?? 0) + 1);
  }

  return {
    range: { startDate: range.startDate, endDate: range.endDate },
    summary: {
      totalVisits: outpRows.length,
      uniquePatients: uniquePatients.size,
      newPatients,
      onlineRegistrations,
      admittedToInpatient,
      totalRevenue: revenueData.totalTarifRs,
      paidInvoicesCount: revenueData.paidInvoiceCount,
      arpp:
        outpRows.length > 0
          ? Math.round(revenueData.totalTarifRs / outpRows.length)
          : 0,
      avgQueueToPaidMin: Number(
        Number(queueTimeRow?.avg_queue_to_paid_min ?? 0).toFixed(1)
      ),
    },
    dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    topUnits: Array.from(unitMap.entries())
      .map(([unitId, count]) => ({
        unitId,
        unitName: refs.unitMap.get(unitId) ?? 'Poli Lainnya',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topDoctors: Array.from(doctorMap.entries())
      .map(([doctorId, count]) => ({
        doctorId,
        doctorName: refs.doctorMap.get(doctorId) ?? 'Dokter Lainnya',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    insurerBreakdown: Array.from(insurerMap.entries())
      .map(([insurerName, count]) => ({ insurerName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    recentVisits: outpRows.slice(0, 15).map((r) => ({
      registerNo: String(r.register_no),
      patientName: String(r.patient_name),
      unitName: r.unit_id ? refs.unitMap.get(String(r.unit_id)) ?? '-' : '-',
      doctorName: r.doctor_id
        ? refs.doctorMap.get(String(r.doctor_id)) ?? '-'
        : '-',
      insurerName: r.company_partner_id
        ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin'
        : 'Umum / Pribadi',
      treatmentDate: new Date(r.treatment_date).toISOString(),
      status: String(r.status),
    })),
  };
}

export async function getRanapOverview(
  filters: DashboardFilterQuery
): Promise<RanapOverview> {
  const range = resolveDateRange(filters.startDate, filters.endDate);
  const refs = await getReferenceData();

  const unitId = filters.unitId || undefined;
  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;

  const uFilter = unitId ? emrSql`AND i.ward_id = ${unitId}::uuid` : emrSql``;
  const dFilter = doctorId
    ? emrSql`AND i.assigned_doctor_id = ${doctorId}::uuid`
    : emrSql``;
  const iFilter = insurerId
    ? emrSql`AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const [
    inpRows,
    [activeRow],
    [careDaysRow],
    dischargeRows,
    revenueData,
    bedStatsRows,
    bedByUnitRows,
  ] = await Promise.all([
    emrSql`
      WITH inp_base AS MATERIALIZED (
        SELECT
          i.patient_id,
          i.ward_id,
          i.assigned_doctor_id,
          i.patient_insurer_id,
          i.emr_episode_id,
          i.check_in_date,
          i.check_out_date,
          COALESCE(i.status, '-') AS status,
          TO_CHAR(i.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM inpatients i
        WHERE i.deleted_at IS NULL
          AND i.check_in_date >= ${range.startTs}::timestamptz
          AND i.check_in_date <= ${range.endTs}::timestamptz
          ${uFilter} ${dFilter}
      )
      SELECT
        b.*,
        pi.company_partner_id::text AS company_partner_id,
        COALESCE(ee.register_no, '-') AS register_no,
        COALESCE(p.full_name, '-') AS patient_name
      FROM inp_base b
      LEFT JOIN patient_insurers pi ON b.patient_insurer_id = pi.id
      LEFT JOIN emr_episodes ee ON b.emr_episode_id = ee.id
      LEFT JOIN patients p ON b.patient_id = p.id
      WHERE 1=1
        ${iFilter}
      ORDER BY b.check_in_date DESC
    `,
    emrSql`
      WITH active_base AS MATERIALIZED (
        SELECT i.patient_insurer_id
        FROM inpatients i
        WHERE i.deleted_at IS NULL
          AND i.status = 'INBED'
          ${uFilter} ${dFilter}
      )
      SELECT COUNT(*)::int AS active_inpatients
      FROM active_base b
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
        )::float8 AS care_days
      FROM inpatients i
      WHERE i.deleted_at IS NULL
        AND i.check_in_date <= ${range.endTs}::timestamptz
        AND (
          i.check_out_date >= ${range.startTs}::timestamptz
          OR (i.check_out_date IS NULL AND i.status = 'INBED')
        )
        ${uFilter} ${dFilter}
    `,
    emrSql`
      WITH dis_base AS MATERIALIZED (
        SELECT
          i.patient_insurer_id,
          TO_CHAR(i.check_out_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM inpatients i
        WHERE i.deleted_at IS NULL
          AND i.check_out_date IS NOT NULL
          AND i.check_out_date >= ${range.startTs}::timestamptz
          AND i.check_out_date <= ${range.endTs}::timestamptz
          ${uFilter} ${dFilter}
      )
      SELECT b.dt, COUNT(*)::int AS cnt
      FROM dis_base b
      LEFT JOIN patient_insurers pi ON b.patient_insurer_id = pi.id
      WHERE 1=1
        ${iFilter}
      GROUP BY b.dt
      ORDER BY b.dt ASC
    `,
    getEffectiveRevenueSummary({
      startTs: range.startTs,
      endTs: range.endTs,
      filters,
      servicePrefix: 'INP/%',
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

  let dischargedCount = 0;
  let losSumDays = 0;
  let losCount = 0;
  const trendMap = new Map<string, { date: string; admissions: number; discharges: number }>();
  const ensure = (dt: string) => {
    if (!trendMap.has(dt)) {
      trendMap.set(dt, { date: dt, admissions: 0, discharges: 0 });
    }
    return trendMap.get(dt)!;
  };
  const wardMap = new Map<string, number>();
  const doctorMap = new Map<string, number>();
  const insurerMap = new Map<string, number>();

  for (const r of inpRows) {
    if (r.status === 'CHECKOUT') dischargedCount += 1;
    if (r.check_out_date && r.check_in_date) {
      const diffDays =
        (new Date(r.check_out_date).getTime() - new Date(r.check_in_date).getTime()) /
        (1000 * 60 * 60 * 24);
      if (diffDays >= 0) {
        losSumDays += diffDays;
        losCount += 1;
      }
    }

    ensure(String(r.dt)).admissions += 1;

    if (r.ward_id) {
      const wid = String(r.ward_id);
      wardMap.set(wid, (wardMap.get(wid) ?? 0) + 1);
    }
    if (r.assigned_doctor_id) {
      const did = String(r.assigned_doctor_id);
      doctorMap.set(did, (doctorMap.get(did) ?? 0) + 1);
    }
    const insName = r.company_partner_id
      ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin Lainnya'
      : 'Umum / Pribadi';
    insurerMap.set(insName, (insurerMap.get(insName) ?? 0) + 1);
  }

  for (const r of dischargeRows) {
    ensure(String(r.dt)).discharges = Number(r.cnt ?? 0);
  }

  const dailyTrend = Array.from(trendMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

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
    totalBeds > 0 ? Number((dischargedCount / totalBeds).toFixed(2)) : 0;
  const toiDays =
    dischargedCount > 0 && bedDaysCapacity > careDays
      ? Number(((bedDaysCapacity - careDays) / dischargedCount).toFixed(1))
      : 0;

  return {
    range: { startDate: range.startDate, endDate: range.endDate },
    summary: {
      totalAdmissions: inpRows.length,
      activeInpatients: Number(activeRow?.active_inpatients ?? 0),
      dischargedCount,
      totalBeds,
      occupiedBeds,
      availableBeds,
      borPercentage,
      borPeriodPercentage,
      avgLosDays: losCount > 0 ? Number((losSumDays / losCount).toFixed(1)) : 0,
      toiDays,
      btoTimes,
      totalRevenue: revenueData.totalTarifRs,
      paidInvoicesCount: revenueData.paidInvoiceCount,
      arpp:
        inpRows.length > 0
          ? Math.round(revenueData.totalTarifRs / inpRows.length)
          : 0,
    },
    dailyTrend,
    wardDistribution: Array.from(wardMap.entries())
      .map(([unitId, count]) => ({
        unitName: refs.unitMap.get(unitId) ?? 'Bangsal Lainnya',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topDoctors: Array.from(doctorMap.entries())
      .map(([doctorId, count]) => ({
        doctorId,
        doctorName: refs.doctorMap.get(doctorId) ?? 'Dokter Lainnya',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    insurerBreakdown: Array.from(insurerMap.entries())
      .map(([insurerName, count]) => ({ insurerName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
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
    recentAdmissions: inpRows.slice(0, 15).map((r) => ({
      registerNo: String(r.register_no),
      patientName: String(r.patient_name),
      wardName: r.ward_id ? refs.unitMap.get(String(r.ward_id)) ?? '-' : '-',
      doctorName: r.assigned_doctor_id
        ? refs.doctorMap.get(String(r.assigned_doctor_id)) ?? '-'
        : '-',
      insurerName: r.company_partner_id
        ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin'
        : 'Umum / Pribadi',
      checkInDate: new Date(r.check_in_date).toISOString(),
      status: String(r.status),
    })),
  };
}

export async function getRajalDayDetail(
  date: string,
  filters: DashboardFilterQuery
): Promise<RajalDayDetail> {
  const refs = await getReferenceData();
  const startTs = `${date} 00:00:00+07`;
  const endTs = `${date} 23:59:59.999+07`;

  const unitId = filters.unitId || undefined;
  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;

  const uFilter = unitId ? emrSql`AND o.unit_id = ${unitId}::uuid` : emrSql``;
  const dFilter = doctorId ? emrSql`AND o.doctor_id = ${doctorId}::uuid` : emrSql``;
  const iFilter = insurerId
    ? emrSql`AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const rows = await emrSql`
    WITH outp_day AS MATERIALIZED (
      SELECT
        o.patient_id,
        o.unit_id,
        o.doctor_id,
        o.insurer_id,
        o.emr_episode_id,
        (o.is_online_registration = true OR o.mjkn_kode_poli IS NOT NULL) AS is_online,
        COALESCE(o.is_inpatient, false) AS is_inpatient
      FROM outpatients o
      WHERE o.deleted_at IS NULL
        AND o.treatment_date >= ${startTs}::timestamptz
        AND o.treatment_date <= ${endTs}::timestamptz
        ${uFilter} ${dFilter}
    ),
    ep_rev AS MATERIALIZED (
      SELECT
        inv.emr_episode_id,
        COALESCE(SUM(COALESCE(inv.sub_total, 0) + COALESCE(inv.service_fee_amount, 0)), 0)::float8 AS tarif_rs
      FROM invoices inv
      WHERE inv.deleted_at IS NULL
        AND inv.status = 'PAID'
        AND inv.emr_episode_id IN (SELECT emr_episode_id FROM outp_day WHERE emr_episode_id IS NOT NULL)
      GROUP BY inv.emr_episode_id
    )
    SELECT
      b.patient_id::text AS patient_id,
      b.unit_id::text AS unit_id,
      b.doctor_id::text AS doctor_id,
      pi.company_partner_id::text AS company_partner_id,
      b.is_online,
      b.is_inpatient,
      COALESCE(ee.register_no, '-') AS register_no,
      COALESCE(p.full_name, '-') AS patient_name,
      COALESCE(r.tarif_rs, 0)::float8 AS tarif_rs
    FROM outp_day b
    LEFT JOIN patient_insurers pi ON b.insurer_id = pi.id
    LEFT JOIN emr_episodes ee ON b.emr_episode_id = ee.id
    LEFT JOIN patients p ON b.patient_id = p.id
    LEFT JOIN ep_rev r ON b.emr_episode_id = r.emr_episode_id
    WHERE 1=1
      ${iFilter}
  `;

  const uniquePatients = new Set<string>();
  let onlineRegistrations = 0;
  let admittedToInpatient = 0;
  let totalRevenue = 0;

  const breakdownMap = new Map<
    string,
    {
      unitName: string;
      doctorName: string;
      insurerName: string;
      patientCount: number;
      onlineCount: number;
      totalRevenue: number;
    }
  >();

  const inpDoctorMap = new Map<
    string,
    { doctorName: string; unitName: string; count: number }
  >();

  const inpatientPatients: RajalDayDetail['inpatientPatients'] = [];

  for (const r of rows) {
    if (r.patient_id) uniquePatients.add(String(r.patient_id));
    if (r.is_online) onlineRegistrations += 1;
    const rev = Number(r.tarif_rs ?? 0);
    totalRevenue += rev;

    const unitName = r.unit_id ? refs.unitMap.get(String(r.unit_id)) ?? 'Poli Lainnya' : '-';
    const doctorName = r.doctor_id
      ? refs.doctorMap.get(String(r.doctor_id)) ?? 'Dokter Lainnya'
      : '-';
    const insurerName = r.company_partner_id
      ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin Lainnya'
      : 'Umum / Pribadi';

    const key = `${unitName}__${doctorName}__${insurerName}`;
    const grp = breakdownMap.get(key) ?? {
      unitName,
      doctorName,
      insurerName,
      patientCount: 0,
      onlineCount: 0,
      totalRevenue: 0,
    };
    grp.patientCount += 1;
    if (r.is_online) grp.onlineCount += 1;
    grp.totalRevenue += rev;
    breakdownMap.set(key, grp);

    if (r.is_inpatient) {
      admittedToInpatient += 1;
      const docKey = `${doctorName}__${unitName}`;
      const docGrp = inpDoctorMap.get(docKey) ?? { doctorName, unitName, count: 0 };
      docGrp.count += 1;
      inpDoctorMap.set(docKey, docGrp);

      inpatientPatients.push({
        registerNo: String(r.register_no),
        patientName: String(r.patient_name),
        unitName,
        doctorName,
        insurerName,
      });
    }
  }

  return {
    date,
    summary: {
      totalVisits: rows.length,
      uniquePatients: uniquePatients.size,
      onlineRegistrations,
      admittedToInpatient,
      totalRevenue,
    },
    breakdown: Array.from(breakdownMap.values()).sort(
      (a, b) => b.patientCount - a.patientCount || b.totalRevenue - a.totalRevenue
    ),
    inpatientByDoctor: Array.from(inpDoctorMap.values()).sort(
      (a, b) => b.count - a.count
    ),
    inpatientPatients,
  };
}

export async function getIgdOverview(
  filters: DashboardFilterQuery
): Promise<IgdOverview> {
  const range = resolveDateRange(filters.startDate, filters.endDate);
  const refs = await getReferenceData();

  const doctorId = filters.doctorId || undefined;
  const insurerId = filters.insurerId || undefined;
  const unitId = filters.unitId || undefined;

  const uFilter = unitId
    ? emrSql`AND ee.unit_id = ${unitId}::uuid`
    : emrSql``;
  const iFilter = insurerId
    ? emrSql`AND pi.company_partner_id = ${insurerId}::uuid`
    : emrSql``;

  const [erRows, [erTurnaroundRow], revenueData] = await Promise.all([
    emrSql`
      WITH er_base AS MATERIALIZED (
        SELECT
          e.emr_episode_id,
          e.patient_id,
          e.attendant_doctor_id,
          e.patient_insurer_id,
          e.check_in_date,
          COALESCE(e.is_inpatient, false) AS is_inpatient,
          COALESCE(e.status::text, '-') AS status,
          COALESCE(NULLIF(TRIM(e.incident_type::text), ''), 'Umum') AS incident_type,
          COALESCE(ee.register_no, '-') AS register_no,
          TO_CHAR(e.check_in_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS dt
        FROM ers e
        LEFT JOIN emr_episodes ee ON e.emr_episode_id = ee.id
        WHERE e.deleted_at IS NULL
          AND e.check_in_date >= ${range.startTs}::timestamptz
          AND e.check_in_date <= ${range.endTs}::timestamptz
          ${uFilter}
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
        b.*,
        COALESCE(n.first_doctor_id, b.attendant_doctor_id)::text AS resolved_doctor_id,
        pi.company_partner_id::text AS company_partner_id,
        COALESCE(p.full_name, '-') AS patient_name
      FROM er_base b
      LEFT JOIN igd_notes n ON b.emr_episode_id = n.emr_episode_id
      LEFT JOIN patient_insurers pi ON b.patient_insurer_id = pi.id
      LEFT JOIN patients p ON b.patient_id = p.id
      WHERE 1=1
        ${iFilter}
        ${doctorId ? emrSql`AND COALESCE(n.first_doctor_id, b.attendant_doctor_id) = ${doctorId}::uuid` : emrSql``}
      ORDER BY b.check_in_date DESC
    `,
    emrSql`
      SELECT
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (i.check_in_date - e.check_in_date)) / 60.0)
          FILTER (WHERE i.check_in_date > e.check_in_date AND EXTRACT(EPOCH FROM (i.check_in_date - e.check_in_date)) < 86400),
          0
        )::float8 AS avg_er_to_ranap_min,
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (e.checkout_time - e.check_in_date)) / 60.0)
          FILTER (WHERE e.checkout_time > e.check_in_date AND EXTRACT(EPOCH FROM (e.checkout_time - e.check_in_date)) < 86400),
          0
        )::float8 AS avg_er_stay_min
      FROM ers e
      LEFT JOIN inpatients i
        ON i.patient_id = e.patient_id
        AND i.receive_via = 'er'
        AND i.deleted_at IS NULL
        AND i.check_in_date >= e.check_in_date
        AND i.check_in_date <= e.check_in_date + interval '24 hours'
      WHERE e.deleted_at IS NULL
        AND e.check_in_date >= ${range.startTs}::timestamptz
        AND e.check_in_date <= ${range.endTs}::timestamptz
    `,
    getEffectiveRevenueSummary({
      startTs: range.startTs,
      endTs: range.endTs,
      filters: { ...filters, doctorId: undefined },
      servicePrefix: 'AER/%',
    }),
  ]);

  const uniquePatients = new Set<string>();
  let admittedToInpatient = 0;
  let inProcessCount = 0;
  const dailyMap = new Map<string, { date: string; visits: number; admitted: number }>();
  const incidentMap = new Map<string, number>();
  const doctorMap = new Map<string, number>();
  const doctorPerfMap = new Map<
    string,
    { totalPatients: number; dischargedCount: number; inpatientCount: number }
  >();
  const insurerMap = new Map<string, number>();

  for (const r of erRows) {
    if (r.patient_id) uniquePatients.add(String(r.patient_id));
    const isInp = Boolean(r.is_inpatient);
    if (isInp) admittedToInpatient += 1;
    if (r.status === 'process') inProcessCount += 1;

    const dt = String(r.dt);
    const d = dailyMap.get(dt) ?? { date: dt, visits: 0, admitted: 0 };
    d.visits += 1;
    if (isInp) d.admitted += 1;
    dailyMap.set(dt, d);

    const inc = String(r.incident_type);
    incidentMap.set(inc, (incidentMap.get(inc) ?? 0) + 1);

    const docKey = r.resolved_doctor_id ? String(r.resolved_doctor_id) : 'unassigned';
    if (r.resolved_doctor_id) {
      doctorMap.set(docKey, (doctorMap.get(docKey) ?? 0) + 1);
    }
    const perf = doctorPerfMap.get(docKey) ?? {
      totalPatients: 0,
      dischargedCount: 0,
      inpatientCount: 0,
    };
    perf.totalPatients += 1;
    if (isInp) perf.inpatientCount += 1;
    else perf.dischargedCount += 1;
    doctorPerfMap.set(docKey, perf);

    const insName = r.company_partner_id
      ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin Lainnya'
      : 'Umum / Pribadi';
    insurerMap.set(insName, (insurerMap.get(insName) ?? 0) + 1);
  }

  const dischargedCount = erRows.length - admittedToInpatient;
  const inpatientRatio =
    erRows.length > 0
      ? Number(((admittedToInpatient / erRows.length) * 100).toFixed(1))
      : 0;

  return {
    range: { startDate: range.startDate, endDate: range.endDate },
    summary: {
      totalVisits: erRows.length,
      uniquePatients: uniquePatients.size,
      dischargedCount,
      admittedToInpatient,
      inpatientRatio,
      inProcessCount,
      totalRevenue: revenueData.totalTarifRs,
      paidInvoicesCount: revenueData.paidInvoiceCount,
      arpp:
        erRows.length > 0
          ? Math.round(revenueData.totalTarifRs / erRows.length)
          : 0,
      avgErToRanapMin: Number(
        Number(erTurnaroundRow?.avg_er_to_ranap_min ?? 0).toFixed(1)
      ),
      avgErStayMin: Number(
        Number(erTurnaroundRow?.avg_er_stay_min ?? 0).toFixed(1)
      ),
    },
    dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    incidentTypes: Array.from(incidentMap.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    topDoctors: Array.from(doctorMap.entries())
      .map(([docId, count]) => ({
        doctorId: docId,
        doctorName: refs.doctorMap.get(docId) ?? 'Dokter Jaga',
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    doctorPerformance: Array.from(doctorPerfMap.entries())
      .map(([docId, p]) => ({
        doctorId: docId,
        doctorName:
          docId === 'unassigned'
            ? 'Belum Terisi'
            : refs.doctorMap.get(docId) ?? 'Dokter Jaga',
        profession:
          docId === 'unassigned'
            ? '-'
            : refs.doctorProfessionMap.get(docId) ?? '-',
        totalPatients: p.totalPatients,
        dischargedCount: p.dischargedCount,
        inpatientCount: p.inpatientCount,
        inpatientRatio:
          p.totalPatients > 0
            ? Number(((p.inpatientCount / p.totalPatients) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.totalPatients - a.totalPatients),
    insurerBreakdown: Array.from(insurerMap.entries())
      .map(([insurerName, count]) => ({ insurerName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    recentVisits: erRows.slice(0, 15).map((r) => ({
      registerNo: String(r.register_no),
      patientName: String(r.patient_name),
      doctorName: r.resolved_doctor_id
        ? refs.doctorMap.get(String(r.resolved_doctor_id)) ?? 'Dokter Jaga / Belum Terisi'
        : 'Dokter Jaga / Belum Terisi',
      insurerName: r.company_partner_id
        ? refs.insurerMap.get(String(r.company_partner_id)) ?? 'Penjamin'
        : 'Umum / Pribadi',
      checkInDate: new Date(r.check_in_date).toISOString(),
      isInpatient: Boolean(r.is_inpatient),
      status: String(r.status),
    })),
  };
}
