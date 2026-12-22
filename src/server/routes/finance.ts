import { Hono } from "hono";
import { Types } from "mongoose";
import { z } from "zod";
import {
  AssignedTenant,
  Bed,
  Expense,
  ExpenseCategory,
  FinanceEntry,
  Floor,
  Property,
  Room,
  TenantTransaction,
  User,
  type UserDoc,
} from "../models";
import { accessiblePropertyIds, assertPropertyAccess, propertyFromRequest, type AppEnv } from "../lib/auth";
import { HttpError, badRequest, created, escapeRegex, isId, notFound, ok, pageParams, readJson, toId } from "../lib/http";
import { emailLayout, escapeHtml, sendMail } from "../lib/mail";
import { notify } from "../lib/notify";
import { filesFrom, uploadFile } from "../lib/upload";
import { expenseCategory as BUILTIN_EXPENSE_CATEGORIES } from "../../constants/expense-category";
import {
  TZ_STRING,
  currentYearMonth,
  flat,
  formatDay,
  isoDay,
  localDayStart,
  monthBounds,
  monthFromQuery,
  monthLabel,
  resolveScope,
  round2,
  shiftMonth,
  shortMonthLabel,
  sumOf,
} from "../services/finance-helpers";
import { buildStatementPdf, formatMoney, type StatementRow } from "../services/finance-pdf";

const r = new Hono<AppEnv>();

type Filter = Record<string, any>;

/** Tenant money that counts as income (security deposits are tracked separately). */
const INCOME_TYPES = ["rent", "adjustment"];
/** "Custom" placeholder category: the frontend sends it together with customCategoryName. */
const CUSTOM_CATEGORY_ID = "680b49dd9b27bae758324bce";
const BUILTIN_CATEGORIES = new Map(BUILTIN_EXPENSE_CATEGORIES.map((c) => [c._id, { name: c.name, icon: c.icon }]));

const intParam = (v: string | undefined, fallback: number, min: number, max: number) => {
  const n = parseInt(v ?? "", 10);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const uniqIds = (ids: unknown[]) =>
  [...new Set(ids.filter((id) => id != null).map(String))].filter(isId).map((id) => new Types.ObjectId(id));
const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const sumAmounts = (rows: { amount?: number | null }[]) => round2(rows.reduce((s, x) => s + (x.amount ?? 0), 0));

/* ------------------------------------------------------------------ */
/* Shared lookups                                                      */
/* ------------------------------------------------------------------ */

/** Users whose custom expense categories this user sees: themself + the owners of their properties. */
async function categoryOwnerIds(user: UserDoc) {
  const pids = await accessiblePropertyIds(user);
  const props = await Property.find({ _id: { $in: pids } }, { createdBy: 1 }).lean();
  return uniqIds([user._id, ...props.map((p) => p.createdBy)]);
}

/** id → { name, icon } for expense categories, from the DB with the built-in list as fallback. */
async function categoryInfo(ids: unknown[]) {
  const wanted = uniqIds(ids);
  const docs = wanted.length
    ? await ExpenseCategory.find({ _id: { $in: wanted } }, { name: 1, icon: 1 }).lean()
    : [];
  const map = new Map<string, { name: string; icon: string }>();
  for (const id of wanted) {
    const builtin = BUILTIN_CATEGORIES.get(String(id));
    if (builtin) map.set(String(id), builtin);
  }
  for (const d of docs) map.set(String(d._id), { name: d.name.trim(), icon: d.icon ?? "📝" });
  return map;
}

/**
 * A custom category name can exist several times for one owner (the old backend created a new
 * category on every custom entry). Filtering by one of them should match all of them.
 */
async function sameNamedCategoryIds(user: UserDoc, id: Types.ObjectId) {
  const cat = await ExpenseCategory.findById(id, { name: 1, userId: 1 }).lean();
  if (!cat?.userId) return [id];
  const owners = await categoryOwnerIds(user);
  const twins = await ExpenseCategory.find(
    { userId: { $in: owners }, name: { $regex: `^\\s*${escapeRegex(cat.name.trim())}\\s*$`, $options: "i" } },
    { _id: 1 }
  ).lean();
  return uniqIds([id, ...twins.map((t) => t._id)]);
}

type TxnLean = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  assignedTenantId: Types.ObjectId;
  propertyId: Types.ObjectId;
  amount: number;
  type?: string | null;
  category?: string | null;
  method?: string | null;
  date?: Date | null;
  note?: string | null;
};

