import cron from 'node-cron';
import { getDashboardReport } from './report.service.js';
import { generateServerPdfBase64 } from './pdf.service.js';
import { sendReportEmail } from './mailer.service.js';

const DEFAULT_RECIPIENTS = [
  'antiono.ishak@avisenahospitals.com',
  'lia.elsis@avisenahospitals.com',
  'ayu.junita@avisenahospitals.com',
  'mochajitriwibowo@gmail.com',
  'shinta.viaa@gmail.com',
].join(',');

function getMonthToDateWibRange(): { startDate: string; endDate: string } {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  return {
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  };
}

export async function runDailyCutoffReportJob() {
  const recipients = (process.env.REPORT_CRON_RECIPIENTS ?? DEFAULT_RECIPIENTS)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');

  if (!recipients) {
    console.warn('[Scheduler] REPORT_CRON_RECIPIENTS kosong, skip pengiriman.');
    return null;
  }

  const { startDate, endDate } = getMonthToDateWibRange();
  console.log(
    `[Scheduler] Memulai generate laporan cut-off harian (${startDate} s.d. ${endDate}) untuk: ${recipients}`
  );

  const report = await getDashboardReport({ startDate, endDate });
  const { base64, filename } = generateServerPdfBase64(report);

  const result = await sendReportEmail({
    to: recipients,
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

  console.log(
    `[Scheduler] Laporan cut-off harian berhasil dikirim! messageId=${result.messageId}`
  );
  return result;
}

export function startReportScheduler() {
  const enabled = (process.env.REPORT_CRON_ENABLED ?? 'true') === 'true';
  if (!enabled) {
    console.log('[Scheduler] Dinonaktifkan (REPORT_CRON_ENABLED=false).');
    return;
  }

  const expression = process.env.REPORT_CRON_EXPRESSION ?? '59 23 * * *';
  const timezone = process.env.REPORT_CRON_TZ ?? 'Asia/Jakarta';

  if (!cron.validate(expression)) {
    console.error(`[Scheduler] Ekspresi cron tidak valid: ${expression}`);
    return;
  }

  cron.schedule(
    expression,
    () => {
      runDailyCutoffReportJob().catch((err) => {
        console.error('[Scheduler] Gagal menjalankan job laporan harian:', err);
      });
    },
    { timezone }
  );

  console.log(
    `[Scheduler] Aktif — Laporan cut-off dijadwalkan setiap "${expression}" (${timezone})`
  );
}
