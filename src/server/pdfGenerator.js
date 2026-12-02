// Minimal, zero-dependency PDF 1.4 binary generator for LearnHub handouts and
// academic completion certificates (stored in LocalStack S3 or local fallback).

function toWinAnsiSafe(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '-')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars = 76) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildSinglePagePdf({ landscape = false, streamCommands }) {
  const width = landscape ? 842 : 595;
  const height = landscape ? 595 : 842;
  const stream = streamCommands.join('\n');
  const streamBytes = Buffer.from(stream, 'latin1');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
  ];

  const header = Buffer.from('%PDF-1.4\n', 'latin1');
  const chunks = [header];
  const offsets = [0];
  let cursor = header.length;

  for (const obj of objects) {
    offsets.push(cursor);
    const buf = Buffer.from(obj, 'latin1');
    chunks.push(buf);
    cursor += buf.length;
  }

  // Object 6: Content stream
  offsets.push(cursor);
  const obj6Head = Buffer.from(`6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`, 'latin1');
  const obj6Tail = Buffer.from('\nendstream\nendobj\n', 'latin1');
  chunks.push(obj6Head, streamBytes, obj6Tail);
  cursor += obj6Head.length + streamBytes.length + obj6Tail.length;

  const xrefOffset = cursor;
  const xrefLines = [`xref\n0 ${offsets.length}`, '0000000000 65535 f '];
  for (let i = 1; i < offsets.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n `);
  }
  const trailer = `${xrefLines.join('\n')}\ntrailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(trailer, 'latin1'));

  return Buffer.concat(chunks);
}

export function generateLessonHandoutPdf({ courseTitle, author, moduleTitle, summary, highlights = [] }) {
  const cmds = [
    // Header bar (Emerald-Teal #0F766E -> 0.059 0.463 0.431)
    '0.059 0.463 0.431 rg',
    '0 760 595 82 re f',
    '1 1 1 rg',
    'BT /F2 11 Tf 48 812 Td (LEARNHUB - APOSTILA DIGITAL DE ESTUDOS) Tj ET',
    `BT /F2 18 Tf 48 784 Td (${toWinAnsiSafe(moduleTitle).slice(0, 56)}) Tj ET`,
    '0.059 0.090 0.165 rg',
    `BT /F2 13 Tf 48 724 Td (Curso: ${toWinAnsiSafe(courseTitle).slice(0, 62)}) Tj ET`,
    `BT /F1 11 Tf 48 704 Td (Docente responsavel: ${toWinAnsiSafe(author)}) Tj ET`,
    '0.886 0.910 0.941 RG 1 w 48 690 m 547 690 l S',
    'BT /F2 13 Tf 48 664 Td (Resumo da aula) Tj ET',
  ];

  let y = 642;
  for (const line of wrapText(summary, 78)) {
    cmds.push(`BT /F1 11 Tf 48 ${y} Td (${toWinAnsiSafe(line)}) Tj ET`);
    y -= 18;
  }

  y -= 14;
  cmds.push(`BT /F2 13 Tf 48 ${y} Td (Topicos essenciais e checklist de revisao) Tj ET`);
  y -= 22;

  for (const item of highlights) {
    for (const [idx, line] of wrapText(item, 72).entries()) {
      const prefix = idx === 0 ? '- ' : '  ';
      cmds.push(`BT /F1 11 Tf 54 ${y} Td (${toWinAnsiSafe(prefix + line)}) Tj ET`);
      y -= 17;
    }
    y -= 4;
  }

  cmds.push('0.278 0.333 0.412 rg');
  cmds.push('BT /F1 9 Tf 48 42 Td (Material gerado pelo LearnHub S3 Media Service - Uso academico) Tj ET');

  return buildSinglePagePdf({ landscape: false, streamCommands: cmds });
}

export function generateCertificatePdf({
  studentName,
  courseTitle,
  instructorName,
  duration,
  issuedAt,
  code,
}) {
  const dateLabel = new Date(issuedAt || Date.now()).toLocaleDateString('pt-BR');
  const cmds = [
    // Outer background & double border
    '0.973 0.980 0.988 rg 0 0 842 595 re f',
    '0.059 0.463 0.431 RG 4 w 28 28 786 539 re S',
    '0.059 0.090 0.165 RG 1.2 w 38 38 766 519 re S',
    // Top badge bar
    '0.059 0.090 0.165 rg 260 500 322 36 re f',
    '1 1 1 rg',
    'BT /F2 12 Tf 302 513 Td (LEARNHUB - CERTIFICADO DE CONCLUSAO) Tj ET',
    // Body
    '0.278 0.333 0.412 rg',
    'BT /F1 13 Tf 315 452 Td (Certificamos para os devidos fins que) Tj ET',
    '0.059 0.463 0.431 rg',
    `BT /F2 26 Tf 120 408 Td (${toWinAnsiSafe(studentName).slice(0, 48)}) Tj ET`,
    '0.059 0.090 0.165 rg',
    'BT /F1 13 Tf 120 370 Td (concluiu com aproveitamento 100% dos modulos da formacao pratica:) Tj ET',
    `BT /F2 20 Tf 120 334 Td (${toWinAnsiSafe(courseTitle).slice(0, 56)}) Tj ET`,
    '0.278 0.333 0.412 rg',
    `BT /F1 12 Tf 120 294 Td (Carga horaria estimada: ${toWinAnsiSafe(duration)}   |   Docente: ${toWinAnsiSafe(instructorName)}) Tj ET`,
    `BT /F1 12 Tf 120 272 Td (Data de emissao: ${toWinAnsiSafe(dateLabel)}) Tj ET`,
    // Signature line & Verification code
    '0.059 0.463 0.431 RG 1.2 w 120 150 m 360 150 l S',
    '0.059 0.090 0.165 rg',
    `BT /F2 11 Tf 120 132 Td (${toWinAnsiSafe(instructorName)}) Tj ET`,
    '0.278 0.333 0.412 rg',
    'BT /F1 10 Tf 120 116 Td (Coord. Pedagogica / Instrutor LearnHub) Tj ET',
    '0.059 0.463 0.431 rg',
    `BT /F2 11 Tf 490 132 Td (Codigo de autenticidade: ${toWinAnsiSafe(code)}) Tj ET`,
    '0.278 0.333 0.412 rg',
    'BT /F1 9 Tf 490 116 Td (Verificavel na API do LearnHub / S3 Object Storage) Tj ET',
  ];

  return buildSinglePagePdf({ landscape: true, streamCommands: cmds });
}
