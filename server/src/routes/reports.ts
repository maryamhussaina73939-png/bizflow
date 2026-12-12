import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { HttpError } from "../lib/http";
import { computePnl } from "../lib/pnl";

export const reportsRouter = Router({ mergeParams: true });
reportsRouter.use(requireAuth, requireRole("OWNER", "MANAGER", "INVESTOR"));

const range = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });

// Profit & Loss = revenue - COGS - expenses - salaries (computed in the database)
reportsRouter.get("/pnl", async (req, res) => {
  const q = range.safeParse(req.query); if (!q.success) throw new HttpError(400, "Invalid date range");
  const r = await computePnl(req.businessId!, q.data.from ?? new Date(0), q.data.to ?? new Date());
  const revenue = Number(r.revenue), cogs = Number(r.cogs), expenses = Number(r.expenses), salaries = Number(r.salaries);
  const grossProfit = revenue - cogs, netProfit = grossProfit - expenses - salaries;
  res.json({ revenue, cogs, grossProfit, expenses, salaries, netProfit, margin: revenue ? Number((netProfit / revenue * 100).toFixed(2)) : 0 });
});

// Monthly revenue vs expenses for the last 12 months (feeds the dashboard chart)
reportsRouter.get("/monthly", async (req, res) => {
  const id = req.businessId!;
  const rows = await prisma.$queryRaw<{ month: string; revenue: string; expenses: string }[]>`
    WITH months AS (SELECT date_trunc('month', now()) - (n || ' month')::interval AS m FROM generate_series(0,11) n)
    SELECT to_char(m.m,'YYYY-MM') AS month,
      COALESCE((SELECT SUM(total) FROM "Sale" WHERE "businessId"=${id} AND date_trunc('month',"createdAt")=m.m),0)::text AS revenue,
      COALESCE((SELECT SUM(amount) FROM "Expense" WHERE "businessId"=${id} AND date_trunc('month',"incurredAt")=m.m),0)::text AS expenses
    FROM months m ORDER BY m.m`;
  res.json(rows.map((r) => ({ month: r.month, revenue: Number(r.revenue), expenses: Number(r.expenses) })));
});

reportsRouter.get("/top-products", async (req, res) => {
  const id = req.businessId!;
  const rows = await prisma.$queryRaw<{ name: string; units: bigint; revenue: string }[]>`
    SELECT p.name, SUM(si.quantity) AS units, SUM(si.quantity * si."unitPrice")::text AS revenue
    FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId" JOIN "Product" p ON p.id = si."productId"
    WHERE s."businessId" = ${id} GROUP BY p.name ORDER BY SUM(si.quantity * si."unitPrice") DESC LIMIT 5`;
  res.json(rows.map((r) => ({ name: r.name, units: Number(r.units), revenue: Number(r.revenue) })));
});
