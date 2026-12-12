import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { audit } from "../lib/audit";
import { HttpError } from "../lib/http";
import { computePnl, monthRange } from "../lib/pnl";
import { emitToUser } from "../lib/realtime";

export const financeRouter = Router({ mergeParams: true });
financeRouter.use(requireAuth);

const money = z.coerce.number().positive().max(1e9);
const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");
const bad = (p: z.SafeParseError<unknown>) => new HttpError(400, JSON.stringify(p.error.flatten()));
const isDup = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const D = (n: number | string) => new Prisma.Decimal(n);

/* ---------- Employees (salary data is owner-only) ---------- */
const employeeSchema = z.object({ name: z.string().min(1).max(120), position: z.string().min(1).max(80), monthlySalary: money });

financeRouter.get("/employees", requireRole("OWNER"), async (req, res) =>
  res.json(await prisma.employee.findMany({ where: { businessId: req.businessId }, orderBy: { name: "asc" } })));

financeRouter.post("/employees", requireRole("OWNER"), async (req, res) => {
  const p = employeeSchema.safeParse(req.body); if (!p.success) throw bad(p);
  const e = await prisma.employee.create({ data: { ...p.data, businessId: req.businessId! } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Employee", entityId: e.id });
  res.status(201).json(e);
});

financeRouter.patch("/employees/:id", requireRole("OWNER"), async (req, res) => {
  const p = employeeSchema.partial().extend({ active: z.boolean().optional() }).safeParse(req.body); if (!p.success) throw bad(p);
  const r = await prisma.employee.updateMany({ where: { id: req.params.id, businessId: req.businessId }, data: p.data });
  if (!r.count) throw new HttpError(404, "Employee not found");
  await audit({ businessId: req.businessId, userId: req.userId, action: "UPDATE", entity: "Employee", entityId: req.params.id, meta: p.data });
  res.json({ ok: true });
});

// Pay one employee for a month (one payment per employee per month, enforced by a DB unique constraint)
financeRouter.post("/employees/:id/pay", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ period, amount: money.optional() }).safeParse(req.body); if (!p.success) throw bad(p);
  const emp = await prisma.employee.findFirst({ where: { id: req.params.id, businessId: req.businessId, active: true } });
  if (!emp) throw new HttpError(404, "Active employee not found");
  try {
    const s = await prisma.salary.create({ data: { employeeId: emp.id, period: p.data.period, amount: p.data.amount ?? emp.monthlySalary } });
    await audit({ businessId: req.businessId, userId: req.userId, action: "PAY_SALARY", entity: "Salary", entityId: s.id, meta: { period: p.data.period } });
    res.status(201).json(s);
  } catch (e) { if (isDup(e)) throw new HttpError(409, "Already paid for this period"); throw e; }
});

// Run payroll for all active employees; employees already paid for the period are skipped
financeRouter.post("/payroll/run", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ period }).safeParse(req.body); if (!p.success) throw bad(p);
  const result = await prisma.$transaction(async (tx) => {
    const emps = await tx.employee.findMany({ where: { businessId: req.businessId, active: true } });
    const r = await tx.salary.createMany({ data: emps.map((e) => ({ employeeId: e.id, period: p.data.period, amount: e.monthlySalary })), skipDuplicates: true });
    await audit({ businessId: req.businessId, userId: req.userId, action: "RUN_PAYROLL", entity: "Salary", meta: { period: p.data.period, paid: r.count } }, tx);
    return { paid: r.count, skipped: emps.length - r.count };
  });
  res.json(result);
});

financeRouter.get("/salaries", requireRole("OWNER"), async (req, res) => {
  const q = z.object({ period: period.optional() }).safeParse(req.query); if (!q.success) throw bad(q);
  res.json(await prisma.salary.findMany({
    where: { employee: { businessId: req.businessId }, ...(q.data.period ? { period: q.data.period } : {}) },
    include: { employee: { select: { name: true, position: true } } }, orderBy: { paidAt: "desc" }, take: 300 }));
});

/* ---------- Investors & investments ---------- */
financeRouter.post("/investors", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ name: z.string().min(1).max(120), email: z.string().email().toLowerCase().optional() }).safeParse(req.body);
  if (!p.success) throw bad(p);
  const i = await prisma.investor.create({ data: { ...p.data, businessId: req.businessId! } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Investor", entityId: i.id });
  res.status(201).json(i);
});

