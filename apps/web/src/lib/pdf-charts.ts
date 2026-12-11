import type { jsPDF } from 'jspdf';

export interface VectorSlice {
  label: string;
  value: number;
  color?: [number, number, number];
}

const DEFAULT_RGB_PALETTE: [number, number, number][] = [
  [0, 153, 144],  // Avisena Teal
  [11, 67, 140],  // Avisena Navy
  [242, 140, 27], // Avisena Amber
  [16, 185, 129], // Emerald
  [99, 102, 241], // Indigo
  [100, 116, 139], // Slate
];

function truncateText(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}...` : text;
}

function drawVectorWedge(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  rgb: [number, number, number]
) {
  const steps = Math.max(12, Math.ceil(Math.abs(endDeg - startDeg) / 4));
  const points: [number, number][] = [];
  let prevX = cx;
  let prevY = cy;

  for (let i = 0; i <= steps; i++) {
    const rad = ((startDeg + ((endDeg - startDeg) * i) / steps) * Math.PI) / 180;
    const x = cx + r * Math.cos(rad);
    const y = cy + r * Math.sin(rad);
    points.push([x - prevX, y - prevY]);
    prevX = x;
    prevY = y;
  }
  points.push([cx - prevX, cy - prevY]);

  doc.setFillColor(...rgb);
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.35);
  doc.lines(points, cx, cy, [1, 1], 'FD', true);
}

/**
 * Draws a 100% vector Donut/Pie Chart directly into jsPDF (infinite DPI, never blurry).
 */
export function drawVectorPieChart(
  doc: jsPDF,
  params: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    slices: VectorSlice[];
    valueFormatter?: (v: number) => string;
  }
) {
  const { x, y, w, h, title, slices, valueFormatter } = params;

  // Card container
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 67, 140);
  doc.text(truncateText(title, 42), x + 3.5, y + 5.5);

  const nonZero = slices.filter((s) => s.value > 0);
  const total = nonZero.reduce((acc, s) => acc + s.value, 0);

  if (total === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Tidak ada data', x + 4, y + h / 2);
    return;
  }

  const sorted = [...nonZero].sort((a, b) => b.value - a.value);
  const topSlices = sorted.slice(0, 5);
  const restVal = sorted.slice(5).reduce((acc, s) => acc + s.value, 0);
  if (restVal > 0) {
    topSlices.push({ label: 'Lainnya', value: restVal, color: [148, 163, 184] });
  }

  const cx = x + 19;
  const cy = y + 26.5;
  const outerR = 14;
  const innerR = 7.2;
  let currentDeg = -90;

  topSlices.forEach((slice, idx) => {
    const sweep = (slice.value / total) * 360;
    const rgb = slice.color ?? DEFAULT_RGB_PALETTE[idx % DEFAULT_RGB_PALETTE.length];
    if (sweep >= 359.9) {
      doc.setFillColor(...rgb);
      doc.circle(cx, cy, outerR, 'F');
    } else {
      drawVectorWedge(doc, cx, cy, outerR, currentDeg, currentDeg + sweep, rgb);
    }
    currentDeg += sweep;
  });

  // Inner white donut hole
  doc.setFillColor(255, 255, 255);
  doc.circle(cx, cy, innerR, 'F');

  // Center text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL', cx, cy - 1, { align: 'center' });
  const totalStr = valueFormatter
    ? valueFormatter(total)
    : new Intl.NumberFormat('id-ID').format(total);
  doc.setFontSize(6.8);
  doc.setTextColor(11, 67, 140);
  doc.text(truncateText(totalStr, 11), cx, cy + 2.5, { align: 'center' });

  // Vector Legend
  const lx = x + 37;
  let ly = y + 12.5;
  topSlices.forEach((slice, idx) => {
    const rgb = slice.color ?? DEFAULT_RGB_PALETTE[idx % DEFAULT_RGB_PALETTE.length];
    const pct = ((slice.value / total) * 100).toFixed(1);
    const valStr = valueFormatter
      ? valueFormatter(slice.value)
      : new Intl.NumberFormat('id-ID').format(slice.value);

    doc.setFillColor(...rgb);
    doc.roundedRect(lx, ly - 2.3, 2.5, 2.5, 0.4, 0.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 41, 59);
    doc.text(truncateText(slice.label, 24), lx + 4, ly - 0.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${valStr} (${pct}%)`, lx + 4, ly + 2.8);

    ly += 6.8;
  });
}

