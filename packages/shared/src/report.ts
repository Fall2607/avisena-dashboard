import type { DashboardFilterQuery } from './index.js';

export interface ReportInsurerCount {
  insurerName: string;
  count: number;
}

export interface ReportDoctorRow {
  doctorName: string;
  total: number;
  /** For Ranap/IGD: pulang vs naik ranap / checkout counts */
  secondary?: number;
  insurers: ReportInsurerCount[];
}

export interface ReportRevenueInsurerRow {
  insurerName: string;
  revenue: number;
  invoiceCount: number;
}

export interface ReportServiceDailyRow {
  date: string;
  totalVisits: number;
  /** Rajal: Online/MJKN; Ranap: Pulang (Checkout); IGD: Pasien Pulang */
  metricA: number;
  /** Rajal: Naik Ranap; Ranap: Masuk dari IGD; IGD: Naik Ranap */
  metricB: number;
  revenue: number;
  doctors: ReportDoctorRow[];
}

export interface ReportServiceSection {
  key: 'rajal' | 'ranap' | 'igd';
  title: string;
  totalVisits: number;
  uniquePatients: number;
  /** Rajal: naik ranap; Ranap: pulang (checkout); IGD: naik ranap */
  secondaryLabel: string;
  secondaryCount: number;
  totalRevenue: number;
  paidInvoiceCount: number;
  arpp: number;
  /** Ranap quality indicators (BOR, ALOS, TOI, BTO) */
  ranapIndicators?: {
    totalBeds: number;
    borPeriodPercentage: number;
    avgLosDays: number;
    toiDays: number;
    btoTimes: number;
  };
  /** Turnaround time summary in minutes */
  avgTurnaroundMin?: number;
  visitsByInsurer: ReportInsurerCount[];
  revenueByInsurer: ReportRevenueInsurerRow[];
  doctors: ReportDoctorRow[];
  dailyRows: ReportServiceDailyRow[];
}

export interface ReportDailyDoctorRow {
  service: 'Rawat Jalan' | 'Rawat Inap' | 'IGD';
  doctorName: string;
  insurerName: string;
  count: number;
}

export interface ReportDailyItem {
  date: string;
  rajalVisits: number;
  ranapVisits: number;
  igdVisits: number;
  totalVisits: number;
  totalRevenue: number;
  doctorDetails: ReportDailyDoctorRow[];
}

export interface DashboardReport {
  generatedAt: string;
  range: { startDate: string; endDate: string };
  insurerFilterName: string | null;
  grandTotal: {
    visits: number;
    revenue: number;
  };
  sections: ReportServiceSection[];
  dailyBreakdown: ReportDailyItem[];
}

export type DashboardReportQuery = Pick<
  DashboardFilterQuery,
  'startDate' | 'endDate' | 'insurerId'
>;