financeRouter.get("/investors", requireRole("OWNER", "MANAGER"), async (req, res) => {
  const rows = await prisma.investor.findMany({ where: { businessId: req.businessId }, include: { investments: true } });
  const totals = rows.map((r) => ({ ...r, invested: r.investments.reduce((a, i) => a.add(i.amount), D(0)) }));
  const capital = totals.reduce((a, r) => a.add(r.invested), D(0));
  res.json(totals.map((r) => ({
    id: r.id, name: r.name, email: r.email, invested: r.invested.toFixed(2),
    ownershipPct: capital.isZero() ? "0.00" : r.invested.div(capital).mul(100).toFixed(2) })));
});

financeRouter.post("/investors/:id/investments", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ amount: money, investedAt: z.coerce.date().optional() }).safeParse(req.body); if (!p.success) throw bad(p);
  const inv = await prisma.investor.findFirst({ where: { id: req.params.id, businessId: req.businessId } });
  if (!inv) throw new HttpError(404, "Investor not found");
  const row = await prisma.investment.create({ data: { investorId: inv.id, ...p.data } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "INVEST", entity: "Investment", entityId: row.id, meta: { amount: p.data.amount } });
  res.status(201).json(row);
});

/* ---------- Profit distribution ---------- */
// Splits (net profit for the month x percent) among investors in proportion to invested capital.
// Rounds down to cents and gives the leftover cents to the largest investor, so shares always sum exactly.
// The unique (business, investor, period) constraint makes a period impossible to distribute twice.
financeRouter.post("/distributions", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ period, percent: z.number().int().min(1).max(100).default(100) }).safeParse(req.body); if (!p.success) throw bad(p);
  const { from, to } = monthRange(p.data.period);

  const notified: { userId: string; message: string }[] = [];
  const out = await prisma.$transaction(async (tx) => {
    const pnl = await computePnl(req.businessId!, from, to);
    const net = D(pnl.revenue).sub(pnl.cogs).sub(pnl.expenses).sub(pnl.salaries);
    if (net.lte(0)) throw new HttpError(400, `No profit to distribute for ${p.data.period}`);
    const pool = net.mul(p.data.percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);

    const investors = await tx.investor.findMany({ where: { businessId: req.businessId }, include: { investments: true } });
    const stakes = investors.map((i) => ({ i, stake: i.investments.reduce((a, x) => a.add(x.amount), D(0)) })).filter((s) => s.stake.gt(0));
    if (!stakes.length) throw new HttpError(400, "No investor capital recorded");
    const capital = stakes.reduce((a, s) => a.add(s.stake), D(0));

    const shares = stakes.map((s) => ({ ...s, amount: pool.mul(s.stake).div(capital).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN) }));
    const leftover = pool.sub(shares.reduce((a, s) => a.add(s.amount), D(0)));
    shares.sort((a, b) => b.stake.cmp(a.stake));
    shares[0].amount = shares[0].amount.add(leftover);

    try {
      await tx.profitDistribution.createMany({ data: shares.map((s) => ({ businessId: req.businessId!, investorId: s.i.id, period: p.data.period, amount: s.amount })) });
    } catch (e) { if (isDup(e)) throw new HttpError(409, `${p.data.period} was already distributed`); throw e; }

    // Notify investors who have a BizFlow account (matched by email)
    const emails = shares.map((s) => s.i.email).filter((e): e is string => !!e);
    const users = await tx.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true } });
    const notes = users.map((u) => {
      const s = shares.find((x) => x.i.email === u.email)!;
      return { userId: u.id, message: `Profit distribution for ${p.data.period}: ${s.amount.toFixed(2)}` };
    });
    await tx.notification.createMany({ data: notes });
    notified.push(...notes);
    await audit({ businessId: req.businessId, userId: req.userId, action: "DISTRIBUTE_PROFIT", entity: "ProfitDistribution", meta: { period: p.data.period, pool: pool.toFixed(2), percent: p.data.percent } }, tx);
    return { period: p.data.period, netProfit: net.toFixed(2), distributed: pool.toFixed(2),
      shares: shares.map((s) => ({ investor: s.i.name, amount: s.amount.toFixed(2) })) };
  });
  for (const n of notified) emitToUser(n.userId, "notification", { message: n.message }); // after commit
  res.status(201).json(out);
});

financeRouter.get("/distributions", requireRole("OWNER"), async (req, res) =>
  res.json(await prisma.profitDistribution.findMany({ where: { businessId: req.businessId }, include: { investor: { select: { name: true } } }, orderBy: { createdAt: "desc" } })));

// Investor self-service view: only their own records (matched by account email)
financeRouter.get("/my-investments", requireRole("INVESTOR"), async (req, res) => {
  const me = await prisma.user.findUnique({ where: { id: req.userId }, select: { email: true } });
  const rows = await prisma.investor.findMany({ where: { businessId: req.businessId, email: me!.email },
    include: { investments: true, distributions: { orderBy: { createdAt: "desc" } } } });
  res.json(rows);
});