/** Adds guest name and floor/room/bed labels to tenant transactions (TTransaction shape). */
async function describeTransactions(rows: TxnLean[]) {
  const [users, stays] = await Promise.all([
    User.find({ _id: { $in: uniqIds(rows.map((t) => t.userId)) } }, { name: 1 }).lean(),
    AssignedTenant.find(
      { _id: { $in: uniqIds(rows.map((t) => t.assignedTenantId)) } },
      { floorId: 1, roomId: 1, bedId: 1 }
    ).lean(),
  ]);
  const [floors, rooms, beds] = await Promise.all([
    Floor.find({ _id: { $in: uniqIds(stays.map((s) => s.floorId)) } }, { floorName: 1, floorNumber: 1 }).lean(),
    Room.find({ _id: { $in: uniqIds(stays.map((s) => s.roomId)) } }, { roomNumber: 1 }).lean(),
    Bed.find({ _id: { $in: uniqIds(stays.map((s) => s.bedId)) } }, { bedNumber: 1 }).lean(),
  ]);
  const byId = <T extends { _id: Types.ObjectId }>(list: T[]) => new Map(list.map((x) => [String(x._id), x]));
  const userMap = byId(users);
  const stayMap = byId(stays);
  const floorMap = byId(floors);
  const roomMap = byId(rooms);
  const bedMap = byId(beds);

  return rows.map((t) => {
    const stay = stayMap.get(String(t.assignedTenantId));
    const floor = stay ? floorMap.get(String(stay.floorId)) : undefined;
    return {
      _id: t._id,
      amount: t.amount,
      type: t.type ?? "rent",
      category: t.category ?? null,
      method: t.method ?? "Cash",
      date: t.date ?? null,
      note: t.note ?? "",
      propertyId: t.propertyId,
      assignedTenantId: t.assignedTenantId,
      guestId: t.userId,
      guestName: userMap.get(String(t.userId))?.name ?? null,
      floorName: floor ? floor.floorName || `Floor ${floor.floorNumber}` : null,
      roomNumber: stay ? (roomMap.get(String(stay.roomId))?.roomNumber ?? null) : null,
      bedNumber: stay ? (bedMap.get(String(stay.bedId))?.bedNumber ?? null) : null,
    };
  });
}

/** Cursor for (date desc, _id desc) pagination: "<epoch ms>_<id>". */
function parseDateCursor(raw: string | undefined) {
  if (!raw) return null;
  const [ms, id] = raw.split("_");
  const date = new Date(Number(ms));
  if (!id || !isId(id) || Number.isNaN(date.getTime())) throw badRequest("Invalid cursor");
  return { date, id: new Types.ObjectId(id) };
}

/* ------------------------------------------------------------------ */
/* Finance ledger (owner-level income / expense entries)               */
/* ------------------------------------------------------------------ */

const financeBody = z.object({
  type: z.enum(["income", "expense"], { errorMap: () => ({ message: "Type must be income or expense" }) }),
  date: z.coerce.date().optional(),
  amountType: z.enum(["fixed", "variable"]).default("variable"),
  amount: z.coerce
    .number({ invalid_type_error: "Amount must be a number" })
    .positive("Amount must be greater than 0")
    .max(1_000_000_000, "Amount is too large"),
  category: z.string({ required_error: "Category is required" }).trim().min(1, "Category is required").max(100),
  categoryId: z.string().optional(),
  description: z.string().trim().max(500).optional(),
});

r.post("/finance/add", async (c) => {
  const raw = await readJson(c);
  const body = financeBody.parse(raw);
  const propertyId = await propertyFromRequest(c, raw);
  if (body.categoryId && !isId(body.categoryId)) throw badRequest("Invalid categoryId");

  const entry = await FinanceEntry.create({
    propertyId,
    type: body.type,
    date: body.date ?? new Date(),
    categoryId: body.categoryId ? new Types.ObjectId(body.categoryId) : undefined,
    category: body.category,
    amountType: body.amountType,
    amount: round2(body.amount),
    description: body.description ?? "",
  });
  return created(c, entry.toObject(), "Finance entry added");
});

