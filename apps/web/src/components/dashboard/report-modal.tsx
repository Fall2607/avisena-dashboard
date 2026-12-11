'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileDown,
  Loader2,
  Mail,
  Send,
  Square,
  X,
} from 'lucide-react';
import { fetchDashboardReport, sendDashboardReportEmail } from '@/lib/api';
import {
  generateManagementPdf,
  generateManagementPdfBase64,
} from '@/lib/pdf-report';
import { formatNumber, formatRupiah, formatShortDate } from '@/lib/utils';
import { useDashboardFilters } from './filter-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export function ReportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { filters } = useDashboardFilters();
  const [activeTab, setActiveTab] = useState<'summary' | 'daily'>('summary');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(
    'naufal.habib@avisenahospitals.com'
  );
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const { data: report, isLoading, isError, error } = useQuery({
    queryKey: [
      'dashboard-report',
      filters.startDate,
      filters.endDate,
      filters.insurerId,
    ],
    queryFn: () =>
      fetchDashboardReport({
        startDate: filters.startDate,
        endDate: filters.endDate,
        insurerId: filters.insurerId,
      }),
    enabled: open,
  });

  // Default all dates checked so daily breakdown is always included unless unchecked
  useEffect(() => {
    if (report) {
      setSelectedDates(report.dailyBreakdown.map((d) => d.date));
      setExpandedDates({});
    }
  }, [report?.range.startDate, report?.range.endDate, report?.insurerFilterName]);

  if (!open) return null;

  const allDates = report?.dailyBreakdown.map((d) => d.date) ?? [];
  const allSelected =
    allDates.length > 0 && selectedDates.length === allDates.length;

  const toggleDate = (dt: string) => {
    setSelectedDates((prev) =>
      prev.includes(dt) ? prev.filter((x) => x !== dt) : [...prev, dt]
    );
  };

  const toggleAllDates = () => {
    setSelectedDates(allSelected ? [] : allDates);
  };

  const toggleExpandDay = (dt: string) => {
    setExpandedDates((prev) => ({ ...prev, [dt]: !prev[dt] }));
  };

  const handleDownload = async () => {
    if (!report) return;
    try {
      setIsGenerating(true);
      await generateManagementPdf(report, { selectedDates });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendEmail = async () => {
    if (!report || !recipientEmail.trim()) return;
    try {
      setIsSendingEmail(true);
      setEmailStatus(null);
      const { base64, filename } = await generateManagementPdfBase64(report, {
        selectedDates,
      });
      await sendDashboardReportEmail({
        to: recipientEmail.trim(),
        startDate: report.range.startDate,
        endDate: report.range.endDate,
        insurerFilterName: report.insurerFilterName,
        grandTotalVisits: report.grandTotal.visits,
        grandTotalRevenue: report.grandTotal.revenue,
        sectionsSummary: report.sections.map((s) => ({
          title: s.title,
          totalVisits: s.totalVisits,
          totalRevenue: s.totalRevenue,
          arpp: s.arpp,
        })),
        filename,
        pdfBase64: base64,
      });
      setEmailStatus({
        type: 'success',
        message: `Laporan PDF berhasil dikirim ke ${recipientEmail.trim()}`,
      });
    } catch (err) {
      setEmailStatus({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mengirim laporan ke email.',
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-[#0B438C] to-[#009990] px-6 py-4 text-white">
          <div>
            <h2 className="text-base font-bold">
              Laporan Manajemen Interaktif &amp; Ekspor PDF
            </h2>
            <p className="text-xs text-teal-100">
              Periode {filters.startDate} s.d. {filters.endDate} &bull;{' '}
              {report?.insurerFilterName ?? 'Semua Penjamin'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-[#0B438C] text-white'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              Ringkasan &amp; Per Dokter
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'daily'
                  ? 'bg-[#009990] text-white'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Cek Rincian Per Tanggal
              {selectedDates.length > 0 && (
                <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">
                  {selectedDates.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === 'daily' && allDates.length > 0 && (
            <button
              type="button"
              onClick={toggleAllDates}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B438C] hover:underline cursor-pointer"
            >
              {allSelected ? (
                <CheckSquare className="h-4 w-4 text-[#009990]" />
              ) : (
                <Square className="h-4 w-4 text-slate-400" />
              )}
              {allSelected ? 'Batalkan Semua Tanggal' : 'Pilih Semua Tanggal'}
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {error instanceof Error ? error.message : 'Gagal memuat data laporan.'}
            </div>
          ) : isLoading || !report ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : activeTab === 'summary' ? (
            <>
              {/* Grand Summary */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {report.sections.map((s) => (
                  <div
                    key={s.key}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <p className="text-xs font-bold text-[#0B438C]">{s.title}</p>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-lg font-bold text-slate-900">
                        {formatNumber(s.totalVisits)} px
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {formatRupiah(s.totalRevenue)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {s.secondaryLabel}: {formatNumber(s.secondaryCount)} &bull;{' '}
                      {s.doctors.length} dokter
                    </p>
                  </div>
                ))}
              </div>

              {/* Guarantor & Doctor Preview */}
              {report.sections.map((s) => (
                <div
                  key={s.key}
                  className="rounded-xl border border-slate-200 overflow-hidden"
                >
                  <div className="flex items-center justify-between bg-slate-100/80 px-4 py-2.5 text-xs font-bold text-slate-800">
                    <span>{s.title} — Pembagi Penjamin &amp; Top Dokter</span>
                    <span className="text-[#009990]">
                      {formatRupiah(s.totalRevenue)}
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                    <div>
                      <p className="font-semibold text-slate-600 mb-2">
                        Pembagi Penjamin (Kunjungan / Pendapatan):
                      </p>
                      <div className="space-y-1.5">
                        {s.visitsByInsurer.map((v) => {
                          const rev =
                            s.revenueByInsurer.find(
                              (r) => r.insurerName === v.insurerName
                            )?.revenue ?? 0;
                          return (
                            <div
                              key={v.insurerName}
                              className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                            >
                              <span className="truncate pr-2 font-medium text-slate-700">
                                {v.insurerName}
                              </span>
                              <span className="shrink-0 text-slate-800">
                                <strong>{formatNumber(v.count)}</strong> px &bull;{' '}
                                <span className="text-emerald-700 font-semibold">
                                  {formatRupiah(rev)}
                                </span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-600 mb-2">
                        Rincian Dokter ({s.doctors.length} dokter di PDF):
                      </p>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                        {s.doctors.slice(0, 8).map((d) => (
                          <div
                            key={d.doctorName}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                          >
                            <span className="truncate pr-2 font-medium text-slate-700">
                              {d.doctorName}
                            </span>
                            <Badge variant="outline" className="shrink-0">
                              {formatNumber(d.total)} px
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-500">
                Centang tanggal yang ingin disertakan rinciannya ke dalam PDF, atau klik tanggal untuk melihat detail dokter &amp; penjamin secara langsung:
              </p>

              {report.dailyBreakdown.map((day) => {
                const isChecked = selectedDates.includes(day.date);
                const isExpanded = Boolean(expandedDates[day.date]);
                return (
                  <div
                    key={day.date}
                    className={`rounded-xl border transition-colors ${
                      isChecked
                        ? 'border-[#009990] bg-[#009990]/[0.03]'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleDate(day.date)}
                          className="text-slate-500 hover:text-[#009990] cursor-pointer"
                          aria-label={`Pilih tanggal ${day.date}`}
                        >
                          {isChecked ? (
                            <CheckSquare className="h-4.5 w-4.5 text-[#009990]" />
                          ) : (
                            <Square className="h-4.5 w-4.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleExpandDay(day.date)}
                          className="flex items-center gap-1.5 text-xs font-bold text-[#0B438C] hover:underline cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-[#009990]" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          )}
                          <span>{formatShortDate(day.date)}</span>
                          <span className="font-normal text-slate-400">
                            ({day.date})
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-slate-600">
                          RJ: <strong>{formatNumber(day.rajalVisits)}</strong>
                        </span>
                        <span className="text-slate-600">
                          RI: <strong>{formatNumber(day.ranapVisits)}</strong>
                        </span>
                        <span className="text-slate-600">
                          IGD: <strong>{formatNumber(day.igdVisits)}</strong>
                        </span>
                        <span className="font-bold text-emerald-700">
                          {formatRupiah(day.totalRevenue)}
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-white px-4 py-3">
                        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-100">
                          <table className="w-full text-left text-[11px]">
                            <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="px-2.5 py-1.5 font-semibold">Layanan</th>
                                <th className="px-2.5 py-1.5 font-semibold">Dokter (DPJP)</th>
                                <th className="px-2.5 py-1.5 font-semibold">Penjamin</th>
                                <th className="px-2.5 py-1.5 font-semibold text-right">
                                  Pasien
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {day.doctorDetails.map((d, idx) => (
                                <tr key={`${day.date}-${idx}`}>
                                  <td className="px-2.5 py-1.5 font-medium text-[#0B438C]">
                                    {d.service}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-slate-700">
                                    {d.doctorName}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-slate-600">
                                    {d.insurerName}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right font-semibold">
                                    {formatNumber(d.count)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5 space-y-2.5">
          {emailStatus && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                emailStatus.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{emailStatus.message}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 items-center gap-2 max-w-md">
              <div className="relative flex-1">
                <Mail className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                <Input
                  type="text"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="Email tujuan (pisahkan koma jika banyak)"
                  className="h-8.5 pl-8.5 text-xs rounded-xl bg-white"
                  aria-label="Email tujuan laporan"
                />
              </div>
              <Button
                size="sm"
                disabled={!report || isSendingEmail || !recipientEmail.trim()}
                onClick={handleSendEmail}
                className="bg-[#0B438C] text-white hover:bg-[#08346e] shrink-0"
              >
                {isSendingEmail ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{isSendingEmail ? 'Mengirim...' : 'Kirim ke Email'}</span>
              </Button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                Tutup
              </Button>
              <Button
                size="sm"
                disabled={!report || isGenerating}
                onClick={handleDownload}
                className="bg-[#009990] text-white hover:bg-[#007f77]"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>{isGenerating ? 'Menyusun PDF...' : 'Download PDF Interaktif'}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
