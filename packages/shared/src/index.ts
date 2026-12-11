import { z } from 'zod';

export const DashboardFilterQuerySchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
    .optional(),
  unitId: z.string().uuid().optional().or(z.literal('')),
  doctorId: z.string().uuid().optional().or(z.literal('')),
  insurerId: z.string().uuid().optional().or(z.literal('')),
});

export type DashboardFilterQuery = z.infer<typeof DashboardFilterQuerySchema>;

export interface FilterOption {
  id: string;
  name: string;
  meta?: string | null;
}

export interface FilterOptionsResponse {
  units: FilterOption[];
  doctors: FilterOption[];
  insurers: FilterOption[];
}

export const DashboardSummarySchema = z.object({
  totalOutpatients: z.number(),
  totalEr: z.number(),
  activeInpatients: z.number(),
  totalBeds: z.number(),
  availableBeds: z.number(),
  occupiedBeds: z.number(),
  borPercentage: z.number(),
  totalRevenue: z.number(),
  paidInvoicesCount: z.number(),
  totalPrescriptions: z.number(),
});

export const DailyVisitSchema = z.object({
  date: z.string(),
  outpatient: z.number(),
  er: z.number(),
  inpatient: z.number(),
});

export const RevenueTrendSchema = z.object({
  date: z.string(),
  revenue: z.number(),
  invoiceCount: z.number(),
});

export const TopUnitSchema = z.object({
  unitId: z.string(),
  unitName: z.string(),
  count: z.number(),
});

export const PaymentMethodBreakdownSchema = z.object({
  method: z.string(),
  total: z.number(),
  count: z.number(),
});

export const BedOccupancyByUnitSchema = z.object({
  unitName: z.string(),
  totalBeds: z.number(),
  occupiedBeds: z.number(),
  availableBeds: z.number(),
  borPercentage: z.number(),
});

export const RecentInvoiceSchema = z.object({
  invoiceNo: z.string(),
  payorName: z.string().nullable(),
  total: z.number(),
  status: z.string(),
  paymentMethod: z.string().nullable(),
  createdAt: z.string(),
});

export const ServiceRevenueBreakdownSchema = z.object({
  service: z.string(),
  total: z.number(),
  count: z.number(),
});

export const DashboardOverviewSchema = z.object({
  range: z.object({
    startDate: z.string(),
    endDate: z.string(),
  }),
  summary: DashboardSummarySchema,
  dailyVisits: z.array(DailyVisitSchema),
  revenueTrend: z.array(RevenueTrendSchema),
  topUnits: z.array(TopUnitSchema),
  paymentMethods: z.array(PaymentMethodBreakdownSchema),
  serviceBreakdown: z.array(ServiceRevenueBreakdownSchema),
  bedOccupancyByUnit: z.array(BedOccupancyByUnitSchema),
  recentInvoices: z.array(RecentInvoiceSchema),
});

export type DashboardOverview = z.infer<typeof DashboardOverviewSchema>;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;
export type DailyVisit = z.infer<typeof DailyVisitSchema>;
export type RevenueTrend = z.infer<typeof RevenueTrendSchema>;
export type TopUnit = z.infer<typeof TopUnitSchema>;
export type PaymentMethodBreakdown = z.infer<typeof PaymentMethodBreakdownSchema>;
export type BedOccupancyByUnit = z.infer<typeof BedOccupancyByUnitSchema>;
export type RecentInvoice = z.infer<typeof RecentInvoiceSchema>;

export interface TopDoctorItem {
  doctorId: string;
  doctorName: string;
  count: number;
}

export interface InsurerBreakdownItem {
  insurerName: string;
  count: number;
}

export interface RajalOverview {
  range: { startDate: string; endDate: string };
  summary: {
    totalVisits: number;
    uniquePatients: number;
    newPatients: number;
    onlineRegistrations: number;
    admittedToInpatient: number;
    totalRevenue: number;
    paidInvoicesCount: number;
    arpp: number;
    avgQueueToPaidMin: number;
  };
  dailyTrend: {
    date: string;
    visits: number;
    online: number;
    walkIn: number;
  }[];
  topUnits: TopUnit[];
  topDoctors: TopDoctorItem[];
  insurerBreakdown: InsurerBreakdownItem[];
  recentVisits: {
    registerNo: string;
    patientName: string;
    unitName: string;
    doctorName: string;
    insurerName: string;
    treatmentDate: string;
    status: string;
  }[];
}

