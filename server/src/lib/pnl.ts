import { prisma } from "./db";

export function monthRange(period: string) {
  const [y, m] = period.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1)), to: new Date(Date.UTC(y, m, 1) - 1) };
}

/** Profit & Loss computed in SQL. Values are returned as strings to keep decimal precision. */
export async function computePnl(businessId: string, from: Date, to: Date) {
  const [sales] = await prisma.$queryRaw<{ revenue: string; cogs: string }[]>`
    SELECT COALESCE(SUM(si.quantity * si."unitPrice"),0)::text AS revenue,
           COALESCE(SUM(si.quantity * si."unitCost"),0)::text AS cogs
    FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
    WHERE s."businessId" = ${businessId} AND s."createdAt" BETWEEN ${from} AND ${to}`;
  const [exp] = await prisma.$queryRaw<{ total: string }[]>`
    SELECT COALESCE(SUM(amount),0)::text AS total FROM "Expense"
    WHERE "businessId" = ${businessId} AND "incurredAt" BETWEEN ${from} AND ${to}`;
  const [sal] = await prisma.$queryRaw<{ total: string }[]>`
    SELECT COALESCE(SUM(sa.amount),0)::text AS total FROM "Salary" sa JOIN "Employee" e ON e.id = sa."employeeId"
    WHERE e."businessId" = ${businessId} AND sa."paidAt" BETWEEN ${from} AND ${to}`;
  return { revenue: sales.revenue, cogs: sales.cogs, expenses: exp.total, salaries: sal.total };
}
