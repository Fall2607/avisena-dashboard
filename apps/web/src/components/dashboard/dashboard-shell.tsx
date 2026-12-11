'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ambulance,
  BedDouble,
  Building2,
  CalendarDays,
  CalendarRange,
  FileDown,
  FilterX,
  LayoutDashboard,
  LogIn,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { fetchFilterOptions } from '@/lib/api';
import { ReportModal } from './report-modal';
import { useDashboardFilters } from './filter-context';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { MonthPicker } from '@/components/ui/month-picker';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  {
    href: '/',
    label: 'Ringkasan',
    icon: LayoutDashboard,
    activeClass: 'bg-[#0B438C] text-white shadow-sm',
  },
  {
    href: '/rajal',
    label: 'Rawat Jalan',
    icon: Stethoscope,
    activeClass: 'bg-[#009990] text-white shadow-sm',
  },
  {
    href: '/ranap',
    label: 'Rawat Inap',
    icon: BedDouble,
    activeClass: 'bg-[#0B438C] text-white shadow-sm',
  },
  {
    href: '/igd',
    label: 'IGD',
    icon: Ambulance,
    activeClass: 'bg-[#F28C1B] text-white shadow-sm',
  },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [reportOpen, setReportOpen] = useState(false);

  const {
    filters,
    dateMode,
    month,
    maxMonth,
    setMonth,
    setDateRange,
    setDateMode,
    setUnitId,
    setDoctorId,
    setInsurerId,
    resetFilters,
  } = useDashboardFilters();

  const { data: filterOptions } = useQuery({
    queryKey: ['dashboard-filter-options'],
    queryFn: fetchFilterOptions,
    staleTime: 5 * 60 * 1000,
  });

  const isRajal = pathname.startsWith('/rajal');
  const isRanap = pathname.startsWith('/ranap');
  const isIgd = pathname.startsWith('/igd');

  const showUnitFilter = isRajal || isRanap;
  const showDoctorFilter = isRajal || isRanap || isIgd;

  const activeFilterCount =
    [
      showUnitFilter ? filters.unitId : undefined,
      showDoctorFilter ? filters.doctorId : undefined,
      filters.insurerId,
    ].filter(Boolean).length +
    (dateMode === 'range' || month !== maxMonth ? 1 : 0);

  const handleRefresh = () => {
    queryClient.invalidateQueries();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
      {/* Modern Floating Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative h-10 w-10 overflow-hidden rounded-xl bg-white p-1 ring-1 ring-slate-200/80 shadow-2xs">
              <Image
                src="/images/avisena-logo.png"
                alt="RSU Avisena Cimahi"
                fill
                className="object-contain p-0.5"
                priority
              />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-[#0B438C] group-hover:text-[#009990] transition-colors">
                RSU Avisena Cimahi
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Executive Management Dashboard
              </p>
            </div>
          </Link>

          {/* Segmented Pill Navigation (Replaces Rigid Sidebar) */}
          <nav
            aria-label="Navigasi Layanan"
            className="order-3 w-full sm:order-2 sm:w-auto flex items-center justify-start sm:justify-center gap-1 overflow-x-auto rounded-full border border-slate-200/90 bg-slate-100/80 p-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-all',
                    isActive
                      ? item.activeClass
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="order-2 sm:order-3 flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setReportOpen(true)}
              className="rounded-full bg-[#009990] text-white hover:bg-[#007f77] shadow-xs"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Laporan &amp; PDF</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="rounded-full border-slate-200 bg-white text-slate-700 hover:border-[#009990]/40 hover:text-[#009990]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Refresh</span>
            </Button>

            <Link href="/login">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full border-[#0B438C]/20 bg-[#0B438C]/5 text-[#0B438C] hover:bg-[#0B438C] hover:text-white"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Login UI</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6 lg:px-8 space-y-5">
        {/* Airy Floating Filter Card */}
        <section
          aria-label="Filter Dashboard"
          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(11,67,140,0.04)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#009990]/10 text-[#009990]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-700">
                Filter Data Layanan
              </span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#0B438C]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0B438C]">
                  {activeFilterCount} aktif
                </span>
              )}
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" />
                Reset Filter
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            {/* Period: monthly by default, optional custom range */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setDateMode('month')}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    dateMode === 'month'
                      ? 'bg-white text-[#0B438C] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setDateMode('range')}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                    dateMode === 'range'
                      ? 'bg-white text-[#0B438C] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  <CalendarRange className="h-3.5 w-3.5" />
                  Rentang Tanggal
                </button>
              </div>

              {dateMode === 'month' ? (
                <MonthPicker value={month} onChange={setMonth} maxMonth={maxMonth} />
              ) : (
                <DateRangePicker
                  key={`${filters.startDate}-${filters.endDate}`}
                  startDate={filters.startDate}
                  endDate={filters.endDate}
                  onApply={setDateRange}
                />
              )}
            </div>

            <div className="hidden xl:block h-6 w-px bg-slate-200" />

            {/* Searchable dropdowns (General: Penjamin; Tab-specific: Poli/Bangsal & DPJP) */}
            <div
              className={cn(
                'grid flex-1 grid-cols-1 gap-2',
                showUnitFilter && showDoctorFilter
                  ? 'sm:grid-cols-3'
                  : showDoctorFilter
                  ? 'sm:grid-cols-2'
                  : 'sm:grid-cols-1 xl:max-w-xs'
              )}
            >
              {showUnitFilter && (
                <SearchableSelect
                  value={filters.unitId}
                  onChange={setUnitId}
                  options={filterOptions?.units ?? []}
                  placeholder={isRanap ? 'Semua Bangsal / Unit' : 'Semua Poli / Unit'}
                  searchPlaceholder={
                    isRanap ? 'Cari bangsal atau unit...' : 'Cari poli atau unit...'
                  }
                  icon={Building2}
                  iconClassName="text-[#0B438C]"
                />
              )}
              {showDoctorFilter && (
                <SearchableSelect
                  value={filters.doctorId}
                  onChange={setDoctorId}
                  options={filterOptions?.doctors ?? []}
                  placeholder={isIgd ? 'Semua Dokter IGD' : 'Semua DPJP'}
                  searchPlaceholder="Cari nama dokter..."
                  icon={UserCheck}
                  iconClassName="text-[#009990]"
                />
              )}
              <SearchableSelect
                value={filters.insurerId}
                onChange={setInsurerId}
                options={filterOptions?.insurers ?? []}
                placeholder="Semua Penjamin"
                searchPlaceholder="Cari penjamin / asuransi..."
                icon={ShieldCheck}
                iconClassName="text-[#F28C1B]"
              />
            </div>
          </div>
        </section>

        {children}
      </main>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}
