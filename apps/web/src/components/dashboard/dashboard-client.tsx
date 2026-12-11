'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  Building2,
  CreditCard,
  Pill,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchDashboardOverview } from '@/lib/api';
import {
  formatCompactRupiah,
  formatNumber,
  formatRupiah,
  formatShortDate,
} from '@/lib/utils';
import { useDashboardFilters } from './filter-context';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

function getStatusBadgeVariant(status: string) {
  switch (status.toUpperCase()) {
    case 'PAID':
      return 'success' as const;
    case 'CANCELED':
      return 'destructive' as const;
    case 'INPROGRESS':
    case 'READY TO PROCESS':
      return 'warning' as const;
    default:
      return 'secondary' as const;
  }
}

export function DashboardClient() {
  const { filters } = useDashboardFilters();
  const overviewFilters = {
    startDate: filters.startDate,
    endDate: filters.endDate,
    insurerId: filters.insurerId,
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard-overview', overviewFilters],
    queryFn: () => fetchDashboardOverview(overviewFilters),
  });

  return (
    <div className="space-y-6">
      {isError && (
        <Card className="border-rose-200 bg-rose-50">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Gagal terhubung ke Backend API</p>
              <p className="text-xs text-rose-700">
                {error instanceof Error
                  ? error.message
                  : 'Pastikan apps/api berjalan di port 4000.'}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Kunjungan Rawat Jalan &amp; IGD
            </CardTitle>
            <Stethoscope className="h-4 w-4 text-teal-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-12 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-900">
                  {formatNumber(
                    data.summary.totalOutpatients + data.summary.totalEr
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  RJ: {formatNumber(data.summary.totalOutpatients)} &bull; IGD:{' '}
                  {formatNumber(data.summary.totalEr)}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Okupansi Tempat Tidur (BOR)
            </CardTitle>
            <BedDouble className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-12 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">
                    {data.summary.borPercentage}%
                  </span>
                  <Badge variant="outline" className="text-[11px]">
                    {data.summary.occupiedBeds}/{data.summary.totalBeds} Bed
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Tersedia: {formatNumber(data.summary.availableBeds)} bed
                  &bull; Aktif RI: {formatNumber(data.summary.activeInpatients)}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Tarif RS (PAID)
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-12 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-900">
                  {formatCompactRupiah(data.summary.totalRevenue)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatNumber(data.summary.paidInvoicesCount)} invoice (sub_total + service_fee)
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Resep Farmasi
            </CardTitle>
            <Pill className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-12 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-slate-900">
                  {formatNumber(data.summary.totalPrescriptions)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Periode {formatShortDate(data.range.startDate)} &ndash;{' '}
                  {formatShortDate(data.range.endDate)}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Full-Width Visit Trend + Full-Width Revenue Trend */}
      <section className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Tren Kunjungan Pasien Harian</CardTitle>
            <CardDescription>
              Perbandingan kunjungan Rawat Jalan, IGD, dan Rawat Inap
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.dailyVisits}
                  margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="rjGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="erGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    labelFormatter={(label) => formatShortDate(String(label))}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="outpatient"
                    name="Rawat Jalan"
                    stroke="#0d9488"
                    fillOpacity={1}
                    fill="url(#rjGrad)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="er"
                    name="IGD"
                    stroke="#f59e0b"
                    fillOpacity={1}
                    fill="url(#erGrad)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="inpatient"
                    name="Masuk Rawat Inap"
                    stroke="#6366f1"
                    fillOpacity={0.1}
                    fill="#6366f1"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tren Pendapatan Harian (Total Tarif RS)</CardTitle>
            <CardDescription>
              BPJS RJ/IGD per tgl kunjungan &bull; Ranap per tgl checkout &bull; Non-BPJS/Lainnya per tgl invoice
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.revenueTrend}
                  margin={{ top: 10, right: 10, left: 5, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      `${Math.round(Number(v) / 1_000_000)}Jt`
                    }
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip
                    labelFormatter={(label) => formatShortDate(String(label))}
                    formatter={(value) => [
                      formatRupiah(Number(value)),
                      'Pendapatan',
                    ]}
                  />
                  <Bar
                    dataKey="revenue"
                    name="Pendapatan"
                    fill="#0f766e"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Secondary Analytics Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Top 8 Poli / Unit Rawat Jalan</CardTitle>
              <CardDescription>
                Berdasarkan jumlah kunjungan pada filter terpilih
              </CardDescription>
            </div>
            <Building2 className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="h-[300px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.topUnits}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="unitName"
                    width={140}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(val) => [
                      `${formatNumber(Number(val))} kunjungan`,
                      'Total',
                    ]}
                  />
                  <Bar dataKey="count" fill="#0d9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Okupansi Tempat Tidur per Unit/Bangsal</CardTitle>
            <CardDescription>
              Status real-time dari master data tempat tidur
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[300px] overflow-y-auto space-y-3">
            {isLoading || !data ? (
              <div className="h-[260px] animate-pulse rounded-lg bg-slate-100" />
            ) : (
              data.bedOccupancyByUnit.map((unit) => (
                <div key={unit.unitName} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate pr-2">
                      {unit.unitName}
                    </span>
                    <span className="text-slate-500 shrink-0">
                      {unit.occupiedBeds}/{unit.totalBeds} terisi (
                      <strong className="text-slate-800">
                        {unit.borPercentage}%
                      </strong>
                      )
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        unit.borPercentage >= 85
                          ? 'bg-rose-500'
                          : unit.borPercentage >= 60
                          ? 'bg-amber-500'
                          : 'bg-teal-600'
                      }`}
                      style={{ width: `${Math.min(unit.borPercentage, 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Bottom Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Total Tarif RS per Layanan</CardTitle>
              <CardDescription>Sesuai aturan tanggal efektif</CardDescription>
            </div>
            <CreditCard className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isLoading || !data ? (
              <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              data.serviceBreakdown.map((srv) => (
                <div
                  key={srv.service}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      {srv.service}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatNumber(srv.count)} invoice
                    </p>
                  </div>
                  <p className="text-xs font-bold text-teal-700">
                    {formatCompactRupiah(srv.total)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>10 Transaksi Invoice Terakhir</CardTitle>
            <CardDescription>
              Data terbaru langsung dari database sirs_emr
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {isLoading || !data ? (
              <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2 font-medium">No. Invoice</th>
                    <th className="pb-2 font-medium">Penjamin / Payor</th>
                    <th className="pb-2 font-medium">Metode</th>
                    <th className="pb-2 font-medium text-right">Total</th>
                    <th className="pb-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentInvoices.map((inv) => (
                    <tr key={inv.invoiceNo} className="hover:bg-slate-50/60">
                      <td className="py-2.5 font-medium text-slate-800">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 text-slate-600 max-w-[180px] truncate">
                        {inv.payorName ?? '-'}
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {inv.paymentMethod ?? '-'}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-800">
                        {formatRupiah(inv.total)}
                      </td>
                      <td className="py-2.5 text-right">
                        <Badge variant={getStatusBadgeVariant(inv.status)}>
                          {inv.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
