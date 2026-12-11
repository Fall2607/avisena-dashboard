import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DashboardReport, ReportServiceSection } from '@avisena/shared';
import {
  drawVectorDailyBarChart,
  drawVectorHorizontalBarChart,
  drawVectorPieChart,
} from './pdf-charts';
import { formatCompactRupiah, formatNumber, formatRupiah } from './utils';

const BRAND_NAVY: [number, number, number] = [11, 67, 140];
const BRAND_TEAL: [number, number, number] = [0, 153, 144];
const BRAND_AMBER: [number, number, number] = [242, 140, 27];

function getSectionColor(key: ReportServiceSection['key']): [number, number, number] {
  if (key === 'rajal') return BRAND_TEAL;
  if (key === 'ranap') return BRAND_NAVY;
  return BRAND_AMBER;
}

function splitInsurerCounts(insurers: { insurerName: string; count: number }[]) {
  let bpjs = 0;
  let umum = 0;
  let asuransiLain = 0;
  const otherDetails: string[] = [];

  for (const ins of insurers) {
    const upper = ins.insurerName.toUpperCase();
    if (upper.includes('BPJS')) {
      bpjs += ins.count;
    } else if (upper.includes('UMUM')) {
      umum += ins.count;
    } else {
      asuransiLain += ins.count;
      otherDetails.push(`${ins.insurerName}: ${formatNumber(ins.count)}`);
    }
  }

  return {
    bpjs,
    umum,
    asuransiLain,
    otherLabel:
      asuransiLain > 0
        ? `${formatNumber(asuransiLain)} (${otherDetails.join(', ')})`
        : '0',
  };
}

