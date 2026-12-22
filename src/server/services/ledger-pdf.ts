import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/** PDF statement of outstanding dues (pdf-lib standard fonts, A4). */

export type DuesReportRow = {
  tenantName: string;
  location: string; // "Room 04 / Bed1"
  categoryName: string;
  dueDate: Date | null;
  raisedOn: Date | null;
  amount: number; // still open
};

const PAGE = { width: 595.28, height: 841.89, margin: 40 };
const COLUMNS = [
  { title: "Tenant", width: 125 },
  { title: "Room / Bed", width: 75 },
  { title: "Category", width: 95 },
  { title: "Due date", width: 65 },
  { title: "Raised on", width: 65 },
  { title: "Amount", width: 90, align: "right" as const },
];
const ROW_H = 18;

/** Standard PDF fonts only cover Latin-1; replace anything else so drawing never throws. */
const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

const fmtDate = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(d) : "-";

export const fmtMoney = (n: number, currency: string) =>
  `${safe(currency)} ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n)}`;

function fit(text: string, font: PDFFont, size: number, width: number) {
  let t = safe(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > width) t = t.slice(0, -1);
  return `${t}...`;
}

export async function buildDuesReportPdf(opts: {
  propertyName: string;
  from: Date;
  to: Date;
  currency: string;
  rows: DuesReportRow[];
  generatedAt?: Date;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Outstanding dues - ${safe(opts.propertyName)}`);
  doc.setProducer("Kirayedar");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const gray = rgb(0.4, 0.4, 0.4);
  const amountWidth = PAGE.width - PAGE.margin * 2 - COLUMNS.slice(0, -1).reduce((s, c) => s + c.width, 0);
  const cols = COLUMNS.map((c, i) => (i === COLUMNS.length - 1 ? { ...c, width: amountWidth } : c));

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  const header = (first: boolean) => {
    if (first) {
      page.drawText(fit(`Outstanding dues - ${opts.propertyName}`, bold, 16, PAGE.width - PAGE.margin * 2), {
        x: PAGE.margin,
        y: y - 16,
        size: 16,
        font: bold,
      });
      y -= 34;
      page.drawText(
        `Due dates ${fmtDate(opts.from)} to ${fmtDate(opts.to)}  |  Generated ${fmtDate(opts.generatedAt ?? new Date())}`,
        { x: PAGE.margin, y, size: 10, font, color: gray }
      );
      y -= 24;
    }
    let x = PAGE.margin;
    for (const c of cols) {
      const w = bold.widthOfTextAtSize(c.title, 9);
      page.drawText(c.title, { x: c.align === "right" ? x + c.width - w : x, y, size: 9, font: bold });
      x += c.width;
    }
    y -= 6;
    page.drawLine({
      start: { x: PAGE.margin, y },
      end: { x: PAGE.width - PAGE.margin, y },
      thickness: 0.7,
      color: gray,
    });
    y -= ROW_H - 4;
  };

  header(true);
  let total = 0;
  for (const r of opts.rows) {
    if (y < PAGE.margin + ROW_H * 2) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = PAGE.height - PAGE.margin;
      header(false);
    }
    total += r.amount;
    const cells = [r.tenantName, r.location, r.categoryName, fmtDate(r.dueDate), fmtDate(r.raisedOn), fmtMoney(r.amount, opts.currency)];
    let x = PAGE.margin;
    cells.forEach((text, i) => {
      const c = cols[i];
      const t = fit(text, font, 9, c.width - 6);
      const w = font.widthOfTextAtSize(t, 9);
      page.drawText(t, { x: c.align === "right" ? x + c.width - w : x, y, size: 9, font });
      x += c.width;
    });
    y -= ROW_H;
  }

  if (y < PAGE.margin + ROW_H * 2) {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - PAGE.margin - ROW_H;
  }
  y -= 4;
  page.drawLine({ start: { x: PAGE.margin, y: y + ROW_H - 6 }, end: { x: PAGE.width - PAGE.margin, y: y + ROW_H - 6 }, thickness: 0.7, color: gray });
  const totalText = `Total outstanding (${opts.rows.length} due${opts.rows.length === 1 ? "" : "s"}): ${fmtMoney(total, opts.currency)}`;
  page.drawText(totalText, {
    x: PAGE.width - PAGE.margin - bold.widthOfTextAtSize(totalText, 10),
    y: y - 4,
    size: 10,
    font: bold,
  });

  return doc.save();
}
