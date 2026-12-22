import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatDay } from "./finance-helpers";

export type StatementRow = {
  date: Date | string | null | undefined;
  particulars: string;
  kind: string;
  mode: string;
  amount: number;
};
export type StatementSection = { heading: string; rows: StatementRow[]; totalLabel: string };
export type StatementInput = {
  propertyLabel: string;
  periodLabel: string;
  generatedFor: string;
  currency: string;
  summary: { label: string; value: number; strong?: boolean }[];
  sections: StatementSection[];
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 40;
const ROW_H = 16;
const INK = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.45, 0.45, 0.45);
const RULE = rgb(0.85, 0.85, 0.85);
const SHADE = rgb(0.96, 0.96, 0.96);
const HEAD_BG = rgb(0.9, 0.92, 0.95);

/** Columns of the transaction tables (widths add up to the printable width, 515pt). */
const COLS = [
  { key: "date", label: "Date", width: 72 },
  { key: "particulars", label: "Particulars", width: 190 },
  { key: "kind", label: "Type / Category", width: 118 },
  { key: "mode", label: "Mode", width: 60 },
  { key: "amount", label: "Amount", width: 75, right: true },
] as const;

/** Standard PDF fonts only encode WinAnsi; drop anything else (emoji, Devanagari, ₹...). */
export function pdfSafe(s: unknown) {
  const out = String(s ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return out || "-";
}

export function formatMoney(value: number, currency: string) {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const n = Math.abs(value).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${value < 0 ? "-" : ""}${pdfSafe(currency)} ${n}`;
}

function fit(text: string, font: PDFFont, size: number, width: number) {
  const t = pdfSafe(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  let lo = 0;
  let hi = t.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (font.widthOfTextAtSize(`${t.slice(0, mid)}...`, size) <= width) lo = mid;
    else hi = mid - 1;
  }
  return `${t.slice(0, lo)}...`;
}

/** Builds the statement PDF (A4, Helvetica) and returns its bytes. */
export async function buildStatementPdf(input: StatementInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`Financial statement - ${input.propertyLabel} - ${input.periodLabel}`));
  doc.setProducer("Kirayedar");
  doc.setCreator("Kirayedar");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const text = (s: string, x: number, size: number, f: PDFFont = font, color = INK) =>
    page.drawText(pdfSafe(s), { x, y, size, font: f, color });
  const textRight = (s: string, right: number, size: number, f: PDFFont = font, color = INK) => {
    const t = pdfSafe(s);
    page.drawText(t, { x: right - f.widthOfTextAtSize(t, size), y, size, font: f, color });
  };
  const rule = (yy: number, color = RULE) =>
    page.drawLine({ start: { x: MARGIN, y: yy }, end: { x: PAGE_W - MARGIN, y: yy }, thickness: 0.6, color });

  const tableHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 4, width: PAGE_W - 2 * MARGIN, height: ROW_H, color: HEAD_BG });
    let x = MARGIN + 4;
    for (const col of COLS) {
      if ("right" in col && col.right) textRight(col.label, x + col.width - 8, 8.5, bold);
      else text(col.label, x, 8.5, bold);
      x += col.width;
    }
    y -= ROW_H;
  };
  /** Starts a new page when fewer than `needed` points remain; repeats the table header if asked. */
  const ensure = (needed: number, withHeader: boolean) => {
    if (y - needed >= MARGIN + 20) return;
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
    if (withHeader) tableHeader();
  };

  // Title block
  text("Kirayedar", MARGIN, 9, bold, MUTED);
  y -= 22;
  text("Financial Statement", MARGIN, 18, bold);
  y -= 18;
  text(fit(input.propertyLabel, font, 11, PAGE_W - 2 * MARGIN), MARGIN, 11);
  y -= 15;
  text(`Period: ${input.periodLabel}`, MARGIN, 10, font, MUTED);
  y -= 13;
  text(`Prepared for ${input.generatedFor} on ${formatDay(new Date())}`, MARGIN, 10, font, MUTED);
  y -= 14;
  rule(y);
  y -= 20;

  // Summary
  text("Summary", MARGIN, 12, bold);
  y -= 16;
  for (const item of input.summary) {
    ensure(ROW_H, false);
    if (item.strong) rule(y + 11);
    text(item.label, MARGIN + 4, 10, item.strong ? bold : font);
    textRight(formatMoney(item.value, input.currency), PAGE_W - MARGIN - 4, 10, item.strong ? bold : font);
    y -= ROW_H;
  }
  y -= 10;

  // Tables
  for (const section of input.sections) {
    ensure(ROW_H * 4, false);
    y -= 6;
    text(section.heading, MARGIN, 12, bold);
    y -= 18;
    tableHeader();
    if (section.rows.length === 0) {
      text("No entries in this period", MARGIN + 4, 9, font, MUTED);
      y -= ROW_H;
    }
    section.rows.forEach((row, i) => {
      ensure(ROW_H, true);
      if (i % 2 === 1) {
        page.drawRectangle({ x: MARGIN, y: y - 4, width: PAGE_W - 2 * MARGIN, height: ROW_H, color: SHADE });
      }
      let x = MARGIN + 4;
      const cells: Record<(typeof COLS)[number]["key"], string> = {
        date: formatDay(row.date),
        particulars: row.particulars,
        kind: row.kind,
        mode: row.mode,
        amount: formatMoney(row.amount, input.currency),
      };
      for (const col of COLS) {
        const value = fit(cells[col.key], font, 8.5, col.width - 8);
        if ("right" in col && col.right) textRight(value, x + col.width - 8, 8.5);
        else text(value, x, 8.5);
        x += col.width;
      }
      y -= ROW_H;
    });
    ensure(ROW_H + 6, false);
    rule(y + 11, MUTED);
    text(section.totalLabel, MARGIN + 4, 9.5, bold);
    textRight(
      formatMoney(section.rows.reduce((s, r) => s + r.amount, 0), input.currency),
      PAGE_W - MARGIN - 4,
      9.5,
      bold
    );
    y -= ROW_H + 14;
  }

  // Footer with page numbers
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, {
      x: PAGE_W - MARGIN - font.widthOfTextAtSize(label, 8),
      y: MARGIN - 18,
      size: 8,
      font,
      color: MUTED,
    });
    p.drawText("Generated by Kirayedar", { x: MARGIN, y: MARGIN - 18, size: 8, font, color: MUTED });
  });

  return doc.save();
}
