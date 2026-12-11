'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  Building2,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Globe,
  MousePointerClick,
  Search,
  Stethoscope,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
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
import { fetchRajalDayDetail, fetchRajalOverview } from '@/lib/api';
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
import { Input } from '@/components/ui/input';

function formatFullDateId(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function RajalClient() {
  const { filters } = useDashboardFilters();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [tableSearch, setTableSearch] = useState('');
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});
  const [openDoctors, setOpenDoctors] = useState<Record<string, boolean>>({});

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard-rajal', filters],
    queryFn: () => fetchRajalOverview(filters),
  });

  const {
    data: dayDetail,
    isLoading: isDayLoading,
    isError: isDayError,
  } = useQuery({
    queryKey: ['dashboard-rajal-day', selectedDate, filters],
    queryFn: () => fetchRajalDayDetail(selectedDate!, filters),
    enabled: Boolean(selectedDate),
  });

  const groupedTree = useMemo(() => {
    const rows = dayDetail?.breakdown ?? [];
    const q = tableSearch.trim().toLowerCase();
    const filtered = q
      ? rows.filter(
          (row) =>
            row.unitName.toLowerCase().includes(q) ||
            row.doctorName.toLowerCase().includes(q) ||
            row.insurerName.toLowerCase().includes(q)
        )
      : rows;

    const unitMap = new Map<
      string,
      {
        unitName: string;
        patientCount: number;
        onlineCount: number;
        totalRevenue: number;
        doctors: Map<
          string,
          {
            doctorName: string;
            patientCount: number;
            onlineCount: number;
            totalRevenue: number;
            insurers: {
              insurerName: string;
              patientCount: number;
              onlineCount: number;
              totalRevenue: number;
            }[];
          }
        >;
      }
    >();

    for (const r of filtered) {
      const u = unitMap.get(r.unitName) ?? {
        unitName: r.unitName,
        patientCount: 0,
        onlineCount: 0,
        totalRevenue: 0,
        doctors: new Map(),
      };
      u.patientCount += r.patientCount;
      u.onlineCount += r.onlineCount;
      u.totalRevenue += r.totalRevenue;

      const d = u.doctors.get(r.doctorName) ?? {
        doctorName: r.doctorName,
        patientCount: 0,
        onlineCount: 0,
        totalRevenue: 0,
        insurers: [],
      };
      d.patientCount += r.patientCount;
      d.onlineCount += r.onlineCount;
      d.totalRevenue += r.totalRevenue;
      d.insurers.push({
        insurerName: r.insurerName,
        patientCount: r.patientCount,
        onlineCount: r.onlineCount,
        totalRevenue: r.totalRevenue,
      });

      u.doctors.set(r.doctorName, d);
      unitMap.set(r.unitName, u);
    }

    return Array.from(unitMap.values())
      .map((u) => ({
        ...u,
        doctors: Array.from(u.doctors.values())
          .map((d) => ({
            ...d,
            insurers: d.insurers.sort(
              (a, b) => b.patientCount - a.patientCount || b.totalRevenue - a.totalRevenue
            ),
          }))
          .sort((a, b) => b.patientCount - a.patientCount || b.totalRevenue - a.totalRevenue),
      }))
      .sort((a, b) => b.patientCount - a.patientCount || b.totalRevenue - a.totalRevenue);
  }, [dayDetail?.breakdown, tableSearch]);

  const toggleUnit = (unitName: string) => {
    setOpenUnits((prev) => ({ ...prev, [unitName]: !prev[unitName] }));
  };

  const toggleDoctor = (unitName: string, doctorName: string) => {
    const key = `${unitName}__${doctorName}`;
    setOpenDoctors((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const expandAll = () => {
    const nextUnits: Record<string, boolean> = {};
    const nextDocs: Record<string, boolean> = {};
    for (const u of groupedTree) {
      nextUnits[u.unitName] = true;
      for (const d of u.doctors) {
        nextDocs[`${u.unitName}__${d.doctorName}`] = true;
      }
    }
    setOpenUnits(nextUnits);
    setOpenDoctors(nextDocs);
  };

  const collapseAll = () => {
    setOpenUnits({});
    setOpenDoctors({});
  };

  const activeTopUnits = useMemo(() => {
    if (selectedDate && dayDetail) {
      const m = new Map<string, number>();
      for (const r of dayDetail.breakdown) {
        m.set(r.unitName, (m.get(r.unitName) ?? 0) + r.patientCount);
      }
      return Array.from(m.entries())
        .map(([unitName, count]) => ({ unitId: unitName, unitName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    }
    return data?.topUnits ?? [];
  }, [selectedDate, dayDetail, data?.topUnits]);

  const activeTopDoctors = useMemo(() => {
    if (selectedDate && dayDetail) {
      const m = new Map<string, number>();
      for (const r of dayDetail.breakdown) {
        m.set(r.doctorName, (m.get(r.doctorName) ?? 0) + r.patientCount);
      }
      return Array.from(m.entries())
        .map(([doctorName, count]) => ({ doctorId: doctorName, doctorName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    }
    return data?.topDoctors ?? [];
  }, [selectedDate, dayDetail, data?.topDoctors]);

  const activeInsurerBreakdown = useMemo(() => {
    if (selectedDate && dayDetail) {
      const m = new Map<string, number>();
      for (const r of dayDetail.breakdown) {
        m.set(r.insurerName, (m.get(r.insurerName) ?? 0) + r.patientCount);
      }
      return Array.from(m.entries())
        .map(([insurerName, count]) => ({ insurerName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    }
    return data?.insurerBreakdown ?? [];
  }, [selectedDate, dayDetail, data?.insurerBreakdown]);

  const isSectionLoading = selectedDate ? isDayLoading || !dayDetail : isLoading || !data;

  return (
    <div className="space-y-6">
      {isError && (
        <Card className="border-rose-200 bg-rose-50">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <p>{error instanceof Error ? error.message : 'Gagal memuat data Rajal'}</p>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Kunjungan Rajal
            </CardTitle>
            <Stethoscope className="h-4 w-4 text-[#009990]" />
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
              Pasien Baru
            </CardTitle>
            <UserPlus className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatNumber(data.summary.newPatients)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {data.summary.totalVisits > 0
                    ? `${(
                        (data.summary.newPatients / data.summary.totalVisits) *
                        100
                      ).toFixed(1)}% dari total`
                    : '0%'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Registrasi Online (MJKN/Web)
            </CardTitle>
            <Globe className="h-4 w-4 text-[#009990]" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatNumber(data.summary.onlineRegistrations)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {data.summary.totalVisits > 0
                    ? `${(
                        (data.summary.onlineRegistrations /
                          data.summary.totalVisits) *
                        100
                      ).toFixed(1)}% online`
                    : '0%'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Rujuk ke Rawat Inap
            </CardTitle>
            <BedDouble className="h-4 w-4 text-[#F28C1B]" />
          </CardHeader>
          <CardContent>
            {isLoading || !data ? (
              <div className="h-10 animate-pulse rounded bg-slate-100" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatNumber(data.summary.admittedToInpatient)}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Pasien Rajal masuk opname
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-slate-500">
              Total Tarif RS Rajal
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
                  ARPP: {formatRupiah(data.summary.arpp)} &bull; Antrean s.d. lunas: {data.summary.avgQueueToPaidMin} mnt
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Full-Width Interactive Daily Trend */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base text-[#0B438C]">
              Tren Kunjungan Rawat Jalan Harian
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5 mt-0.5">
              <MousePointerClick className="h-3.5 w-3.5 text-[#009990]" />
              Klik batang grafik atau pilih tanggal di bawah untuk melihat rincian Poli, Dokter, Penjamin, Pendapatan &amp; Naik Ranap
            </CardDescription>
          </div>
          {selectedDate && (
            <Badge className="bg-[#0B438C] text-white self-start sm:self-auto">
              Terpilih: {formatShortDate(selectedDate)}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-[320px]">
            {isLoading || !data ? (
              <div className="h-full animate-pulse rounded-xl bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.dailyTrend}
                  onClick={(state) => {
                    if (state?.activeLabel) {
                      setSelectedDate(String(state.activeLabel));
                    }
                  }}
                  className="cursor-pointer"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    labelFormatter={(l) =>
                      `${formatFullDateId(String(l))} (Klik untuk rincian)`
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="online"
                    name="Online / MJKN"
                    stackId="a"
                    fill="#009990"
                    radius={[0, 0, 0, 0]}
                    onClick={(barData) => {
                      if (barData?.date) setSelectedDate(String(barData.date));
                    }}
                  />
                  <Bar
                    dataKey="walkIn"
                    name="Walk-In / Loket"
                    stackId="a"
                    fill="#0B438C"
                    radius={[4, 4, 0, 0]}
                    onClick={(barData) => {
                      if (barData?.date) setSelectedDate(String(barData.date));
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Quick clickable date pills */}
          {data && data.dailyTrend.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">
                Pilih Tanggal Cepat:
              </span>
              {data.dailyTrend.map((d) => {
                const isActive = selectedDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(isActive ? null : d.date)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#009990] text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-[#0B438C]/10 hover:text-[#0B438C]'
                    }`}
                  >
                    {formatShortDate(d.date)} ({d.visits})
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interactive Daily Drill-Down Panel */}
      {selectedDate && (
        <Card className="border-[#009990]/40 bg-white shadow-[0_6px_24px_rgba(0,153,144,0.08)]">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0B438C]/[0.03] to-[#009990]/[0.05] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#009990] text-white">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#0B438C]">
                  Rincian Rawat Jalan — {formatFullDateId(selectedDate)}
                </CardTitle>
                <CardDescription>
                  Detail Poli &rarr; Dokter &rarr; Penjamin &rarr; Jumlah Pasien &rarr; Total Tarif RS &amp; Rujukan Rawat Inap
                </CardDescription>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="inline-flex items-center gap-1.5 self-end sm:self-auto rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Tutup Rincian
            </button>
          </CardHeader>

          <CardContent className="space-y-6 pt-5">
            {isDayError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                Gagal memuat rincian tanggal {selectedDate}.
              </div>
            ) : isDayLoading || !dayDetail ? (
              <div className="space-y-3">
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
              </div>
            ) : (
              <>
                {/* Summary Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Kunjungan
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#0B438C]">
                      {formatNumber(dayDetail.summary.totalVisits)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatNumber(dayDetail.summary.uniquePatients)} pasien unik
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Online / MJKN
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#009990]">
                      {formatNumber(dayDetail.summary.onlineRegistrations)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      dari {formatNumber(dayDetail.summary.totalVisits)} kunjungan
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Pendapatan (Tarif RS)
                    </p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">
                      {formatRupiah(dayDetail.summary.totalRevenue)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Invoice status PAID
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#F28C1B]/30 bg-[#F28C1B]/[0.06] p-3">
                    <p className="text-[11px] font-medium text-[#b86209]">
                      Naik Rawat Inap via Rajal
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#F28C1B]">
                      {formatNumber(dayDetail.summary.admittedToInpatient)}
                    </p>
                    <p className="text-[11px] text-[#b86209]">
                      {dayDetail.inpatientByDoctor.length} dokter pengirim
                    </p>
                  </div>
                </div>

                {/* Poli > Dokter > Penjamin Nested Accordion Table */}
                <div className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">
                        Rincian Poli &rarr; Dokter &rarr; Penjamin
                      </h4>
                      <p className="text-xs text-slate-500">
                        {formatNumber(groupedTree.length)} poli aktif pada{' '}
                        {formatShortDate(selectedDate)} (klik baris Poli atau Dokter untuk buka/tutup)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium">
                        <button
                          type="button"
                          onClick={expandAll}
                          className="rounded-lg px-2.5 py-1 text-slate-600 hover:bg-white hover:text-[#0B438C] cursor-pointer"
                        >
                          Buka Semua
                        </button>
                        <button
                          type="button"
                          onClick={collapseAll}
                          className="rounded-lg px-2.5 py-1 text-slate-600 hover:bg-white hover:text-[#0B438C] cursor-pointer"
                        >
                          Tutup Semua
                        </button>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <Input
                          type="text"
                          placeholder="Cari poli, dokter, atau penjamin..."
                          value={tableSearch}
                          onChange={(e) => setTableSearch(e.target.value)}
                          className="h-8.5 pl-8.5 text-xs rounded-xl"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {/* Table Header */}
                    <div className="grid grid-cols-12 items-center border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
                      <div className="col-span-6 sm:col-span-7">
                        Poli / Dokter (DPJP) / Penjamin
                      </div>
                      <div className="col-span-3 sm:col-span-2 text-right">
                        Jumlah Pasien
                      </div>
                      <div className="col-span-3 text-right">
                        Total Pendapatan (Tarif RS)
                      </div>
                    </div>

                    {groupedTree.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-slate-500">
                        Tidak ada data yang cocok dengan pencarian.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {groupedTree.map((unit) => {
                          const isUnitOpen =
                            Boolean(tableSearch.trim()) || Boolean(openUnits[unit.unitName]);
                          return (
                            <div key={unit.unitName}>
                              {/* Level 1: Poli */}
                              <button
                                type="button"
                                onClick={() => toggleUnit(unit.unitName)}
                                className="grid w-full grid-cols-12 items-center px-4 py-3 text-left text-xs transition-colors hover:bg-[#0B438C]/[0.03] cursor-pointer"
                              >
                                <div className="col-span-6 sm:col-span-7 flex items-center gap-2.5 min-w-0 pr-2">
                                  {isUnitOpen ? (
                                    <ChevronDown className="h-4 w-4 shrink-0 text-[#0B438C]" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                                  )}
                                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0B438C]" />
                                  <span className="font-bold text-[#0B438C] truncate">
                                    {unit.unitName}
                                  </span>
                                  <span className="hidden md:inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 shrink-0">
                                    {unit.doctors.length} dokter
                                  </span>
                                </div>
                                <div className="col-span-3 sm:col-span-2 text-right font-bold text-slate-800">
                                  {formatNumber(unit.patientCount)}
                                  {unit.onlineCount > 0 && (
                                    <span className="block text-[10px] font-normal text-[#009990]">
                                      {unit.onlineCount} online
                                    </span>
                                  )}
                                </div>
                                <div className="col-span-3 text-right font-bold text-emerald-700">
                                  {formatRupiah(unit.totalRevenue)}
                                </div>
                              </button>

                              {/* Level 2: Dokter inside Poli */}
                              {isUnitOpen && (
                                <div className="border-t border-slate-100 bg-slate-50/40 divide-y divide-slate-100">
                                  {unit.doctors.map((doc) => {
                                    const docKey = `${unit.unitName}__${doc.doctorName}`;
                                    const isDocOpen =
                                      Boolean(tableSearch.trim()) || Boolean(openDoctors[docKey]);
                                    return (
                                      <div key={docKey}>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            toggleDoctor(unit.unitName, doc.doctorName)
                                          }
                                          className="grid w-full grid-cols-12 items-center pl-9 pr-4 py-2.5 text-left text-xs transition-colors hover:bg-[#009990]/[0.05] cursor-pointer"
                                        >
                                          <div className="col-span-6 sm:col-span-7 flex items-center gap-2 min-w-0 pr-2">
                                            {isDocOpen ? (
                                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#009990]" />
                                            ) : (
                                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                            )}
                                            <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#009990]" />
                                            <span className="font-semibold text-slate-800 truncate">
                                              {doc.doctorName}
                                            </span>
                                            <span className="hidden md:inline-block rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] text-slate-500 shrink-0">
                                              {doc.insurers.length} penjamin
                                            </span>
                                          </div>
                                          <div className="col-span-3 sm:col-span-2 text-right font-semibold text-slate-700">
                                            {formatNumber(doc.patientCount)}
                                            {doc.onlineCount > 0 && (
                                              <span className="block text-[10px] font-normal text-[#009990]">
                                                {doc.onlineCount} online
                                              </span>
                                            )}
                                          </div>
                                          <div className="col-span-3 text-right font-semibold text-emerald-700">
                                            {formatRupiah(doc.totalRevenue)}
                                          </div>
                                        </button>

                                        {/* Level 3: Penjamin inside Dokter */}
                                        {isDocOpen && (
                                          <div className="border-t border-slate-100/80 bg-white divide-y divide-slate-100/80">
                                            {doc.insurers.map((ins, idx) => (
                                              <div
                                                key={`${docKey}-${ins.insurerName}-${idx}`}
                                                className="grid grid-cols-12 items-center pl-16 pr-4 py-2 text-xs"
                                              >
                                                <div className="col-span-6 sm:col-span-7 flex items-center gap-2 min-w-0 pr-2">
                                                  <span className="text-[11px] font-medium text-slate-400 w-4 shrink-0">
                                                    {idx + 1}.
                                                  </span>
                                                  <Badge
                                                    variant="outline"
                                                    className="font-normal text-slate-700"
                                                  >
                                                    {ins.insurerName}
                                                  </Badge>
                                                </div>
                                                <div className="col-span-3 sm:col-span-2 text-right font-medium text-slate-700">
                                                  {formatNumber(ins.patientCount)}{' '}
                                                  <span className="text-[10px] text-slate-400">
                                                    pasien
                                                  </span>
                                                </div>
                                                <div className="col-span-3 text-right font-medium text-emerald-700">
                                                  {formatRupiah(ins.totalRevenue)}
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pasien Naik Rawat Inap via Rajal */}
                <div className="space-y-3 rounded-xl border border-[#F28C1B]/25 bg-[#F28C1B]/[0.03] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-[#F28C1B]" />
                      <h4 className="text-sm font-bold text-slate-800">
                        Pasien Naik Rawat Inap via Rawat Jalan
                      </h4>
                    </div>
                    <Badge variant="warning">
                      {formatNumber(dayDetail.summary.admittedToInpatient)} pasien
                    </Badge>
                  </div>

                  {dayDetail.summary.admittedToInpatient === 0 ? (
                    <p className="text-xs text-slate-500">
                      Tidak ada pasien Rawat Jalan yang dirujuk masuk Rawat Inap pada tanggal ini.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                      {/* Per Dokter Pengirim */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-600">
                          Rincian per Dokter Pengirim:
                        </p>
                        <div className="space-y-1.5">
                          {dayDetail.inpatientByDoctor.map((d, i) => (
                            <div
                              key={`${d.doctorName}-${d.unitName}-${i}`}
                              className="flex items-center justify-between rounded-lg border border-amber-200/70 bg-white px-3 py-2 text-xs"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="font-semibold text-slate-800 truncate">
                                  {d.doctorName}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {d.unitName}
                                </p>
                              </div>
                              <Badge variant="warning" className="shrink-0">
                                {d.count} pasien
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Daftar Pasien */}
                      <div className="lg:col-span-2 max-h-[240px] overflow-auto rounded-xl border border-amber-200/70 bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-amber-50/70 border-b border-amber-200/70 text-slate-600">
                            <tr>
                              <th className="px-3 py-2 font-semibold">No. Reg</th>
                              <th className="px-3 py-2 font-semibold">Pasien</th>
                              <th className="px-3 py-2 font-semibold">Poli Asal</th>
                              <th className="px-3 py-2 font-semibold">Dokter</th>
                              <th className="px-3 py-2 font-semibold">Penjamin</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {dayDetail.inpatientPatients.map((p, i) => (
                              <tr key={`${p.registerNo}-${i}`}>
                                <td className="px-3 py-2 font-medium text-slate-800">
                                  {p.registerNo}
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {p.patientName}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {p.unitName}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {p.doctorName}
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {p.insurerName}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Top Poli, DPJP & Penjamin */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Top 8 Poli Rawat Jalan</CardTitle>
              <CardDescription>
                {selectedDate
                  ? `Volume kunjungan pada ${formatShortDate(selectedDate)}`
                  : 'Volume kunjungan per poliklinik'}
              </CardDescription>
            </div>
            {selectedDate && (
              <Badge variant="outline" className="text-[10px] border-[#009990]/40 text-[#009990]">
                {formatShortDate(selectedDate)}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="h-[300px]">
            {isSectionLoading ? (
              <div className="h-full animate-pulse rounded bg-slate-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeTopUnits}
                  layout="vertical"
                  margin={{ left: 10, right: 15 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="unitName"
                    width={125}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Kunjungan"
                    fill="#009990"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Top 8 DPJP Rawat Jalan</CardTitle>
              <CardDescription>
                {selectedDate
                  ? `Dokter terbanyak pada ${formatShortDate(selectedDate)}`
                  : 'Dokter dengan kunjungan terbanyak'}
              </CardDescription>
            </div>
            {selectedDate ? (
              <Badge variant="outline" className="text-[10px] border-[#009990]/40 text-[#009990]">
                {formatShortDate(selectedDate)}
              </Badge>
            ) : (
              <Users className="h-4 w-4 text-slate-400" />
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {isSectionLoading ? (
              <div className="h-48 animate-pulse rounded bg-slate-100" />
            ) : (
              activeTopDoctors.map((doc, idx) => (
                <div
                  key={doc.doctorId}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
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
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Distribusi Penjamin Rawat Jalan</CardTitle>
              <CardDescription>
                {selectedDate
                  ? `Penjamin pada ${formatShortDate(selectedDate)}`
                  : 'Berdasarkan penjamin / company partner'}
              </CardDescription>
            </div>
            {selectedDate && (
              <Badge variant="outline" className="text-[10px] border-[#009990]/40 text-[#009990]">
                {formatShortDate(selectedDate)}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {isSectionLoading ? (
              <div className="h-48 animate-pulse rounded bg-slate-100" />
            ) : (
              activeInsurerBreakdown.map((ins) => (
                <div
                  key={ins.insurerName}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate pr-2">
                    {ins.insurerName}
                  </span>
                  <span className="font-bold text-[#0B438C] shrink-0">
                    {formatNumber(ins.count)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Recent Visits Table */}
      <Card>
        <CardHeader>
          <CardTitle>15 Kunjungan Rawat Jalan Terbaru</CardTitle>
          <CardDescription>
            Sesuai filter periode, poli, DPJP, dan penjamin
          </CardDescription>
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
                  <th className="pb-2 font-medium">Poli</th>
                  <th className="pb-2 font-medium">DPJP</th>
                  <th className="pb-2 font-medium">Penjamin</th>
                  <th className="pb-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentVisits.map((v, i) => (
                  <tr key={`${v.registerNo}-${i}`} className="hover:bg-slate-50/60">
                    <td className="py-2.5 font-medium text-slate-800">
                      {v.registerNo}
                    </td>
                    <td className="py-2.5 text-slate-700">{v.patientName}</td>
                    <td className="py-2.5 text-slate-600">{v.unitName}</td>
                    <td className="py-2.5 text-slate-600 max-w-[180px] truncate">
                      {v.doctorName}
                    </td>
                    <td className="py-2.5 text-slate-600 max-w-[160px] truncate">
                      {v.insurerName}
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