r.delete("/finance/:id", async (c) => {
  const id = toId(c.req.param("id"));
  const entry = await FinanceEntry.findById(id, { propertyId: 1 }).lean();
  if (!entry) throw notFound("Finance entry not found");
  await assertPropertyAccess(c.get("user"), entry.propertyId);
  await FinanceEntry.deleteOne({ _id: id });
  return ok(c, { _id: id }, "Entry deleted");
});

/** Cursor-paginated ledger entries, newest first. Response: { entries, cursor } (also at top level). */
r.get("/finance/finance-entries", async (c) => {
  const scope = await resolveScope(c);
  const limit = intParam(c.req.query("limit"), 10, 1, 100);
  const filter: Filter = { propertyId: { $in: scope.ids } };
  const type = c.req.query("type");
  if (type === "income" || type === "expense") filter.type = type;
  const cursor = c.req.query("cursor");
  if (cursor) filter._id = { $lt: toId(cursor, "cursor") };

  const rows = await FinanceEntry.find(filter).sort({ _id: -1 }).limit(limit + 1).lean();
  const entries = rows.slice(0, limit);
  const next = rows.length > limit ? String(entries[entries.length - 1]._id) : null;
  return flat(c, { entries, cursor: next });
});

/**
 * Income of one month (default: current): tenant payments (rent/adjustment) plus ledger income
 * entries grouped by category. Fields are also repeated at the top level (the hook reads them there).
 */
r.get("/finance/monthly-category-income", async (c) => {
  const scope = await resolveScope(c);
  const { year, month, start, end } = monthFromQuery(c);
  const inScope = { propertyId: { $in: scope.ids } };
  const range = { $gte: start, $lt: end };

  const [totalCollection, byCategory] = await Promise.all([
    sumOf(TenantTransaction, { ...inScope, type: { $in: INCOME_TYPES }, date: range }),
    FinanceEntry.aggregate<{ _id: string; totalAmount: number }>([
      { $match: { ...inScope, type: "income", date: range } },
      { $group: { _id: { $trim: { input: "$category" } }, totalAmount: { $sum: "$amount" } } },
      { $sort: { totalAmount: -1, _id: 1 } },
    ]),
  ]);
  const otherIncome = sumAmounts(byCategory.map((b) => ({ amount: b.totalAmount })));
  const categoryWiseCollection = [
    ...(totalCollection > 0 ? [{ category: "Tenant Payments", totalAmount: totalCollection }] : []),
    ...byCategory.map((b) => ({ category: b._id || "Other", totalAmount: round2(b.totalAmount) })),
  ];

  return flat(c, {
    month: monthLabel(year, month),
    monthNumber: month,
    year,
    totalIncome: round2(totalCollection + otherIncome),
    totalCollection,
    otherIncome,
    categoryWiseCollection,
  });
});

/**
 * Tenant transactions of one month, newest first, cursor-paginated.
 * Response: { data: TTransaction[], nextCursor, month, year, totalAmount, totalCount }.
 * totalAmount = income (rent + adjustment) of the whole filtered month; with ?type= it is the
 * total of that type (so "security" shows deposits received).
 */
r.get("/finance/monthly-transaction-stats", async (c) => {
  const scope = await resolveScope(c);
  const { year, month, start, end } = monthFromQuery(c);
  const limit = intParam(c.req.query("limit"), 10, 1, 100);
  const type = c.req.query("type")?.trim();
  const guestName = c.req.query("guestName")?.trim();

  const filter: Filter = { propertyId: { $in: scope.ids }, date: { $gte: start, $lt: end } };
  if (type && type.toLowerCase() !== "all") filter.type = type.toLowerCase();
  if (guestName) {
    const guests = await User.find(
      { name: { $regex: escapeRegex(guestName), $options: "i" } },
      { _id: 1 }
    )
      .limit(2000)
      .lean();
    filter.userId = { $in: guests.map((g) => g._id) };
  }

  const pageFilter: Filter = { ...filter };
  const cursor = parseDateCursor(c.req.query("cursor"));
  if (cursor) pageFilter.$or = [{ date: { $lt: cursor.date } }, { date: cursor.date, _id: { $lt: cursor.id } }];

  const [rows, totalAmount, totalCount] = await Promise.all([
    TenantTransaction.find(pageFilter).sort({ date: -1, _id: -1 }).limit(limit + 1).lean<TxnLean[]>(),
    sumOf(TenantTransaction, filter.type ? filter : { ...filter, type: { $in: INCOME_TYPES } }),
    TenantTransaction.countDocuments(filter),
  ]);
  const pageRows = rows.slice(0, limit);
  const last = pageRows[pageRows.length - 1];
  const nextCursor = rows.length > limit && last ? `${new Date(last.date ?? 0).getTime()}_${last._id}` : null;
  const data = await describeTransactions(pageRows);

  return c.json({
    statusCode: 200,
    success: true,
    message: "Success",
    code: 200,
    data,
    nextCursor,
    month,
    year,
    totalAmount,
    totalCount,
  });
});