export type * from './report.js';
export const RajalDayQuerySchema = DashboardFilterQuerySchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
});

export const SendReportEmailSchema = z.object({
  to: z.string().min(3, 'Alamat email tujuan wajib diisi'),
  startDate: z.string(),
  endDate: z.string(),
  insurerFilterName: z.string().nullable().optional(),
  grandTotalVisits: z.number(),
  grandTotalRevenue: z.number(),
  sectionsSummary: z.array(
    z.object({
      title: z.string(),
      totalVisits: z.number(),
      totalRevenue: z.number(),
      arpp: z.number(),
    })
  ),
  filename: z.string().min(1),
  pdfBase64: z.string().min(10),
});

export type SendReportEmailInput = z.infer<typeof SendReportEmailSchema>;

export interface RajalDayBreakdownRow {
  unitName: string;
  doctorName: string;
  insurerName: string;
  patientCount: number;
  onlineCount: number;
  totalRevenue: number;
}

export interface RajalDayInpatientDoctor {
  doctorName: string;
  unitName: string;
  count: number;
}

export interface RajalDayInpatientPatient {
  registerNo: string;
  patientName: string;
  unitName: string;
  doctorName: string;
  insurerName: string;
}

export interface RajalDayDetail {
  date: string;
  summary: {
    totalVisits: number;
    uniquePatients: number;
    onlineRegistrations: number;
    admittedToInpatient: number;
    totalRevenue: number;
  };
  breakdown: RajalDayBreakdownRow[];
  inpatientByDoctor: RajalDayInpatientDoctor[];
  inpatientPatients: RajalDayInpatientPatient[];
}

export interface RanapOverview {
  range: { startDate: string; endDate: string };
  summary: {
    totalAdmissions: number;
    activeInpatients: number;
    dischargedCount: number;
    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    borPercentage: number;
    borPeriodPercentage: number;
    avgLosDays: number;
    toiDays: number;
    btoTimes: number;
    totalRevenue: number;
    paidInvoicesCount: number;
    arpp: number;
  };
  dailyTrend: {
    date: string;
    admissions: number;
    discharges: number;
  }[];
  wardDistribution: {
    unitName: string;
    count: number;
  }[];
  topDoctors: TopDoctorItem[];
  insurerBreakdown: InsurerBreakdownItem[];
  bedOccupancyByUnit: BedOccupancyByUnit[];
  recentAdmissions: {
    registerNo: string;
    patientName: string;
    wardName: string;
    doctorName: string;
    insurerName: string;
    checkInDate: string;
    status: string;
  }[];
}

export interface IgdDoctorPerformanceItem {
  doctorId: string;
  doctorName: string;
  profession: string;
  totalPatients: number;
  dischargedCount: number;
  inpatientCount: number;
  inpatientRatio: number;
}

export interface IgdOverview {
  range: { startDate: string; endDate: string };
  summary: {
    totalVisits: number;
    uniquePatients: number;
    dischargedCount: number;
    admittedToInpatient: number;
    inpatientRatio: number;
    inProcessCount: number;
    totalRevenue: number;
    paidInvoicesCount: number;
    arpp: number;
    avgErToRanapMin: number;
    avgErStayMin: number;
  };
  dailyTrend: {
    date: string;
    visits: number;
    admitted: number;
  }[];
  incidentTypes: {
    type: string;
    count: number;
  }[];
  topDoctors: TopDoctorItem[];
  doctorPerformance: IgdDoctorPerformanceItem[];
  insurerBreakdown: InsurerBreakdownItem[];
  recentVisits: {
    registerNo: string;
    patientName: string;
    doctorName: string;
    insurerName: string;
    checkInDate: string;
    isInpatient: boolean;
    status: string;
  }[];
}
