import nodemailer from 'nodemailer';
import type { SendReportEmailInput } from '@avisena/shared';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatNumber(val: number): string {
  return new Intl.NumberFormat('id-ID').format(val);
}

function formatDateId(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function createMailTransporter() {
  const host = process.env.SMTP_HOST ?? 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT ?? 465);
  const secure = (process.env.SMTP_SECURE ?? 'true') === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    throw new Error('Konfigurasi SMTP_USER / SMTP_PASS belum diisi di .env');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

export async function sendReportEmail(input: SendReportEmailInput) {
  const transporter = createMailTransporter();
  const sender = process.env.SMTP_USER!;
  const periodLabel = `${formatDateId(input.startDate)} – ${formatDateId(
    input.endDate
  )}`;
  const penjaminLabel = input.insurerFilterName ?? 'Semua Penjamin';

  const subject = `[RSU Avisena Cimahi] Laporan Manajemen & Kinerja Layanan (${periodLabel})`;

  const rowsHtml = input.sectionsSummary
    .map(
      (s) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0B438C;">${s.title}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatNumber(
          s.totalVisits
        )}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatRupiah(
          s.arpp
        )}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#009990;">${formatRupiah(
          s.totalRevenue
        )}</td>
      </tr>
    `
    )
    .join('');

  const html = `
  <div style="font-family:Inter,Arial,sans-serif;background-color:#f6f8fb;padding:24px;color:#0f172a;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="background:linear-gradient(135deg,#0B438C,#009990);padding:24px 28px;color:#ffffff;">
        <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">RSU Avisena Cimahi</p>
        <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;">Laporan Manajemen &amp; Kinerja Layanan</h1>
        <p style="margin:6px 0 0;font-size:13px;opacity:0.92;">Periode: ${periodLabel} &bull; Penjamin: ${penjaminLabel}</p>
      </div>

      <div style="padding:24px 28px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin-top:0;">Assalamu&#39;alaikum warahmatullahi wabarakatuh,<br/>Salam sejahtera untuk Bapak/Ibu Pimpinan &amp; Tim Manajemen,</p>

        <p>
          Terlampir kami sampaikan <strong>Laporan Manajemen &amp; Kinerja Layanan RSU Avisena Cimahi</strong>
          untuk periode <strong>${periodLabel}</strong> (Filter Penjamin: <strong>${penjaminLabel}</strong>).
        </p>

        <p style="margin-bottom:12px;">Laporan PDF terlampir mencakup:</p>
        <ul style="margin:0 0 18px;padding-left:20px;color:#475569;font-size:13px;">
          <li>Ringkasan Eksekutif kunjungan, ARPP, dan pendapatan (<strong>Total Tarif RS</strong>) serta grafik tren harian.</li>
          <li>Rincian per layanan (<strong>Rawat Jalan</strong>, <strong>Rawat Inap</strong>, dan <strong>IGD</strong>) lengkap dengan pembagi Penjamin (BPJS, Umum, &amp; Asuransi Lain).</li>
          <li>Indikator mutu Rawat Inap (<strong>BOR, ALOS, TOI, BTO</strong>) &amp; efisiensi waktu layanan.</li>
          <li>Rincian kunjungan per Dokter (DPJP) secara akumulatif maupun harian per tanggal.</li>
        </ul>

        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;border:1px solid #e2e8f0;">
          <thead>
            <tr style="background:#0B438C;color:#ffffff;">
              <th style="padding:10px 12px;text-align:left;">Layanan</th>
              <th style="padding:10px 12px;text-align:right;">Kunjungan</th>
              <th style="padding:10px 12px;text-align:right;">ARPP / Px</th>
              <th style="padding:10px 12px;text-align:right;">Total Tarif RS</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr style="background:#eef7f6;font-weight:700;color:#0B438C;">
              <td style="padding:10px 12px;">GRAND TOTAL</td>
              <td style="padding:10px 12px;text-align:right;">${formatNumber(
                input.grandTotalVisits
              )}</td>
              <td style="padding:10px 12px;text-align:right;">-</td>
              <td style="padding:10px 12px;text-align:right;">${formatRupiah(
                input.grandTotalRevenue
              )}</td>
            </tr>
          </tbody>
        </table>

        <p style="margin-bottom:0;font-size:13px;color:#64748b;">
          Demikian laporan ini kami sampaikan. Terima kasih.<br/>
          <em>Wassalamu&#39;alaikum warahmatullahi wabarakatuh.</em>
        </p>
      </div>

      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 28px;font-size:11px;color:#94a3b8;text-align:center;">
        Dikirim otomatis dari Sistem Dashboard Manajemen RSU Avisena Cimahi
      </div>
    </div>
  </div>
  `;

  const text = [
    "Assalamu'alaikum warahmatullahi wabarakatuh / Salam sejahtera,",
    '',
    `Terlampir Laporan Manajemen & Kinerja Layanan RSU Avisena Cimahi periode ${periodLabel} (Penjamin: ${penjaminLabel}).`,
    `Grand Total: ${formatNumber(input.grandTotalVisits)} kunjungan | Total Tarif RS: ${formatRupiah(
      input.grandTotalRevenue
    )}`,
    '',
    ...input.sectionsSummary.map(
      (s) =>
        `- ${s.title}: ${formatNumber(s.totalVisits)} kunjungan | ARPP: ${formatRupiah(
          s.arpp
        )} | Tarif RS: ${formatRupiah(s.totalRevenue)}`
    ),
    '',
    'Terima kasih.',
  ].join('\n');

  const pdfBuffer = Buffer.from(input.pdfBase64, 'base64');

  const info = await transporter.sendMail({
    from: `"RSU Avisena Dashboard" <${sender}>`,
    to: input.to,
    subject,
    text,
    html,
    attachments: [
      {
        filename: input.filename,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
  };
}
