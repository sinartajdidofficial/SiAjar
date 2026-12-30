import type { CellHookData, UserOptions } from "jspdf-autotable";
import type { AppData } from "./types";
import { formatDateLong, todayISO } from "./utils";

export type Cell = string | number;

export interface ReportColumn {
  header: string;
  /** relative width — also used as Excel column width (characters) */
  width: number;
  align?: "left" | "center" | "right";
  /** teks panjang: rata kanan-kiri (justify) di PDF maupun Excel */
  justify?: boolean;
}

/** Kop sekolah pada laporan resmi */
export interface KopInfo {
  school: string;
  address?: string;
  npsn?: string;
  logo?: string;
}

export interface Signer {
  name: string;
  nip?: string;
  role?: string;
}

export interface ReportData {
  /** file name without extension */
  filename: string;
  sheetName: string;
  title: string;
  subtitle?: string;
  meta: Array<{ label: string; value: string }>;
  columns: ReportColumn[];
  body: Cell[][];
  summary?: string;
  /** Paragraf tambahan (mis. program tindak lanjut) yang dicetak di bawah tabel */
  notes?: string[];
  landscape?: boolean;
  kop?: KopInfo;
  signature?: Signer;
  /** Tanda tangan kedua, mis. kepala sekolah */
  coSignature?: Signer;
}

export type ExportFormat = "xlsx" | "pdf";

interface JsPdfLike {
  getTextWidth(text: string): number;
}

const INK = [23, 21, 15] as const;
const PAPER = [250, 247, 240] as const;
const AMBER = [229, 164, 35] as const;
const LINE = [228, 221, 206] as const;
const MUTED = [110, 102, 90] as const;
const FAINT = [165, 157, 141] as const;

const HEX_INK = "FF17150F";
const HEX_LINE = "FFE4DDCE";
const HEX_MUTED = "FF6E665A";
const HEX_WHITE = "FFFFFFFF";
const HEX_ZEBRA = "FFF7F3EA";

function safeName(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 70) || "laporan"
  );
}

export function reportBaseName(prefix: string, extra?: string): string {
  return safeName(`${prefix} ${extra ?? ""} ${todayISO()}`);
}

/** Identity block printed on every report */
export function reportMeta(data: AppData): Array<{ label: string; value: string }> {
  const s = data.settings;
  return [
    { label: "Guru", value: s.teacherName || "-" },
    { label: "NIP", value: s.nip || "-" },
    { label: "Sekolah", value: s.school || "-" },
    { label: "Tahun ajaran", value: `${s.academicYear} · Semester ${s.semester}` },
  ];
}

export function reportSignature(data: AppData): Signer | undefined {
  const name = data.settings.teacherName?.trim();
  if (!name) return undefined;
  return {
    name,
    nip: data.settings.nip?.trim() || undefined,
    role: "Guru Mata Pelajaran",
  };
}

export function reportCoSignature(data: AppData): Signer | undefined {
  const name = data.settings.headmaster?.trim();
  if (!name) return undefined;
  return {
    name,
    nip: data.settings.headmasterNip?.trim() || undefined,
    role: "Kepala Sekolah",
  };
}

/** Kop sekolah dari identitas yang diisi di Pengaturan */
export function reportKop(data: AppData): KopInfo | undefined {
  const s = data.settings;
  if (!s.school?.trim() && !s.npsn?.trim() && !s.address?.trim() && !s.logo) return undefined;
  return {
    school: s.school?.trim() || "",
    address: s.address?.trim() || undefined,
    npsn: s.npsn?.trim() || undefined,
    logo: s.logo || undefined,
  };
}

/** Lengkapi laporan dengan kop sekolah dan blok tanda tangan */
export function withLetterhead(r: ReportData, data: AppData): ReportData {
  return {
    ...r,
    kop: r.kop ?? reportKop(data),
    signature: r.signature ?? reportSignature(data),
    coSignature: r.coSignature ?? reportCoSignature(data),
  };
}

/* ------------------------------------------------------------------ *
 *  PDF
 * ------------------------------------------------------------------ */