function formatDateId(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch('/images/avisena-logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface PdfExportOptions {
  /** Dates (YYYY-MM-DD) to include in the per-date doctor/insurer appendix. Defaults to all dates. */
  selectedDates?: string[];
}

export async function createManagementPdfDocument(
  report: DashboardReport,
  options?: PdfExportOptions
): Promise<{ doc: jsPDF; filename: string }> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 28;
  const logoDataUrl = await loadLogoDataUrl();

  const selectedDateSet = new Set(
    options?.selectedDates ?? report.dailyBreakdown.map((d) => d.date)
  );
  const includedDays = report.dailyBreakdown.filter((d) =>
    selectedDateSet.has(d.date)
  );

  // Header Banner
  doc.setFillColor(...BRAND_NAVY);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(...BRAND_TEAL);
  doc.rect(0, 28.5, pageWidth, 1.5, 'F');

  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 5, 18, 18, 2, 2, 'F');
    doc.addImage(logoDataUrl, 'PNG', 15.5, 6.5, 15, 15);
  }

  const textStartX = logoDataUrl ? 36 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('LAPORAN MANAJEMEN & KINERJA LAYANAN', textStartX, 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('RSU Avisena Cimahi — Rawat Jalan, Rawat Inap & IGD', textStartX, 18.5);

  const periodStr = `Periode: ${formatDateId(report.range.startDate)} – ${formatDateId(
    report.range.endDate
  )}  |  Penjamin: ${report.insurerFilterName ?? 'Semua Penjamin'}`;
  doc.setFontSize(8);
  doc.text(periodStr, textStartX, 24);

  let cursorY = 37;

  // 1. Executive Summary Table
  doc.setTextColor(...BRAND_NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('1. Ringkasan Eksekutif Kunjungan & Pendapatan (Total Tarif RS)', 14, cursorY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('(Klik nama layanan pada tabel untuk lompat langsung ke halaman rincian)', 14, cursorY + 4);
  cursorY += 6.5;

  const summaryRows = report.sections.map((s) => [
    `${s.title}  >`,
    formatNumber(s.totalVisits),
    formatNumber(s.uniquePatients),
    `${s.secondaryLabel}: ${formatNumber(s.secondaryCount)}`,
    formatRupiah(s.arpp),
    formatRupiah(s.totalRevenue),
  ]);

  const grandArpp =
    report.grandTotal.visits > 0
      ? Math.round(report.grandTotal.revenue / report.grandTotal.visits)
      : 0;

  summaryRows.push([
    'GRAND TOTAL (3 LAYANAN)',
    formatNumber(report.grandTotal.visits),
    '-',
    '-',
    formatRupiah(grandArpp),
    formatRupiah(report.grandTotal.revenue),
  ]);

  const summaryCellCoords: { rowIndex: number; x: number; y: number; w: number; h: number }[] = [];

  autoTable(doc, {
    startY: cursorY,
    head: [
      [
        'Layanan',
        'Kunjungan',
        'Px Unik',
        'Tindak Lanjut',
        'ARPP / Pasien',
        'Total Tarif RS',
      ],
    ],
    body: summaryRows,
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: BRAND_NAVY, textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { textColor: BRAND_NAVY, fontStyle: 'bold' },
      1: { halign: 'right' },
      2: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === summaryRows.length - 1) {
        data.cell.styles.fillColor = [235, 245, 244];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = BRAND_NAVY;
      }
    },
    didDrawCell: (data) => {
      if (
        data.section === 'body' &&
        data.column.index === 0 &&
        data.row.index < report.sections.length
      ) {
        summaryCellCoords.push({
          rowIndex: data.row.index,
          x: data.cell.x,
          y: data.cell.y,
          w: data.cell.width,
          h: data.cell.height,
        });
      }
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // 100% Vector Executive Charts (HD at any zoom)
  const halfW = (contentWidth - 4) / 2;
  const chartH = 46;

  drawVectorPieChart(doc, {
    x: 14,
    y: cursorY,
    w: halfW,
    h: chartH,
    title: 'Proporsi Tarif RS per Layanan',
    slices: report.sections.map((s) => ({
      label: s.title,
      value: s.totalRevenue,
      color: getSectionColor(s.key),
    })),
    valueFormatter: formatCompactRupiah,
  });

  drawVectorDailyBarChart(doc, {
    x: 14 + halfW + 4,
    y: cursorY,
    w: halfW,
    h: chartH,
    title: 'Kunjungan Harian (RJ / RI / IGD)',
    days: report.dailyBreakdown.map((d) => ({
      date: d.date,
      rajal: d.rajalVisits,
      ranap: d.ranapVisits,
      igd: d.igdVisits,
    })),
  });

  cursorY += chartH + 7;

  // Daily Summary Table on Page 1
  if (includedDays.length > 0) {
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(...BRAND_NAVY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `Rekapitulasi Harian (${includedDays.length} Tanggal Terpilih)`,
      14,
      cursorY
    );
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      head: [['Tanggal', 'Rajal', 'Ranap', 'IGD', 'Total Kunjungan', 'Total Tarif RS']],
      body: includedDays.map((d) => [
        formatDateId(d.date),
        formatNumber(d.rajalVisits),
        formatNumber(d.ranapVisits),
        formatNumber(d.igdVisits),
        formatNumber(d.totalVisits),
        formatRupiah(d.totalRevenue),
      ]),
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: BRAND_TEAL, textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { textColor: BRAND_NAVY, fontStyle: 'bold' },
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
  }

  const sectionPageMap = new Map<number, number>();

  // 2. Per-Service Sections (Each starts on its own separate page!)
  report.sections.forEach((sec, idx) => {
    doc.addPage();
    cursorY = 18;
    sectionPageMap.set(idx, doc.getCurrentPageInfo().pageNumber);

    const color = getSectionColor(sec.key);
    doc.setFillColor(...color);
    doc.roundedRect(14, cursorY - 5, contentWidth, 8.5, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      `${idx + 2}. ${sec.title} — ${formatNumber(sec.totalVisits)} Kunjungan | ${formatRupiah(
        sec.totalRevenue
      )}`,
      17,
      cursorY + 0.8
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('^ Ringkasan', pageWidth - 17, cursorY + 0.8, { align: 'right' });
    doc.link(pageWidth - 38, cursorY - 4.5, 22, 7.5, { pageNumber: 1 });

    cursorY += 6;

    // KPI Strip inside each service section (ARPP + Turnaround / Ranap BOR-ALOS-TOI-BTO)
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, cursorY - 1, contentWidth, 8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...BRAND_NAVY);
    const kpiLine = sec.ranapIndicators
      ? `ARPP: ${formatRupiah(sec.arpp)}   |   BOR Periode: ${
          sec.ranapIndicators.borPeriodPercentage
        }%   |   ALOS: ${sec.ranapIndicators.avgLosDays} hr   |   TOI: ${
          sec.ranapIndicators.toiDays
        } hr   |   BTO: ${sec.ranapIndicators.btoTimes}x (${
          sec.ranapIndicators.totalBeds
        } Bed)`
      : `ARPP (Rata-rata Tarif/Pasien): ${formatRupiah(sec.arpp)}   |   ${
          sec.key === 'rajal'
            ? 'Waktu Antrean s.d. Lunas'
            : 'Rata-rata Waktu Layanan IGD'
        }: ${sec.avgTurnaroundMin ?? 0} menit`;
    doc.text(kpiLine, 17, cursorY + 4);
    cursorY += 10;

    // 100% Vector Charts Row: Pie Chart Guarantor + Top 6 Doctors Bar Chart
    drawVectorPieChart(doc, {
      x: 14,
      y: cursorY,
      w: halfW,
      h: chartH,
      title: `Proporsi Penjamin (${sec.title})`,
      slices: sec.visitsByInsurer.map((v) => ({
        label: v.insurerName,
        value: v.count,
      })),
    });

    drawVectorHorizontalBarChart(doc, {
      x: 14 + halfW + 4,
      y: cursorY,
      w: halfW,
      h: chartH,
      title: `Top 6 Dokter (${sec.title})`,
      items: sec.doctors.map((d) => ({ label: d.doctorName, value: d.total })),
      rgb: color,
    });

    cursorY += chartH + 6;

    // 2A. Guarantor Split Table
    const insurerNames = new Set<string>([
      ...sec.visitsByInsurer.map((v) => v.insurerName),
      ...sec.revenueByInsurer.map((r) => r.insurerName),
    ]);
    const visitMap = new Map(sec.visitsByInsurer.map((v) => [v.insurerName, v.count]));
    const revMap = new Map(
      sec.revenueByInsurer.map((r) => [
        r.insurerName,
        { revenue: r.revenue, invoiceCount: r.invoiceCount },
      ])
    );

    const guarantorRows = Array.from(insurerNames)
      .map((name) => {
        const visits = visitMap.get(name) ?? 0;
        const revObj = revMap.get(name) ?? { revenue: 0, invoiceCount: 0 };
        const visitPct =
          sec.totalVisits > 0 ? ((visits / sec.totalVisits) * 100).toFixed(1) : '0.0';
        const revPct =
          sec.totalRevenue > 0
            ? ((revObj.revenue / sec.totalRevenue) * 100).toFixed(1)
            : '0.0';
        return {
          name,
          visits,
          visitPct,
          invoiceCount: revObj.invoiceCount,
          revenue: revObj.revenue,
          revPct,
        };
      })
      .sort((a, b) => b.visits - a.visits || b.revenue - a.revenue);

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('A. Pembagi Penjamin / Guarantor (Kunjungan & Pendapatan)', 14, cursorY + 1);
    cursorY += 3;

    autoTable(doc, {
      startY: cursorY,
      head: [
        [
          'Penjamin / Guarantor',
          'Kunjungan',
          '% Kunj.',
          'Invoice',
          'Total Tarif RS',
          '% Pend.',
        ],
      ],
      body:
        guarantorRows.length > 0
          ? guarantorRows.map((g) => [
              g.name,
              formatNumber(g.visits),
              `${g.visitPct}%`,
              formatNumber(g.invoiceCount),
              formatRupiah(g.revenue),
              `${g.revPct}%`,
            ])
          : [['Tidak ada data pada periode ini', '0', '0%', '0', 'Rp 0', '0%']],
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: color, textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
        5: { halign: 'right' },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

    // 2B. Paparan Per Tanggal KHUSUS Section ini (Rajal / Ranap / IGD)
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 18;
    }

    const dailyTitle =
      sec.key === 'rajal'
        ? 'B. Paparan Kunjungan Rawat Jalan Per Tanggal'
        : sec.key === 'ranap'
        ? 'B. Paparan Pasien Masuk Ranap & Pulang Per Tanggal'
        : 'B. Paparan Kunjungan IGD Per Tanggal';

    const dailyHeaders =
      sec.key === 'rajal'
        ? [['Tanggal', 'Total Kunjungan', 'Online / MJKN', 'Walk-In', 'Naik Ranap', 'Total Tarif RS']]
        : sec.key === 'ranap'
        ? [['Tanggal', 'Pasien Masuk (Admisi)', 'Pasien Pulang', 'Masuk dari IGD', 'Dari Poli/Lainnya', 'Total Tarif RS']]
        : [['Tanggal', 'Total Kunjungan', 'Pasien Pulang', 'Naik Ranap (MRS)', 'Rasio MRS (%)', 'Total Tarif RS']];

    const dailyBody = sec.dailyRows.map((dr) => {
      if (sec.key === 'rajal') {
        const walkIn = Math.max(0, dr.totalVisits - dr.metricA);
        return [
          formatDateId(dr.date),
          formatNumber(dr.totalVisits),
          formatNumber(dr.metricA),
          formatNumber(walkIn),
          formatNumber(dr.metricB),
          formatRupiah(dr.revenue),
        ];
      }
      if (sec.key === 'ranap') {
        const nonEr = Math.max(0, dr.totalVisits - dr.metricB);
        return [
          formatDateId(dr.date),
          formatNumber(dr.totalVisits),
          formatNumber(dr.metricA),
          formatNumber(dr.metricB),
          formatNumber(nonEr),
          formatRupiah(dr.revenue),
        ];
      }
      const ratio =
        dr.totalVisits > 0 ? ((dr.metricB / dr.totalVisits) * 100).toFixed(1) : '0.0';
      return [
        formatDateId(dr.date),
        formatNumber(dr.totalVisits),
        formatNumber(dr.metricA),
        formatNumber(dr.metricB),
        `${ratio}%`,
        formatRupiah(dr.revenue),
      ];
    });

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(dailyTitle, 14, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      head: dailyHeaders,
      body:
        dailyBody.length > 0
          ? dailyBody
          : [['Tidak ada data harian', '0', '0', '0', '0', 'Rp 0']],
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 7.3, cellPadding: 1.9 },
      headStyles: { fillColor: color, textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { fontStyle: 'bold' },
        1: { halign: 'right', fontStyle: 'bold' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

    // 2C. Rincian Pasien per Dokter (DPJP)
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`C. Rincian Pasien per Dokter (DPJP) — ${sec.title}`, 14, cursorY);
    cursorY += 2.5;

    const doctorRows = sec.doctors.map((d, dIdx) => {
      const split = splitInsurerCounts(d.insurers);
      return [
        String(dIdx + 1),
        d.doctorName,
        formatNumber(split.bpjs),
        formatNumber(split.umum),
        split.otherLabel,
        formatNumber(d.total),
        formatNumber(d.secondary ?? 0),
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      head: [
        [
          'No',
          'Nama Dokter (DPJP)',
          'BPJS',
          'Umum',
          'Asuransi Lain',
          'Total Px',
          sec.secondaryLabel,
        ],
      ],
      body:
        doctorRows.length > 0
          ? doctorRows
          : [['-', 'Tidak ada data dokter pada periode ini', '0', '0', '0', '0', '0']],
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 7.2, cellPadding: 1.9, overflow: 'linebreak' },
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 48, fontStyle: 'bold' },
        2: { cellWidth: 14, halign: 'right' },
        3: { cellWidth: 14, halign: 'right' },
        4: { cellWidth: 'auto' },
        5: { cellWidth: 15, halign: 'right', fontStyle: 'bold' },
        6: { cellWidth: 19, halign: 'right' },
      },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

    // 2D. Rincian Per Tanggal per Dokter untuk Section ini (Rajal / Ranap / IGD)
    const secSelectedDays = sec.dailyRows.filter((dr) =>
      selectedDateSet.has(dr.date) && dr.doctors.length > 0
    );

    if (secSelectedDays.length > 0) {
      if (cursorY > 235) {
        doc.addPage();
        cursorY = 18;
      }

      doc.setTextColor(...color);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.text(
        `D. Rincian Per Tanggal per Dokter — ${sec.title} (${secSelectedDays.length} Hari)`,
        14,
        cursorY
      );
      cursorY += 4.5;

      for (const dr of secSelectedDays) {
        if (cursorY > 240) {
          doc.addPage();
          cursorY = 18;
        }

        doc.setFillColor(241, 245, 249);
        doc.roundedRect(14, cursorY - 3.5, contentWidth, 6.5, 1, 1, 'F');
        doc.setTextColor(...BRAND_NAVY);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(
          `${formatDateId(dr.date)}  —  Total: ${formatNumber(
            dr.totalVisits
          )} pasien  |  ${sec.secondaryLabel}: ${formatNumber(
            sec.key === 'ranap' ? dr.metricA : dr.metricB
          )}  |  Tarif RS: ${formatRupiah(dr.revenue)}`,
          16,
          cursorY + 0.8
        );
        cursorY += 4;

        autoTable(doc, {
          startY: cursorY,
          head: [
            [
              'No',
              'Nama Dokter (DPJP)',
              'BPJS',
              'Umum',
              'Asuransi Lain',
              'Total Px',
              sec.secondaryLabel,
            ],
          ],
          body: dr.doctors.map((d, dIdx) => {
            const split = splitInsurerCounts(d.insurers);
            return [
              String(dIdx + 1),
              d.doctorName,
              formatNumber(split.bpjs),
              formatNumber(split.umum),
              split.otherLabel,
              formatNumber(d.total),
              formatNumber(d.secondary ?? 0),
            ];
          }),
          theme: 'grid',
          styles: { font: 'helvetica', fontSize: 7, cellPadding: 1.6, overflow: 'linebreak' },
          headStyles: { fillColor: color, textColor: 255, fontStyle: 'bold' },
          columnStyles: {
            0: { cellWidth: 8, halign: 'center' },
            1: { cellWidth: 48, fontStyle: 'bold' },
            2: { cellWidth: 14, halign: 'right' },
            3: { cellWidth: 14, halign: 'right' },
            4: { cellWidth: 'auto' },
            5: { cellWidth: 15, halign: 'right', fontStyle: 'bold' },
            6: { cellWidth: 19, halign: 'right' },
          },
        });

        cursorY =
          (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5.5;
      }
    }
  });

  // Bind clickable links on Page 1 summary table
  doc.setPage(1);
  for (const coord of summaryCellCoords) {
    const targetPage = sectionPageMap.get(coord.rowIndex);
    if (targetPage) {
      doc.link(coord.x, coord.y, coord.w, coord.h, { pageNumber: targetPage });
    }
  }

  // Page Footer
  const totalPages = doc.getNumberOfPages();
  const printedAt = new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 130, 145);
    doc.text(
      `RSU Avisena Cimahi • Dicetak ${printedAt} WIB`,
      14,
      doc.internal.pageSize.getHeight() - 8
    );
    doc.text(
      `Halaman ${p} dari ${totalPages}`,
      pageWidth - 14,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' }
    );
  }

  const filename = `Laporan-RSU-Avisena_${report.range.startDate}_sd_${report.range.endDate}.pdf`;
  return { doc, filename };
}

export async function generateManagementPdf(
  report: DashboardReport,
  options?: PdfExportOptions
): Promise<void> {
  const { doc, filename } = await createManagementPdfDocument(report, options);
  doc.save(filename);
}

export async function generateManagementPdfBase64(
  report: DashboardReport,
  options?: PdfExportOptions
): Promise<{ base64: string; filename: string }> {
  const { doc, filename } = await createManagementPdfDocument(report, options);
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.split(',')[1] ?? '';
  return { base64, filename };
}
