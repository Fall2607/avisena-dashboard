'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  Clock,
  LogOut,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchRanapOverview } from '@/lib/api';
import { formatCompactRupiah, formatNumber, formatRupiah, formatShortDate } from '@/lib/utils';
import { useDashboardFilters } from './filter-context';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function RanapClient() {
  const { filters } = useDashboardFilters();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard-ranap', filters],
    queryFn: () => fetchRanapOverview(filters),
  });

  return (
    <div className="space-y-6">
      {isError && (
        <Card className="border-rose-200 bg-rose-50">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <p>{error instanceof Error ? error.message : 'Gagal memuat data Ranap'}</p>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Pasien Masuk Ranap
            </CardTitle>
            <Users className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatNumber(data.summary.totalAdmissions)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Sedang dirawat (INBED): {formatNumber(data.summary.activeInpatients)}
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
            <BedDouble className="h-4 w-4 text-teal-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#0B438C]">
                    {data.summary.borPercentage}%
                  </span>
                  <span className="text-xs text-slate-500">
                    (Periode: {data.summary.borPeriodPercentage}%)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {data.summary.occupiedBeds}/{data.summary.totalBeds} terisi &bull;{' '}
                  {data.summary.availableBeds} kosong
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Indikator Mutu (ALOS / TOI / BTO)
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {data.summary.avgLosDays} Hari
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  TOI: <strong>{data.summary.toiDays} hr</strong> &bull; BTO: <strong>{data.summary.btoTimes}x</strong>
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Pasien Pulang (Checkout)
            </CardTitle>
            <LogOut className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatNumber(data.summary.dischargedCount)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Pada periode terpilih
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Tarif RS Ranap
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-[#009990]">
                  {formatCompactRupiah(data.summary.totalRevenue)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  ARPP: {formatRupiah(data.summary.arpp)} &bull; {formatNumber(data.summary.paidInvoicesCount)} inv
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tren Pasien Masuk vs Pulang Harian</CardTitle>
            <CardDescription>Rawat Inap per hari</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip labelFormatter={(l) => formatShortDate(String(l))} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="admissions" name="Masuk" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="discharges" name="Pulang" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Okupansi Tempat Tidur per Bangsal</CardTitle>
            <CardDescription>Status bed real-time</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[300px] overflow-y-auto space-y-3">
            {isLoading || !data ? (
              <div className="h-[260px] animate-pulse rounded bg-slate-100" />
            ) : (
              data.bedOccupancyByUnit.map((unit) => (
                <div key={unit.unitName} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate pr-2">
                      {unit.unitName}
                    </span>
                    <span className="text-slate-500 shrink-0">
                      {unit.occupiedBeds}/{unit.totalBeds} ({unit.borPercentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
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

      {/* DPJP & Penjamin */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top 8 DPJP Rawat Inap</CardTitle>
            <CardDescription>Dokter penanggung jawab pelayanan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isLoading || !data ? (
              <div className="h-48 animate-pulse rounded bg-slate-100" />
            ) : (
              data.topDoctors.map((doc, idx) => (
                <div
                  key={doc.doctorId}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate pr-2">
                    {idx + 1}. {doc.doctorName}
                  </span>
                  <Badge variant="outline">{formatNumber(doc.count)} pasien</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribusi Penjamin Rawat Inap</CardTitle>
            <CardDescription>Berdasarkan penjamin / company partner</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isLoading || !data ? (
              <div className="h-48 animate-pulse rounded bg-slate-100" />
            ) : (
              data.insurerBreakdown.map((ins) => (
                <div
                  key={ins.insurerName}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate pr-2">
                    {ins.insurerName}
                  </span>
                  <span className="font-bold text-indigo-700 shrink-0">
                    {formatNumber(ins.count)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Admissions Table */}
      <Card>
        <CardHeader>
          <CardTitle>15 Admisi Rawat Inap Terbaru</CardTitle>
          <CardDescription>Sesuai filter tanggal, bangsal, DPJP, dan penjamin</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {isLoading || !data ? (
            <div className="h-48 animate-pulse rounded bg-slate-100" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-medium">No. Reg</th>
                  <th className="pb-2 font-medium">Pasien</th>
                  <th className="pb-2 font-medium">Bangsal</th>
                  <th className="pb-2 font-medium">DPJP</th>
                  <th className="pb-2 font-medium">Penjamin</th>
                  <th className="pb-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentAdmissions.map((a, i) => (
                  <tr key={`${a.registerNo}-${i}`} className="hover:bg-slate-50/60">
                    <td className="py-2.5 font-medium text-slate-800">{a.registerNo}</td>
                    <td className="py-2.5 text-slate-700">{a.patientName}</td>
                    <td className="py-2.5 text-slate-600">{a.wardName}</td>
                    <td className="py-2.5 text-slate-600 max-w-[180px] truncate">{a.doctorName}</td>
                    <td className="py-2.5 text-slate-600 max-w-[160px] truncate">{a.insurerName}</td>
                    <td className="py-2.5 text-right">
                      <Badge variant={a.status === 'INBED' ? 'success' : 'secondary'}>
                        {a.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