/**
 * Draws a 100% vector Stacked Bar Chart for daily visits (Rajal, Ranap, IGD).
 */
export function drawVectorDailyBarChart(
  doc: jsPDF,
  params: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    days: { date: string; rajal: number; ranap: number; igd: number }[];
  }
) {
  const { x, y, w, h, title, days } = params;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 67, 140);
  doc.text(truncateText(title, 36), x + 3.5, y + 5.5);

  // Legend top-right
  const legendItems: { label: string; rgb: [number, number, number] }[] = [
    { label: 'RJ', rgb: [0, 153, 144] },
    { label: 'RI', rgb: [11, 67, 140] },
    { label: 'IGD', rgb: [242, 140, 27] },
  ];
  let lx = x + w - 33;
  legendItems.forEach((l) => {
    doc.setFillColor(...l.rgb);
    doc.roundedRect(lx, y + 3.3, 2.2, 2.2, 0.3, 0.3, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(71, 85, 105);
    doc.text(l.label, lx + 3, y + 5.2);
    lx += 10.5;
  });

  if (days.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Tidak ada data harian', x + 4, y + h / 2);
    return;
  }

  const padL = 10;
  const padR = 4;
  const padT = 10;
  const padB = 7.5;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxVal = Math.max(1, ...days.map((d) => d.rajal + d.ranap + d.igd));

  // Gridlines + Y-axis labels
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + plotH - (plotH * i) / 3;
    doc.line(plotX, gy, plotX + plotW, gy);
    doc.text(String(Math.round((maxVal * i) / 3)), plotX - 1.5, gy + 1, {
      align: 'right',
    });
  }

  const slotW = plotW / days.length;
  const barW = Math.min(5.5, Math.max(1.2, slotW * 0.65));
  const stepLabel = Math.max(1, Math.ceil(days.length / 8));

  days.forEach((d, idx) => {
    const bx = plotX + idx * slotW + (slotW - barW) / 2;
    let curY = plotY + plotH;

    const segs: { val: number; rgb: [number, number, number] }[] = [
      { val: d.rajal, rgb: [0, 153, 144] },
      { val: d.ranap, rgb: [11, 67, 140] },
      { val: d.igd, rgb: [242, 140, 27] },
    ];

    segs.forEach((seg) => {
      if (seg.val <= 0) return;
      const sh = (seg.val / maxVal) * plotH;
      curY -= sh;
      doc.setFillColor(...seg.rgb);
      doc.rect(bx, curY, barW, sh, 'F');
    });

    if (idx % stepLabel === 0 || idx === days.length - 1) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(71, 85, 105);
      doc.text(d.date.slice(5), bx + barW / 2, y + h - 2.5, { align: 'center' });
    }
  });
}

/**
 * Draws a 100% vector Horizontal Bar Chart (e.g. Top 6 Doctors).
 */
export function drawVectorHorizontalBarChart(
  doc: jsPDF,
  params: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    items: { label: string; value: number }[];
    rgb: [number, number, number];
  }
) {
  const { x, y, w, h, title, items, rgb } = params;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 67, 140);
  doc.text(truncateText(title, 42), x + 3.5, y + 5.5);

  const topItems = items.slice(0, 6);
  if (topItems.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Tidak ada data dokter', x + 4, y + h / 2);
    return;
  }

  const maxVal = Math.max(1, ...topItems.map((i) => i.value));
  const labelW = 34;
  const valW = 10;
  const barAreaW = w - labelW - valW - 8;
  const startY = y + 10.5;
  const rowH = 5.6;

  topItems.forEach((item, idx) => {
    const ry = startY + idx * rowH;
    const bw = Math.max(0.8, (item.value / maxVal) * barAreaW);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(51, 65, 85);
    doc.text(truncateText(item.label, 23), x + 3.5, ry + 2.6);

    const bx = x + 3.5 + labelW;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(bx, ry + 0.4, barAreaW, 2.8, 0.5, 0.5, 'F');

    doc.setFillColor(...rgb);
    doc.roundedRect(bx, ry + 0.4, bw, 2.8, 0.5, 0.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      new Intl.NumberFormat('id-ID').format(item.value),
      bx + barAreaW + 2,
      ry + 2.6
    );
  });
}