/* ------------------------------------------------------------------ */
/* Statement PDF (emailed)                                             */
/* ------------------------------------------------------------------ */

/**
 * POST /finance/reports/pdf?filterType=custom&from=&to=&propertyId=
 * Builds a statement of tenant payments, other income and expenses in the range and emails it to
 * the logged-in user. 404 when the range has no data. Add &download=true to get the PDF back.
 */
r.post("/finance/reports/pdf", async (c) => {
  const user = c.get("user");
  const scope = await resolveScope(c);

  let start: Date;
  let end: Date;
  let periodLabel: string;
  const filterType = (c.req.query("filterType") ?? "custom").toLowerCase();
  if (filterType === "monthly" || filterType === "month") {
    const m = monthFromQuery(c);
    ({ start, end } = m);
    periodLabel = monthLabel(m.year, m.month);
  } else {
    start = localDayStart(c.req.query("from"), "from");
    const lastDay = localDayStart(c.req.query("to"), "to");
    if (lastDay < start) throw badRequest("The from date must be on or before the to date");
    if (lastDay.getTime() - start.getTime() > 3 * 366 * 86_400_000) throw badRequest("Choose a range of at most 3 years");
    end = new Date(lastDay.getTime() + 86_400_000);
    periodLabel = `${formatDay(start)} to ${formatDay(lastDay)}`;
  }

  const inScope = { propertyId: { $in: scope.ids } };
  const [txns, entries, expenses, properties] = await Promise.all([
    TenantTransaction.find({ ...inScope, date: { $gte: start, $lt: end } })
      .sort({ date: 1, _id: 1 })
      .lean<TxnLean[]>(),
    FinanceEntry.find({ ...inScope, date: { $gte: start, $lt: end } }).sort({ date: 1, _id: 1 }).lean(),
    Expense.find({ ...inScope, date: { $gte: start, $lt: end } }).sort({ date: 1, _id: 1 }).lean(),
    Property.find({ _id: { $in: scope.ids } }, { name: 1 }).sort({ name: 1 }).lean(),
  ]);
  if (txns.length + entries.length + expenses.length === 0) {
    throw notFound("No financial data available for the selected date range");
  }

  const [described, categories] = await Promise.all([
    describeTransactions(txns),
    categoryInfo(expenses.map((e) => e.categoryId)),
  ]);
  const propertyName = new Map(properties.map((p) => [String(p._id), p.name]));
  const multi = new Set([...txns, ...entries, ...expenses].map((x) => String(x.propertyId))).size > 1;
  const withProperty = (text: string, pid: unknown) =>
    multi ? `${propertyName.get(String(pid)) ?? "Property"} · ${text}` : text;

  const TYPE_LABEL: Record<string, string> = { rent: "Rent", security: "Security deposit", adjustment: "Adjustment" };
  const tenantRows: StatementRow[] = described.map((t) => {
    const place = [t.roomNumber && `Room ${t.roomNumber}`, t.bedNumber].filter(Boolean).join(", ");
    return {
      date: t.date,
      particulars: withProperty(`${t.guestName ?? "Guest"}${place ? ` (${place})` : ""}`, t.propertyId),
      kind: TYPE_LABEL[t.type] ?? capitalize(t.type),
      mode: t.method,
      amount: t.amount,
    };
  });
  const entryRow = (e: (typeof entries)[number]): StatementRow => ({
    date: e.date,
    particulars: withProperty(e.description?.trim() || e.category, e.propertyId),
    kind: e.category,
    mode: e.amountType === "fixed" ? "Fixed" : "Variable",
    amount: e.amount,
  });
  const otherIncomeRows = entries.filter((e) => e.type === "income").map(entryRow);
  const expenseRows: StatementRow[] = [
    ...expenses.map((e) => ({
      date: e.date,
      particulars: withProperty([e.paidTo?.trim(), e.description?.trim()].filter(Boolean).join(" - ") || "Expense", e.propertyId),
      kind: categories.get(String(e.categoryId))?.name ?? "Expense",
      mode: e.collectionMode || "Cash",
      amount: e.amount,
    })),
    ...entries.filter((e) => e.type === "expense").map(entryRow),
  ].sort((a, b) => new Date(a.date ?? 0).getTime() - new Date(b.date ?? 0).getTime());

  const rentCollected = sumAmounts(described.filter((t) => INCOME_TYPES.includes(t.type)));
  const deposits = sumAmounts(described.filter((t) => t.type === "security"));
  const otherIncome = sumAmounts(otherIncomeRows);
  const totalExpenses = sumAmounts(expenseRows);
  const totalIncome = round2(rentCollected + otherIncome);
  const net = round2(totalIncome - totalExpenses);

  const propertyLabel =
    scope.single || properties.length === 1
      ? (properties[0]?.name ?? "Property")
      : properties.length <= 3
        ? properties.map((p) => p.name).join(", ")
        : `All properties (${properties.length})`;
  const currency = (user.currency as string | undefined) || "INR";

  const pdf = await buildStatementPdf({
    propertyLabel,
    periodLabel,
    generatedFor: user.name ?? user.email ?? "you",
    currency,
    summary: [
      { label: "Rent collected (rent + adjustments)", value: rentCollected },
      { label: "Other income", value: otherIncome },
      { label: "Total income", value: totalIncome, strong: true },
      { label: "Total expenses", value: totalExpenses },
      { label: "Net (income - expenses)", value: net, strong: true },
      { label: "Security deposits received (refundable, not income)", value: deposits },
    ],
    sections: [
      { heading: "Tenant payments", rows: tenantRows, totalLabel: "Total received from tenants (incl. deposits)" },
      { heading: "Other income", rows: otherIncomeRows, totalLabel: "Total other income" },
      { heading: "Expenses", rows: expenseRows, totalLabel: "Total expenses" },
    ],
  });

  const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "statement";
  const filename = `statement-${slug(propertyLabel)}-${isoDay(start)}-to-${isoDay(new Date(end.getTime() - 1))}.pdf`;

  if (c.req.query("download") === "true") {
    return c.body(pdf as Uint8Array<ArrayBuffer>, 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    });
  }

  if (!user.email) throw badRequest("Your account has no email address to send the statement to");
  const summaryHtml = [
    ["Rent collected", rentCollected],
    ["Other income", otherIncome],
    ["Total expenses", totalExpenses],
    ["Net", net],
    ["Security deposits received", deposits],
  ]
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0">${label}</td><td style="padding:4px 0;text-align:right"><b>${escapeHtml(formatMoney(value as number, currency))}</b></td></tr>`
    )
    .join("");
  try {
    await sendMail({
      to: user.email,
      subject: `Financial statement: ${propertyLabel} (${periodLabel})`,
      html: emailLayout(
        "Your financial statement",
        `<p>Hi ${escapeHtml(user.name ?? "")},</p>
         <p>Your statement for <b>${escapeHtml(propertyLabel)}</b> covering <b>${escapeHtml(periodLabel)}</b> is attached as a PDF.</p>
         <table style="border-collapse:collapse;font-size:14px">${summaryHtml}</table>`
      ),
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });
  } catch (err) {
    console.error("[finance] statement email failed", err);
    throw new HttpError(502, "Could not send the statement email. Please try again later.");
  }

  return ok(
    c,
    {
      email: user.email,
      filename,
      period: periodLabel,
      counts: { tenantPayments: txns.length, otherIncome: otherIncomeRows.length, expenses: expenseRows.length },
      totals: { rentCollected, deposits, otherIncome, totalIncome, totalExpenses, net },
    },
    "Statement sent to your email"
  );
});

