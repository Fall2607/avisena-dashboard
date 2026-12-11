'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  Ambulance,
  BedDouble,
  LogOut,
  Search,
  TrendingUp,
  UserCheck,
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
import { fetchIgdOverview } from '@/lib/api';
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
import { Input } from '@/components/ui/input';

export function IgdClient() {
  const { filters } = useDashboardFilters();
  const [doctorSearch, setDoctorSearch] = useState('');

  const igdFilters = {
    startDate: filters.startDate,
    endDate: filters.endDate,
    doctorId: filters.doctorId,
    insurerId: filters.insurerId,
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard-igd', igdFilters],
    queryFn: () => fetchIgdOverview(igdFilters),
  });

  const filteredDoctors =
    data?.doctorPerformance.filter((d) => {
      if (!doctorSearch.trim()) return true;
      const q = doctorSearch.toLowerCase();
      return (
        d.doctorName.toLowerCase().includes(q) ||
        d.profession.toLowerCase().includes(q)
      );
    }) ?? [];

  const top10DoctorChart = (data?.doctorPerformance ?? [])
    .filter((d) => d.doctorId !== 'unassigned')
    .slice(0, 10);

  return (
    <div className="space-y-6">
      {isError && (
        <Card className="border-rose-200 bg-rose-50">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <p>{error instanceof Error ? error.message : 'Gagal memuat data IGD'}</p>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Kunjungan IGD
            </CardTitle>
            <Ambulance className="h-4 w-4 text-[#F28C1B]" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-[#0B438C]">
                  {formatNumber(data.summary.totalVisits)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatNumber(data.summary.uniquePatients)} pasien unik
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Pasien Pulang IGD
            </CardTitle>
            <LogOut className="h-4 w-4 text-[#009990]" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-[#009990]">
                  {formatNumber(data.summary.dischargedCount)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {data.summary.totalVisits > 0
                    ? `${(100 - data.summary.inpatientRatio).toFixed(1)}% dari total px`
                    : '0%'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Naik Rawat Inap (MRS)
            </CardTitle>
            <BedDouble className="h-4 w-4 text-[#F28C1B]" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#F28C1B]">
                    {formatNumber(data.summary.admittedToInpatient)}
                  </span>
                  <Badge variant="warning" className="text-[11px]">
                    {data.summary.inpatientRatio}%
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Rasio konversi ke Rawat Inap
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Waktu Layanan IGD
            </CardTitle>
            <Activity className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-[#0B438C]">
                  {data.summary.avgErStayMin} mnt
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Ke Ranap: <strong>{data.summary.avgErToRanapMin} mnt</strong> &bull; Proses: {formatNumber(data.summary.inProcessCount)}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Tarif RS IGD
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold text-emerald-700">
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

      {/* Full-Width Daily Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Tren Kunjungan IGD Harian</CardTitle>
          <CardDescription>
            Perbandingan total pasien IGD vs yang masuk Rawat Inap (MRS)
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[300px]">
          {isLoading || !data ? (
            <div className="h-full animate-pulse rounded bg-slate-100" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip labelFormatter={(l) => formatShortDate(String(l))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="visits"
                  name="Total Pasien IGD"
                  stroke="#0B438C"
                  fill="#0B438C"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="admitted"
                  name="Naik Ranap (MRS)"
                  stroke="#F28C1B"
                  fill="#F28C1B"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Doctor Performance Chart + Incident & Insurer */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#009990]" />
              Perbandingan Pasien Pulang vs Naik Ranap per Dokter (Top 10)
            </CardTitle>
            <CardDescription>
              Visualisasi kontribusi dokter IGD dalam menangani pasien pulang &amp; rujukan Rawat Inap
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={top10DoctorChart}
                  layout="vertical"
                  margin={{ left: 10, right: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="doctorName"
                    width={160}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="dischargedCount"
                    name="Pasien Pulang"
                    stackId="a"
                    fill="#009990"
                  />
                  <Bar
                    dataKey="inpatientCount"
                    name="Naik Ranap"
                    stackId="a"
                    fill="#F28C1B"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Distribusi Penjamin IGD</CardTitle>
            <CardDescription>Berdasarkan penjamin / company partner</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isLoading || !data ? (
              <div className="h-48 animate-pulse rounded bg-slate-100" />
            ) : (
              data.insurerBreakdown.map((ins) => (
                <div
                  key={ins.insurerName}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate pr-2">
                    {ins.insurerName}
                  </span>
                  <span className="font-bold text-[#0B438C] shrink-0">
                    {formatNumber(ins.count)} pasien
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Detailed Doctor Ratio Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base text-[#0B438C]">
              Rasio Kinerja Dokter IGD (Total Pasien vs Pulang vs Naik Ranap)
            </CardTitle>
            <CardDescription>
              DPJP Dokter Pertama dari catatan medis (integrated_notes &amp; anamnesas)
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <Input
              type="text"
              placeholder="Cari nama dokter atau profesi..."
              value={doctorSearch}
              onChange={(e) => setDoctorSearch(e.target.value)}
              className="h-8.5 pl-8.5 text-xs rounded-xl"
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {isLoading || !data ? (
            <div className="h-48 animate-pulse rounded bg-slate-100" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 font-semibold">Nama DPJP / Dokter IGD</th>
                  <th className="pb-2.5 font-semibold">Profesi</th>
                  <th className="pb-2.5 font-semibold text-right">Total Pasien</th>
                  <th className="pb-2.5 font-semibold text-right">Pasien Pulang</th>
                  <th className="pb-2.5 font-semibold text-right">Naik Ranap</th>
                  <th className="pb-2.5 font-semibold text-right w-[180px]">
                    Rasio Naik Ranap (%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDoctors.map((doc) => (
                  <tr key={doc.doctorId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-semibold text-slate-800">
                      {doc.doctorName}
                    </td>
                    <td className="py-2.5 text-slate-500">{doc.profession}</td>
                    <td className="py-2.5 text-right font-bold text-[#0B438C]">
                      {formatNumber(doc.totalPatients)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#009990]">
                      {formatNumber(doc.dischargedCount)}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#F28C1B]">
                      {formatNumber(doc.inpatientCount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#F28C1B]"
                            style={{ width: `${Math.min(doc.inpatientRatio, 100)}%` }}
                          />
                        </div>
                        <span className="w-11 font-bold text-slate-700">
                          {doc.inpatientRatio}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Recent ER Visits */}
      <Card>
        <CardHeader>
          <CardTitle>15 Kunjungan IGD Terbaru</CardTitle>
          <CardDescription>Sesuai filter periode, dokter IGD, dan penjamin</CardDescription>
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
                  <th className="pb-2 font-medium">Dokter IGD</th>
                  <th className="pb-2 font-medium">Penjamin</th>
                  <th className="pb-2 font-medium">Tindak Lanjut</th>
                  <th className="pb-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentVisits.map((v, i) => (
                  <tr key={`${v.registerNo}-${i}`} className="hover:bg-slate-50/60">
                    <td className="py-2.5 font-medium text-slate-800">{v.registerNo}</td>
                    <td className="py-2.5 text-slate-700">{v.patientName}</td>
                    <td className="py-2.5 text-slate-600 max-w-[180px] truncate">{v.doctorName}</td>
                    <td className="py-2.5 text-slate-600 max-w-[160px] truncate">{v.insurerName}</td>
                    <td className="py-2.5">
                      {v.isInpatient ? (
                        <Badge variant="warning">Masuk Ranap</Badge>
                      ) : (
                        <span className="text-slate-500">Pulang / Observasi</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <Badge variant="secondary">{v.status}</Badge>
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