/** Truncate a text so it always stays on one line */
function fitOneLine(doc: JsPdfLike, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

export async function createPdfReport(r: ReportData) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable/es"),
  ]);

  const rawAutoTable = autoTableModule.default as unknown;
  const autoTable =
    typeof rawAutoTable === "function"
      ? rawAutoTable
      : (rawAutoTable as { default: unknown }).default;
  if (typeof autoTable !== "function") {
    throw new Error("jspdf-autotable tidak dapat dimuat");
  }
  const applyAutoTable = autoTable as typeof autoTableModule.default;

  const doc = new jsPDF({
    unit: "pt",
    format: "a4",
    orientation: r.landscape ? "landscape" : "portrait",
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 40;
  const contentW = pageW - M * 2;

  let y = 104;

  if (r.kop) {
    /* ---- Kop sekolah resmi ---- */
    const k = r.kop;
    const headTop = 32;
    const centerX = pageW / 2;

    if (k.logo) {
      try {
        const props = doc.getImageProperties(k.logo);
        const logoH = 52;
        const logoW = Math.min(76, (props.width / props.height) * logoH);
        doc.addImage(k.logo as string, props.fileType, M, headTop, logoW, logoH);
      } catch {
        /* logo tidak dapat dibaca — lewati */
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(
      fitOneLine(doc, (k.school || "SEKOLAH").toUpperCase(), contentW - 100),
      centerX,
      headTop + 18,
      { align: "center" },
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    let infoY = headTop + 33;
    if (k.address) {
      doc.text(fitOneLine(doc, k.address, contentW - 100), centerX, infoY, {
        align: "center",
      });
      infoY += 12;
    }
    if (k.npsn) {
      doc.text(`NPSN ${k.npsn}`, centerX, infoY, { align: "center" });
      infoY += 12;
    }

    const lineY = Math.max(infoY + 6, headTop + 62);
    doc.setDrawColor(INK[0], INK[1], INK[2]);
    doc.setLineWidth(1.6);
    doc.line(M, lineY, pageW - M, lineY);
    doc.setLineWidth(0.5);
    doc.line(M, lineY + 3.5, pageW - M, lineY + 3.5);

    /* Judul laporan di bawah kop */
    let ty = lineY + 26;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(fitOneLine(doc, r.title, contentW), centerX, ty, { align: "center" });

    if (r.subtitle) {
      ty += 15;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(fitOneLine(doc, r.subtitle, contentW), centerX, ty, { align: "center" });
    }

    y = ty + 20;
  } else {
    /* ---- Letterhead bergaya SiAjar ---- */
    doc.setFillColor(INK[0], INK[1], INK[2]);
    doc.rect(0, 0, pageW, 82, "F");
    doc.setFillColor(AMBER[0], AMBER[1], AMBER[2]);
    doc.rect(0, 82, pageW, 4, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(AMBER[0], AMBER[1], AMBER[2]);
    doc.text("GURUKU  ·  ADMINISTRASI GURU", M, 26);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(PAPER[0], PAPER[1], PAPER[2]);
    doc.text(fitOneLine(doc, r.title, contentW - 150), M, 50);

    if (r.subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(214, 208, 195);
      doc.text(fitOneLine(doc, r.subtitle, contentW - 150), M, 66);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(190, 183, 168);
    doc.text("Dicetak", pageW - M, 36, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(PAPER[0], PAPER[1], PAPER[2]);
    doc.text(formatDateLong(todayISO()), pageW - M, 51, { align: "right" });
  }

  /* ---- Identity card ---- */
  const meta = r.meta ?? [];
  if (meta.length > 0) {
    const perRow = meta.length > 4 ? 3 : 2;
    const gridRows = Math.ceil(meta.length / perRow);
    const cellW = contentW / perRow;
    const rowH = 32;
    const boxH = gridRows * rowH + 14;

    doc.setFillColor(PAPER[0], PAPER[1], PAPER[2]);
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    doc.setLineWidth(0.75);
    doc.roundedRect(M, y, contentW, boxH, 6, 6, "FD");

    meta.forEach((item, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = M + 14 + col * cellW;
      const top = y + 12 + row * rowH;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.6);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(item.label.toUpperCase(), x, top + 7);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(fitOneLine(doc, item.value, cellW - 22), x, top + 20);
    });

    y += boxH + 16;
  }

  /* ---- Summary line ---- */
  if (r.summary) {
    doc.setFillColor(AMBER[0], AMBER[1], AMBER[2]);
    doc.rect(M, y - 7, 3, 11, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(fitOneLine(doc, r.summary, contentW - 12), M + 10, y + 2);
    y += 16;
  }

  /* ---- Table ---- */
  const totalWeight = r.columns.reduce((sum, c) => sum + c.width, 0);
  const columnStyles: NonNullable<UserOptions["columnStyles"]> = {};
  r.columns.forEach((col, i) => {
    columnStyles[i] = {
      cellWidth: (col.width / totalWeight) * contentW,
      halign: col.justify ? "left" : (col.align ?? "left"),
      ...(col.justify ? { valign: "top" as const } : {}),
    };
  });

  // Kolom teks panjang: bungkus lebih dulu agar tiap baris bisa diratakan kiri-kanan
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const cellTexts = r.body.map((row) =>
    row.map((cell, c) => {
      const text =
        typeof cell === "number" && !Number.isInteger(cell)
          ? cell.toLocaleString("id-ID", { maximumFractionDigits: 2 })
          : String(cell ?? "");
      const col = r.columns[c];
      if (!col?.justify || !text.trim()) return text;
      const usable = Math.max(20, (col.width / totalWeight) * contentW - 12);
      return (doc.splitTextToSize(text, usable) as string[]).join("\n");
    }),
  );

  applyAutoTable(doc, {
    head: [r.columns.map((c) => c.header)],
    body: cellTexts,
    startY: y + 4,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: { top: 6, bottom: 6, left: 6, right: 6 },
      textColor: [INK[0], INK[1], INK[2]],
      lineColor: [LINE[0], LINE[1], LINE[2]],
      lineWidth: 0.5,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [INK[0], INK[1], INK[2]],
      textColor: [PAPER[0], PAPER[1], PAPER[2]],
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
      valign: "middle",
      lineWidth: 0,
      cellPadding: { top: 7, bottom: 7, left: 4, right: 4 },
    },
    alternateRowStyles: { fillColor: [PAPER[0], PAPER[1], PAPER[2]] },
    margin: { left: M, right: M, bottom: 58, top: 46 },
    didDrawCell: (data: CellHookData) => {
      if (data.section !== "body") return;
      const colIndex = data.column.index;
      if (!r.columns[colIndex]?.justify) return;
      const text = cellTexts[data.row.index]?.[colIndex] ?? "";
      const lines = String(text).split("\n");
      if (!lines.length) return;
      const { x, y, width, height } = data.cell;
      // timpa teks bawaan tabel, lalu tulis ulang rata kanan-kiri
      const bg = data.row.index % 2 === 1 ? PAPER : ([255, 255, 255] as const);
      doc.setFillColor(bg[0], bg[1], bg[2]);
      doc.rect(x + 0.4, y + 0.4, width - 0.8, height - 0.8, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      const maxW = width - 12;
      const lineH = 9 * 1.15;
      lines.forEach((line, i) => {
        const ly = y + 15 + i * lineH;
        const words = line.split(/\s+/).filter(Boolean);
        const isLast = i === lines.length - 1;
        const wordW = words.reduce((sum, w) => sum + doc.getTextWidth(w), 0);
        const gap = words.length > 1 ? (maxW - wordW) / (words.length - 1) : 0;
        if (isLast || words.length < 2 || gap <= 0 || gap > maxW) {
          doc.text(line, x + 6, ly);
          return;
        }
        let cx = x + 6;
        words.forEach((w) => {
          doc.text(w, cx, ly);
          cx += doc.getTextWidth(w) + gap;
        });
      });
    },
    columnStyles,
    tableLineColor: [LINE[0], LINE[1], LINE[2]],
    tableLineWidth: 0.5,
  });

  let lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y;

  /* ---- Catatan tambahan ---- */
  const notes = (r.notes ?? []).filter((n) => n.trim().length > 0);
  if (notes.length > 0) {
    let ny = lastY + 24;
    notes.forEach((note, idx) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(idx === 0 ? "Catatan / tindak lanjut" : "", M, ny);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      const lines = doc.splitTextToSize(note.trim(), contentW - 10) as string[];
      ny += idx === 0 ? 14 : 6;
      lines.forEach((line) => {
        if (ny > pageH - 110) {
          doc.addPage();
          ny = 70;
        }
        doc.text(line, M, ny);
        ny += 12;
      });
      ny += 6;
    });
    lastY = ny - 12;
  }

  /* ---- Signature ---- */
  const co = r.coSignature?.name ? r.coSignature : undefined;
  const signer = r.signature?.name ? r.signature : undefined;
  if (co || signer) {
    const blockH = 96;
    let sy = lastY + 26;
    if (sy + blockH > pageH - 58) {
      doc.addPage();
      sy = 70;
    }

    const drawBlock = (
      x: number,
      align: "left" | "right",
      lines: string[],
      who: Signer,
    ) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      lines.forEach((line, i) => {
        doc.text(line, x, sy + i * 13, { align });
      });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(who.name, x, sy + 66, { align });

      if (who.nip) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
        doc.text(`NIP. ${who.nip}`, x, sy + 80, { align });
      }
    };

    if (co) {
      drawBlock(M, "left", ["Mengetahui,", co.role ?? "Kepala Sekolah"], co);
    }
    if (signer) {
      drawBlock(pageW - M, "right", [formatDateLong(todayISO()), signer.role ?? "Guru Mata Pelajaran"], signer);
    }
  }

  /* ---- Footer ---- */
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    doc.setLineWidth(0.5);
    doc.line(M, pageH - 44, pageW - M, pageH - 44);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(FAINT[0], FAINT[1], FAINT[2]);
    doc.text("SiAjar — Sistem Administrasi Pengajar", M, pageH - 28);
    doc.text(`Halaman ${p} dari ${pageCount}`, pageW - M, pageH - 28, {
      align: "right",
    });
  }

  return doc;
}

async function buildPdf(r: ReportData) {
  const doc = await createPdfReport(r);
  doc.save(`${r.filename}.pdf`);
}

/* ------------------------------------------------------------------ *
 *  Excel
 * ------------------------------------------------------------------ */

interface XlsxStyle {
  font?: { name?: string; sz?: number; bold?: boolean; italic?: boolean; color?: { rgb: string } };
  fill?: { patternType?: "solid"; fgColor?: { rgb: string } };
  alignment?: {
    horizontal?: "left" | "center" | "right";
    vertical?: "center" | "top" | "bottom";
    wrapText?: boolean;
  };
  border?: Record<string, { style: string; color: { rgb: string } }>;
}

function thinBorder(color = HEX_LINE) {
  const side = { style: "thin", color: { rgb: color } };
  return { top: side, bottom: side, left: side, right: side };
}

function estimateRowHeight(cells: Cell[], columns: ReportColumn[]): number {
  let lines = 1;
  columns.forEach((col, i) => {
    const text = String(cells[i] ?? "");
    const usable = Math.max(4, col.width - 1.5);
    let n = 0;
    text.split("\n").forEach((part) => {
      n += Math.max(1, Math.ceil(part.length / usable));
    });
    lines = Math.max(lines, n);
  });
  return Math.min(140, Math.max(20, lines * 13.5 + 6));
}

export async function createXlsxReport(r: ReportData) {
  // xlsx-js-style is published as CommonJS/UMD — unwrap the default export
  type XlsxLib = typeof import("xlsx-js-style");
  const mod = (await import("xlsx-js-style")) as unknown as { default?: XlsxLib } & XlsxLib;
  const XLSX = (mod.default ?? mod) as XlsxLib;
  const nCols = r.columns.length;
  const lastCol = nCols - 1;

  const aoa: Cell[][] = [];
  const merges: Array<{ s: { r: number; c: number }; e: { r: number; c: number } }> = [];
  const mergeRow = (row: number) => {
    if (lastCol > 0) {
      merges.push({ s: { r: row, c: 0 }, e: { r: row, c: lastCol } });
    }
  };

  /* Kop sekolah (jika diisi) */
  const kopRows: number[] = [];
  if (r.kop) {
    const k = r.kop;
    aoa.push([k.school || "SEKOLAH"]);
    kopRows.push(aoa.length - 1);
    if (k.address) {
      aoa.push([k.address]);
      kopRows.push(aoa.length - 1);
    }
    if (k.npsn) {
      aoa.push([`NPSN ${k.npsn}`]);
      kopRows.push(aoa.length - 1);
    }
    aoa.push([]);
  }
  kopRows.forEach(mergeRow);

  aoa.push([r.title]);
  const titleRow = aoa.length - 1;
  mergeRow(titleRow);

  let subtitleRow = -1;
  if (r.subtitle) {
    aoa.push([r.subtitle]);
    subtitleRow = aoa.length - 1;
    mergeRow(subtitleRow);
  }

  aoa.push([]);
  const metaRows: number[] = [];
  (r.meta ?? []).forEach((m) => {
    aoa.push([`${m.label}: ${m.value}`]);
    const idx = aoa.length - 1;
    metaRows.push(idx);
    mergeRow(idx);
  });

  aoa.push([]);
  aoa.push(r.columns.map((c) => c.header));
  const headerRow = aoa.length - 1;

  r.body.forEach((row) => aoa.push(row));
  const lastDataRow = aoa.length - 1;

  let summaryRow = -1;
  if (r.summary) {
    aoa.push([]);
    aoa.push([r.summary]);
    summaryRow = aoa.length - 1;
    mergeRow(summaryRow);
  }

  /* Catatan tambahan */
  const noteRows: number[] = [];
  const notes = (r.notes ?? []).filter((n) => n.trim().length > 0);
  if (notes.length > 0) {
    aoa.push([]);
    notes.forEach((note, i) => {
      aoa.push([i === 0 ? `Catatan / tindak lanjut: ${note.trim()}` : note.trim()]);
      const idx = aoa.length - 1;
      noteRows.push(idx);
      mergeRow(idx);
    });
  }

  /* Tanda tangan */
  const sigRows: number[] = [];
  const co = r.coSignature?.name ? r.coSignature : undefined;
  const signer = r.signature?.name ? r.signature : undefined;
  if (co || signer) {
    aoa.push([]);
    const pushSig = (text: string) => {
      aoa.push([text]);
      const idx = aoa.length - 1;
      sigRows.push(idx);
      mergeRow(idx);
    };
    if (co) {
      pushSig("Mengetahui,");
      pushSig(`${co.role ?? "Kepala Sekolah"}: ${co.name}${co.nip ? ` — NIP. ${co.nip}` : ""}`);
    }
    if (signer) {
      if (co) aoa.push([]);
      pushSig(formatDateLong(todayISO()));
      pushSig(
        `${signer.role ?? "Guru Mata Pelajaran"}: ${signer.name}${signer.nip ? ` — NIP. ${signer.nip}` : ""}`,
      );
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!merges"] = merges;
  ws["!cols"] = r.columns.map((c) => ({ wch: c.width }));
  const totalWidth = r.columns.reduce((sum, c) => sum + c.width, 1);
  ws["!rows"] = aoa.map((row, index) => {
    if (index === titleRow) return { hpt: 28 };
    if (index === subtitleRow) return { hpt: 18 };
    if (metaRows.includes(index)) return { hpt: 17 };
    if (index === headerRow) return { hpt: 30 };
    if (index > headerRow && index <= lastDataRow) {
      return { hpt: estimateRowHeight(row, r.columns) };
    }
    if (index === summaryRow) return { hpt: 22 };
    if (noteRows.includes(index)) {
      const text = String(row[0] ?? "");
      const lines = Math.max(1, Math.ceil(text.length / Math.max(20, totalWidth - 4)));
      return { hpt: Math.min(160, lines * 14 + 8) };
    }
    if (sigRows.includes(index)) return { hpt: 18 };
    return {};
  });

  // Kop
  kopRows.forEach((rowIndex, i) => {
    const cell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: 0 })];
    if (!cell) return;
    cell.s = {
      font: {
        name: "Calibri",
        sz: i === 0 ? 15 : 10.5,
        bold: i === 0,
        color: { rgb: i === 0 ? HEX_INK : HEX_MUTED },
      },
      alignment: { horizontal: "center", vertical: "center" },
    } satisfies XlsxStyle;
  });

  // Title
  const titleCell = ws[XLSX.utils.encode_cell({ r: titleRow, c: 0 })];
  if (titleCell) {
    titleCell.s = {
      font: { name: "Calibri", sz: 16, bold: true, color: { rgb: HEX_INK } },
      alignment: { horizontal: r.kop ? "center" : "left", vertical: "center" },
    } satisfies XlsxStyle;
  }

  if (subtitleRow >= 0) {
    const cell = ws[XLSX.utils.encode_cell({ r: subtitleRow, c: 0 })];
    if (cell) {
      cell.s = {
        font: { name: "Calibri", sz: 10.5, italic: true, color: { rgb: HEX_MUTED } },
        alignment: { horizontal: r.kop ? "center" : "left", vertical: "center" },
      } satisfies XlsxStyle;
    }
  }

  metaRows.forEach((rowIndex) => {
    const cell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: 0 })];
    if (cell) {
      cell.s = {
        font: { name: "Calibri", sz: 10.5, color: { rgb: HEX_INK } },
        alignment: { horizontal: "left", vertical: "center" },
      } satisfies XlsxStyle;
    }
  });

  // Header
  r.columns.forEach((_col, c) => {
    const cell = ws[XLSX.utils.encode_cell({ r: headerRow, c })];
    if (!cell) return;
    cell.s = {
      font: { name: "Calibri", sz: 10, bold: true, color: { rgb: HEX_WHITE } },
      fill: { patternType: "solid", fgColor: { rgb: HEX_INK } },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: thinBorder(HEX_INK),
    } satisfies XlsxStyle;
  });

  // Body
  r.body.forEach((_row, rIndex) => {
    const isZebra = rIndex % 2 === 1;
    r.columns.forEach((col, c) => {
      const ref = XLSX.utils.encode_cell({ r: headerRow + 1 + rIndex, c });
      if (!ws[ref]) {
        ws[ref] = { t: "s", v: "" };
      }
      const target = ws[ref];
      target.s = {
        font: {
          name: "Calibri",
          sz: 10,
          color: { rgb: HEX_INK },
          bold: false,
        },
        fill: isZebra ? { patternType: "solid", fgColor: { rgb: HEX_ZEBRA } } : undefined,
        alignment: {
          // tipe pustaka xlsx belum mengenal "justify", padahal Excel mendukungnya
          horizontal: (col.justify ? "justify" : (col.align ?? "left")) as "left",
          vertical: col.justify ? "top" : "center",
          wrapText: true,
        },
        border: thinBorder(),
      } satisfies XlsxStyle;
    });
  });

  if (summaryRow >= 0) {
    const cell = ws[XLSX.utils.encode_cell({ r: summaryRow, c: 0 })];
    if (cell) {
      cell.s = {
        font: { name: "Calibri", sz: 10, bold: true, color: { rgb: HEX_INK } },
        alignment: { horizontal: "left", vertical: "center", wrapText: true },
      } satisfies XlsxStyle;
    }
  }

  noteRows.forEach((rowIndex) => {
    const cell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: 0 })];
    if (cell) {
      cell.s = {
        font: { name: "Calibri", sz: 10, italic: true, color: { rgb: HEX_MUTED } },
        alignment: { horizontal: "left", vertical: "top", wrapText: true },
      } satisfies XlsxStyle;
    }
  });

  sigRows.forEach((rowIndex) => {
    const cell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: 0 })];
    if (cell) {
      cell.s = {
        font: { name: "Calibri", sz: 10, color: { rgb: HEX_INK } },
        alignment: { horizontal: "left", vertical: "center" },
      } satisfies XlsxStyle;
    }
  });

  // Freeze header + filter
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRow, c: 0 },
      e: { r: lastDataRow, c: lastCol },
    }),
  };
  ws["!views"] = [{ state: "frozen", ySplit: headerRow + 1 }] as unknown as never;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    ws,
    (r.sheetName || "Laporan").replace(/[\\/*?:[\]]/g, " ").slice(0, 31),
  );
  return { XLSX, wb, filename: `${r.filename}.xlsx` };
}

async function buildXlsx(r: ReportData) {
  const { XLSX, wb, filename } = await createXlsxReport(r);
  XLSX.writeFile(wb, filename);
}

export async function exportReport(format: ExportFormat, report: ReportData): Promise<void> {
  if (format === "xlsx") await buildXlsx(report);
  else await buildPdf(report);
}