/* ------------------------------------------------------------------ */
/* Expenses                                                            */
/* ------------------------------------------------------------------ */

const expenseBody = z.object({
  categoryId: z.string({ required_error: "Category is required" }).trim().min(1, "Category is required"),
  customCategoryName: z.string().trim().max(60).optional(),
  date: z.coerce.date({ errorMap: () => ({ message: "Invalid date" }) }).optional(),
  paidTo: z.string({ required_error: "Paid To is required" }).trim().min(1, "Paid To is required").max(120),
  description: z.string({ required_error: "Description is required" }).trim().min(1, "Description is required").max(500),
  collectionMode: z.string().trim().min(1).max(30).default("Cash"),
  amount: z.coerce
    .number({ invalid_type_error: "Amount must be a number" })
    .positive("Amount must be greater than 0")
    .max(1_000_000_000, "Amount is too large"),
});

/** POST /expense/add — multipart (optional billImage file) or JSON. */
r.post("/expense/add", async (c) => {
  const user = c.get("user");
  const isJson = (c.req.header("content-type") ?? "").includes("application/json");
  const form: Record<string, unknown> = isJson ? await readJson(c) : await c.req.parseBody({ all: true });
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(form)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (typeof v === "string" || typeof v === "number") fields[key] = String(v);
  }
  const body = expenseBody.parse(fields);
  const propertyId = await propertyFromRequest(c, fields);
  const property = await Property.findById(propertyId, { createdBy: 1 }).lean();
  if (!property) throw notFound("Property not found");

  // Validate the category before uploading anything.
  let categoryId: Types.ObjectId | null = null;
  let categoryName = "";
  let customName: string | null = null;
  if (body.categoryId === CUSTOM_CATEGORY_ID) {
    customName = body.customCategoryName?.trim() ?? "";
    if (customName.length < 2) throw badRequest("Enter a name for the custom category");
  } else {
    categoryId = toId(body.categoryId, "categoryId");
    const owners = await categoryOwnerIds(user);
    const doc = await ExpenseCategory.findOne(
      { _id: categoryId, $or: [{ userId: { $exists: false } }, { userId: null }, { userId: { $in: owners } }] },
      { name: 1 }
    ).lean();
    categoryName = doc?.name.trim() ?? BUILTIN_CATEGORIES.get(String(categoryId))?.name ?? "";
    if (!categoryName) throw badRequest("Unknown expense category");
  }

  const bill = isJson ? undefined : filesFrom(form, "billImage")[0];
  if (bill && !/^image\/|^application\/pdf$/.test(bill.type || "")) {
    throw badRequest("Bill must be an image or a PDF");
  }
  const billImage = bill ? await uploadFile(bill, "kirayedar/expenses") : null;

  if (customName) {
    const ownerId = property.createdBy ?? user._id;
    const existing = await ExpenseCategory.findOne(
      { userId: ownerId, name: { $regex: `^\\s*${escapeRegex(customName)}\\s*$`, $options: "i" } },
      { name: 1 }
    ).lean();
    if (existing) {
      categoryId = existing._id;
      categoryName = existing.name.trim();
    } else {
      const cat = await ExpenseCategory.create({
        name: customName,
        icon: "📝",
        description: "User-defined expense category",
        userId: ownerId,
      });
      categoryId = cat._id;
      categoryName = cat.name;
    }
  }
  if (!categoryId) throw badRequest("Category is required");

  const expense = await Expense.create({
    categoryId,
    propertyId,
    amount: round2(body.amount),
    date: body.date ?? new Date(),
    paidBy: user._id,
    paidTo: body.paidTo,
    description: body.description,
    collectionMode: body.collectionMode,
    billImage,
  });

  await notify({
    propertyId,
    title: "Expense added",
    message: `${categoryName}: ${round2(body.amount)} paid to ${body.paidTo}`,
    type: "expense",
  });

  return created(c, { ...expense.toObject(), categoryName }, "Expense added successfully");
});

