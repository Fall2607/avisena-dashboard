import type {
  DashboardFilterQuery,
  DashboardOverview,
  DashboardReport,
  DashboardReportQuery,
  FilterOptionsResponse,
  IgdOverview,
  RajalDayDetail,
  RajalOverview,
  RanapOverview,
  SendReportEmailInput,
} from '@avisena/shared';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function buildQuery(params: DashboardFilterQuery): string {
  const search = new URLSearchParams();
  if (params.startDate) search.set('startDate', params.startDate);
  if (params.endDate) search.set('endDate', params.endDate);
  if (params.unitId) search.set('unitId', params.unitId);
  if (params.doctorId) search.set('doctorId', params.doctorId);
  if (params.insurerId) search.set('insurerId', params.insurerId);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Gagal memuat data (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

export function fetchFilterOptions(): Promise<FilterOptionsResponse> {
  return fetchJson<FilterOptionsResponse>('/api/dashboard/filters');
}

export function fetchDashboardOverview(
  params: DashboardFilterQuery
): Promise<DashboardOverview> {
  return fetchJson<DashboardOverview>(
    `/api/dashboard/overview${buildQuery(params)}`
  );
}

export function fetchDashboardReport(
  params: DashboardReportQuery
): Promise<DashboardReport> {
  return fetchJson<DashboardReport>(`/api/dashboard/report${buildQuery(params)}`);
}

export async function sendDashboardReportEmail(
  payload: SendReportEmailInput
): Promise<{ ok: boolean; messageId: string }> {
  const res = await fetch(`${API_BASE_URL}/api/dashboard/report/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Gagal mengirim email (${res.status}): ${text}`);
  }
  return res.json() as Promise<{ ok: boolean; messageId: string }>;
}

export function fetchRajalOverview(
  params: DashboardFilterQuery
): Promise<RajalOverview> {
  return fetchJson<RajalOverview>(`/api/dashboard/rajal${buildQuery(params)}`);
}

export function fetchRajalDayDetail(
  date: string,
  params: DashboardFilterQuery
): Promise<RajalDayDetail> {
  const qs = buildQuery(params);
  const sep = qs ? '&' : '?';
  return fetchJson<RajalDayDetail>(
    `/api/dashboard/rajal/day${qs}${sep}date=${encodeURIComponent(date)}`
  );
}

export function fetchRanapOverview(
  params: DashboardFilterQuery
): Promise<RanapOverview> {
  return fetchJson<RanapOverview>(`/api/dashboard/ranap${buildQuery(params)}`);
}

export function fetchIgdOverview(
  params: DashboardFilterQuery
): Promise<IgdOverview> {
  return fetchJson<IgdOverview>(`/api/dashboard/igd${buildQuery(params)}`);
}
