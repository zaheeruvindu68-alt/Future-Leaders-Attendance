import { ExportPayload } from '../types/attendance.ts';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function renderAttendanceRegisterCanvas(
  payload: ExportPayload,
  scale = 2
): HTMLCanvasElement {
  const isStreamMode = payload.mode === 'stream';
  const subjectCount = isStreamMode ? payload.subjects.length : 0;

  const logicalWidth = isStreamMode
    ? Math.max(1260, 580 + subjectCount * 110 + 180)
    : 1120;

  const headerHeight = 200;
  const statsHeight = 112;
  const tableHeaderHeight = 52;
  const rowHeight = 52;
  const footerHeight = 84;
  const padX = 56;
  const padY = 48;

  const totalRows = Math.max(payload.rows.length, 1);
  const logicalHeight =
    padY * 2 +
    headerHeight +
    statsHeight +
    tableHeaderHeight +
    totalRows * rowHeight +
    footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = logicalWidth * scale;
  canvas.height = logicalHeight * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Page background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // Outer Sheet Surface
  const sheetX = 28;
  const sheetY = 28;
  const sheetW = logicalWidth - 56;
  const sheetH = logicalHeight - 56;

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, sheetX, sheetY, sheetW, sheetH, 16);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header band
  const bandX = sheetX;
  const bandY = sheetY;
  const bandW = sheetW;
  const bandH = 164;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bandX + 16, bandY);
  ctx.lineTo(bandX + bandW - 16, bandY);
  ctx.quadraticCurveTo(bandX + bandW, bandY, bandX + bandW, bandY + 16);
  ctx.lineTo(bandX + bandW, bandY + bandH);
  ctx.lineTo(bandX, bandY + bandH);
  ctx.lineTo(bandX, bandY + 16);
  ctx.quadraticCurveTo(bandX, bandY, bandX + 16, bandY);
  ctx.closePath();
  const grad = ctx.createLinearGradient(bandX, bandY, bandX + bandW, bandY + bandH);
  grad.addColorStop(0, '#1E3A8A');
  grad.addColorStop(0.55, '#2563EB');
  grad.addColorStop(1, '#5B21B6');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Header Left Text
  ctx.fillStyle = '#BFDBFE';
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL ACADEMIC ATTENDANCE REGISTER', bandX + 40, bandY + 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.title, bandX + 40, bandY + 86);

  ctx.fillStyle = '#E0E7FF';
  ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `Stream: ${payload.streamName}   ·   Subject: ${payload.subjectName}`,
    bandX + 40,
    bandY + 124
  );

  // Header Right Date Box
  const dateBoxW = 280;
  const dateBoxH = 84;
  const dateBoxX = bandX + bandW - dateBoxW - 40;
  const dateBoxY = bandY + 40;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  drawRoundedRect(ctx, dateBoxX, dateBoxY, dateBoxW, dateBoxH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#DBEAFE';
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ATTENDANCE DATE', dateBoxX + 18, dateBoxY + 26);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(payload.date, dateBoxX + 18, dateBoxY + 50);

  ctx.fillStyle = '#E0E7FF';
  ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(formatReadableDate(payload.date), dateBoxX + 18, dateBoxY + 70);

  // Summary Metrics Strip
  const metricsY = bandY + bandH + 28;
  const metricsW = bandW - 80;
  const cardGap = 16;
  const cardW = (metricsW - cardGap * 3) / 4;
  const cardH = 84;

  const cards = [
    {
      label: 'TOTAL STUDENTS',
      value: String(payload.totalStudents),
      bg: '#F8FAFC',
      border: '#E2E8F0',
      valueColor: '#0F172A',
      labelColor: '#64748B',
    },
    {
      label: isStreamMode ? 'TOTAL PRESENT MARKS' : 'TOTAL PRESENT',
      value: String(payload.presentCount),
      bg: '#F0FDF4',
      border: '#BBF7D0',
      valueColor: '#15803D',
      labelColor: '#166534',
    },
    {
      label: isStreamMode ? 'TOTAL ABSENT MARKS' : 'TOTAL ABSENT',
      value: String(payload.absentCount),
      bg: '#FEF2F2',
      border: '#FECACA',
      valueColor: '#B91C1C',
      labelColor: '#991B1B',
    },
    {
      label: 'ATTENDANCE RATE',
      value: `${payload.percentage.toFixed(1)}%`,
      bg: '#EEF2FF',
      border: '#C7D2FE',
      valueColor: '#4338CA',
      labelColor: '#3730A3',
    },
  ];

  cards.forEach((c, idx) => {
    const cx = bandX + 40 + idx * (cardW + cardGap);
    ctx.fillStyle = c.bg;
    drawRoundedRect(ctx, cx, metricsY, cardW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = c.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = c.labelColor;
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(c.label, cx + 18, metricsY + 28);

    ctx.fillStyle = c.valueColor;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(c.value, cx + 18, metricsY + 64);
  });

  // Table Container
  const tableX = bandX + 40;
  const tableY = metricsY + cardH + 28;
  const tableW = metricsW;

  // Table Header
  ctx.fillStyle = '#F1F5F9';
  drawRoundedRect(ctx, tableX, tableY, tableW, tableHeaderHeight, 8);
  ctx.fill();

  ctx.fillStyle = '#475569';
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('#', tableX + 18, tableY + 31);
  ctx.fillText('ROLL NO.', tableX + 64, tableY + 31);
  ctx.fillText('STUDENT NAME', tableX + 174, tableY + 31);

  if (payload.mode === 'subject') {
    ctx.fillText('STATUS', tableX + tableW - 180, tableY + 31);
  } else {
    const startSubX = 520;
    const availW = tableW - startSubX - 180;
    const subColW = Math.max(90, availW / Math.max(payload.subjects.length, 1));
    payload.subjects.forEach((sub, i) => {
      ctx.fillText(sub.code, tableX + startSubX + i * subColW, tableY + 31);
    });
    ctx.fillText('SUMMARY', tableX + tableW - 165, tableY + 31);
  }

  // Table Rows
  payload.rows.forEach((row, idx) => {
    const ry = tableY + tableHeaderHeight + idx * rowHeight;

    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(tableX, ry, tableW, rowHeight);
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tableX, ry + rowHeight);
    ctx.lineTo(tableX + tableW, ry + rowHeight);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText(String(row.index).padStart(2, '0'), tableX + 18, ry + 31);

    ctx.fillStyle = '#475569';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(row.rollNumber, tableX + 64, ry + 31);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText(row.fullName, tableX + 174, ry + 31);

    if (payload.mode === 'subject') {
      const badgeX = tableX + tableW - 184;
      const badgeY = ry + 11;
      const badgeW = 140;
      const badgeH = 30;

      if (row.status === 'Present') {
        ctx.fillStyle = '#DCFCE7';
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
        ctx.fill();
        ctx.strokeStyle = '#86EFAC';
        ctx.stroke();
        ctx.fillStyle = '#15803D';
        ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('PRESENT', badgeX + 38, badgeY + 20);
      } else if (row.status === 'Absent') {
        ctx.fillStyle = '#FEE2E2';
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.stroke();
        ctx.fillStyle = '#B91C1C';
        ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('ABSENT', badgeX + 42, badgeY + 20);
      } else {
        ctx.fillStyle = '#F1F5F9';
        drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
        ctx.fill();
        ctx.fillStyle = '#64748B';
        ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('UNMARKED', badgeX + 32, badgeY + 20);
      }
    } else if (payload.mode === 'stream') {
      const streamRow = payload.rows[idx];
      const startSubX = 520;
      const availW = tableW - startSubX - 180;
      const subColW = Math.max(90, availW / Math.max(payload.subjects.length, 1));

      streamRow.subjectStatuses.forEach((sub, i) => {
        const sx = tableX + startSubX + i * subColW;
        if (sub.status === 'Present') {
          ctx.fillStyle = '#15803D';
          ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText('Present', sx, ry + 31);
        } else if (sub.status === 'Absent') {
          ctx.fillStyle = '#B91C1C';
          ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText('Absent', sx, ry + 31);
        } else {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
          ctx.fillText('—', sx + 12, ry + 31);
        }
      });

      const sumX = tableX + tableW - 165;
      ctx.fillStyle =
        row.status === 'Present'
          ? '#15803D'
          : row.status === 'Absent'
            ? '#B91C1C'
            : '#334155';
      ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(row.status, sumX, ry + 31);
    }
  });

  // Footer
  const footerY = tableY + tableHeaderHeight + totalRows * rowHeight + 28;
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    'SMART ATTENDANCE – SCHOOL MANAGEMENT SYSTEM',
    tableX,
    footerY + 14
  );

  const generatedLabel = `Generated on ${new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })}`;
  const textW = ctx.measureText(generatedLabel).width;
  ctx.fillText(generatedLabel, tableX + tableW - textW, footerY + 14);

  return canvas;
}

export function downloadRegisterPng(payload: ExportPayload) {
  const canvas = renderAttendanceRegisterCanvas(payload, 2);
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  const slugStream = payload.streamName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const slugSub =
    payload.mode === 'subject'
      ? payload.subjectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      : 'all-subjects';
  link.download = `attendance-${slugStream}-${slugSub}-${payload.date}.png`;
  link.href = dataUrl;
  link.click();
}