/** GET /expense/all?page&limit&categoryId — { data: TExpense[], page, totalPages, totalExpenses }. */
r.get("/expense/all", async (c) => {
  const user = c.get("user");
  const scope = await resolveScope(c);
  const { page, limit, skip } = pageParams(c, 10);
  const filter: Filter = { propertyId: { $in: scope.ids } };
  const categoryParam = c.req.query("categoryId");
  if (categoryParam && !["all", "undefined", "null"].includes(categoryParam.toLowerCase())) {
    filter.categoryId = { $in: await sameNamedCategoryIds(user, toId(categoryParam, "categoryId")) };
  }

  const [rows, total] = await Promise.all([
    Expense.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Expense.countDocuments(filter),
  ]);
  const info = await categoryInfo(rows.map((e) => e.categoryId));
  const data = rows.map((e) => {
    const cat = info.get(String(e.categoryId));
    return { ...e, categoryName: cat?.name ?? "Uncategorised", categoryIcon: cat?.icon ?? "📝" };
  });
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return c.json({
    statusCode: 200,
    success: true,
    message: "Success",
    code: 200,
    data,
    page,
    totalPages,
    totalExpenses: total,
    currentPage: page,
    totalCount: total,
  });
});

r.delete("/expense/:id", async (c) => {
  const id = toId(c.req.param("id"));
  const expense = await Expense.findById(id, { propertyId: 1 }).lean();
  if (!expense) throw notFound("Expense not found");
  await assertPropertyAccess(c.get("user"), expense.propertyId);
  await Expense.deleteOne({ _id: id });
  return ok(c, { _id: id }, "Expense deleted");
});

/**
 * The user's custom categories (theirs + their properties' owners'). The frontend merges these
 * with its built-in list (src/constants/expense-category.ts), so global categories are not repeated
 * here (they would show twice with the same _id). Same-named duplicates are collapsed.
 */
r.get("/expense/expense-categories", async (c) => {
  const owners = await categoryOwnerIds(c.get("user"));
  const docs = await ExpenseCategory.find({ userId: { $in: owners } }, { name: 1, icon: 1, description: 1 })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  const seen = new Set<string>();
  const list = [];
  for (const d of docs) {
    const key = d.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    list.push({ _id: d._id, name: d.name.trim(), icon: d.icon ?? "📝", description: d.description ?? "" });
  }
  return ok(c, list);
});

/** GET /expense/metrics — this month's expenses vs last month, per category. */
r.get("/expense/metrics", async (c) => {
  const scope = await resolveScope(c);
  const { year, month, start, end } = monthFromQuery(c);
  const prev = shiftMonth(year, month, -1);
  const prevRange = monthBounds(prev.year, prev.month);
  const inScope = { propertyId: { $in: scope.ids } };

  const [byCategory, lastMonthTotal] = await Promise.all([
    Expense.aggregate<{ _id: Types.ObjectId; totalAmount: number }>([
      { $match: { ...inScope, date: { $gte: start, $lt: end } } },
      { $group: { _id: "$categoryId", totalAmount: { $sum: "$amount" } } },
    ]),
    sumOf(Expense, { ...inScope, date: { $gte: prevRange.start, $lt: prevRange.end } }),
  ]);
  const info = await categoryInfo(byCategory.map((b) => b._id));
  const merged = new Map<string, { totalAmount: number; categoryName: string; categoryId: string; icon: string }>();
  for (const b of byCategory) {
    const cat = info.get(String(b._id));
    const name = cat?.name ?? "Uncategorised";
    const key = name.toLowerCase();
    const row = merged.get(key) ?? { totalAmount: 0, categoryName: name, categoryId: String(b._id), icon: cat?.icon ?? "📝" };
    row.totalAmount = round2(row.totalAmount + b.totalAmount);
    merged.set(key, row);
  }
  const categories = [...merged.values()].sort((a, b) => b.totalAmount - a.totalAmount);
  const totalExpense = sumAmounts(categories.map((x) => ({ amount: x.totalAmount })));
  const change =
    lastMonthTotal > 0 ? ((totalExpense - lastMonthTotal) / lastMonthTotal) * 100 : totalExpense > 0 ? 100 : 0;

  return ok(c, {
    totalExpense,
    month: monthLabel(year, month),
    lastMonthTotal,
    percentChange: String(Math.round(Math.abs(change) * 10) / 10),
    trend: totalExpense > lastMonthTotal ? "up" : "down",
    categories,
  });
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

/**
 * GET /dashboard?propertyId= — owner-level (all accessible properties) or one property.
 * metrics: 3 groups whose order the UI relies on (metrics[2].items[0] = Total Beds,
 * items[2] = Occupied Beds; icons are picked by flat position).
 */
r.get("/dashboard", async (c) => {
  const scope = await resolveScope(c);
  const inScope = { propertyId: { $in: scope.ids } };
  const { year, month } = currentYearMonth();
  const { start, end } = monthBounds(year, month);
  const first = shiftMonth(year, month, -5);
  const sixStart = monthBounds(first.year, first.month).start;
  const thisMonth = { $gte: start, $lt: end };

  const [monthCollection, totalCollection, stayAgg, monthExpenses, ledgerExpenses, otherIncome, rooms, byMonth] =
    await Promise.all([
      sumOf(TenantTransaction, { ...inScope, type: { $in: INCOME_TYPES }, date: thisMonth }),
      sumOf(TenantTransaction, { ...inScope, type: { $in: INCOME_TYPES } }),
      AssignedTenant.aggregate<{ count: number; expectedRent: number; pendingDues: number; security: number }>([
        { $match: { ...inScope, isActive: true } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            expectedRent: { $sum: "$totalAmount" },
            pendingDues: { $sum: { $max: [0, { $ifNull: ["$totalDue", 0] }] } },
            security: { $sum: "$securityAmount" },
          },
        },
      ]),
      sumOf(Expense, { ...inScope, date: thisMonth }),
      sumOf(FinanceEntry, { ...inScope, type: "expense", date: thisMonth }),
      sumOf(FinanceEntry, { ...inScope, type: "income", date: thisMonth }),
      Room.find(inScope, { _id: 1 }).lean(),
      TenantTransaction.aggregate<{ _id: string; total: number }>([
        { $match: { ...inScope, type: { $in: INCOME_TYPES }, date: { $gte: sixStart, $lt: end } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$date", timezone: TZ_STRING } },
            total: { $sum: "$amount" },
          },
        },
      ]),
    ]);

  const roomIds = rooms.map((x) => x._id);
  const [totalBeds, occupiedBeds] = await Promise.all([
    Bed.countDocuments({ roomId: { $in: roomIds } }),
    Bed.countDocuments({ roomId: { $in: roomIds }, rentStatus: "occupied" }),
  ]);

  const stays = stayAgg[0] ?? { count: 0, expectedRent: 0, pendingDues: 0, security: 0 };
  const expenses = round2(monthExpenses + ledgerExpenses);
  const netIncome = round2(monthCollection + otherIncome - expenses);
  const avgRent = stays.count > 0 ? stays.expectedRent / stays.count : 0;
  const breakeven = avgRent > 0 ? Math.ceil(expenses / avgRent) : 0;
  const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 1000) / 10 : 0;

  const totals = new Map(byMonth.map((m) => [m._id, m.total]));
  const last6MonthsCollection = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(first.year, first.month, i);
    const key = `${m.year}-${String(m.month).padStart(2, "0")}`;
    return { month: shortMonthLabel(m.year, m.month), total: round2(totals.get(key) ?? 0) };
  });

  return ok(c, {
    month: monthLabel(year, month),
    monthCollection,
    last6MonthsCollection,
    metrics: [
      {
        title: "Revenue overview",
        items: [
          { title: "Total Collection", value: totalCollection },
          { title: "This Month Collection", value: monthCollection },
          { title: "Expected Monthly Rent", value: round2(stays.expectedRent) },
          { title: "Pending Dues", value: round2(stays.pendingDues) },
        ],
      },
      {
        title: "Finance Summary",
        items: [
          { title: "Expenses", value: expenses },
          { title: "Security Deposits", value: round2(stays.security) },
          { title: "Other Income", value: otherIncome },
          { title: "Income", value: netIncome },
        ],
      },
      {
        title: "Occupancy overview",
        items: [
          { title: "Total Beds", value: totalBeds },
          { title: "Available Beds", value: Math.max(0, totalBeds - occupiedBeds) },
          { title: "Occupied Beds", value: occupiedBeds },
          { title: "Total Rooms", value: rooms.length },
          { title: "Active Tenants", value: stays.count },
          { title: "Occupancy Rate", value: occupancyRate },
          { title: "Breakeven", value: breakeven },
        ],
      },
    ],
    propertyCount: scope.ids.length,
  });
});

export default r;
