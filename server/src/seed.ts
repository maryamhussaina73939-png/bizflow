// Demo data: `npm run seed` (add `-- --reset` to wipe and rebuild the demo business).
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { prisma } from "./lib/db";

const DOMAIN = "@demo.bizflow.app";
const PASSWORD = "Demo1234!";
let seedState = 42; // deterministic pseudo-random so the demo looks the same every time
const rand = () => (seedState = (seedState * 1664525 + 1013904223) % 4294967296) / 4294967296;
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
async function chunked<T>(rows: T[], fn: (c: T[]) => Promise<unknown>, size = 1000) { for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size)); }
const ym = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

async function reset() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: DOMAIN } }, select: { id: true } });
  const biz = await prisma.businessMember.findMany({ where: { userId: { in: users.map((u) => u.id) }, role: "OWNER" }, select: { businessId: true } });
  for (const { businessId } of biz) {
    await prisma.$transaction([
      prisma.saleItem.deleteMany({ where: { sale: { businessId } } }), prisma.invoice.deleteMany({ where: { businessId } }), prisma.sale.deleteMany({ where: { businessId } }),
      prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { businessId } } }), prisma.purchaseOrder.deleteMany({ where: { businessId } }),
      prisma.inventoryMovement.deleteMany({ where: { businessId } }), prisma.product.deleteMany({ where: { businessId } }),
      prisma.profitDistribution.deleteMany({ where: { businessId } }), prisma.business.delete({ where: { id: businessId } }),
    ]);
  }
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}

async function main() {
  if (process.argv.includes("--reset")) await reset();
  else if (await prisma.user.findUnique({ where: { email: `owner${DOMAIN}` } })) { console.log("Demo data already exists. Run with --reset to rebuild."); return; }

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const mkUser = (name: string, key: string) => prisma.user.create({ data: { name, email: `${key}${DOMAIN}`, passwordHash, emailVerified: true } });
  const [owner, manager, employee, investorUser] = [await mkUser("Maya Chen", "owner"), await mkUser("Jordan Ellis", "manager"), await mkUser("Sam Okafor", "employee"), await mkUser("Alex Rivera", "investor")];
  const biz = await prisma.business.create({ data: { name: "Sunrise Bakery", currency: "USD", members: { create: [
    { userId: owner.id, role: "OWNER" }, { userId: manager.id, role: "MANAGER" }, { userId: employee.id, role: "EMPLOYEE" }, { userId: investorUser.id, role: "INVESTOR" }] } } });
  const businessId = biz.id;

  const [bread, pastry, drinks] = await Promise.all(["Bread", "Pastry", "Drinks"].map((name) => prisma.category.create({ data: { businessId, name } })));
  const mill = await prisma.supplier.create({ data: { businessId, name: "Golden Mill Flour Co.", email: "orders@goldenmill.example", phone: "+1 555 0142" } });
  const dairy = await prisma.supplier.create({ data: { businessId, name: "Valley Dairy", email: "hello@valleydairy.example" } });
  const customers = await Promise.all(["Harbor Cafe", "Linda Park", "Northside Hotel", "Omar Haddad"].map((name) => prisma.customer.create({ data: { businessId, name } })));

  const catalog = [
    ["BRD-001", "Sourdough Loaf", bread.id, mill.id, 6.5, 2.1, 42, 10], ["BRD-002", "Baguette", bread.id, mill.id, 2.8, 0.8, 8, 12],
    ["PST-001", "Butter Croissant", pastry.id, dairy.id, 3.2, 0.95, 60, 15], ["PST-002", "Pain au Chocolat", pastry.id, dairy.id, 3.8, 1.15, 38, 15],
    ["PST-003", "Cinnamon Roll", pastry.id, dairy.id, 4.2, 1.3, 25, 10], ["PST-004", "Blueberry Muffin", pastry.id, dairy.id, 3.5, 1.05, 0, 10],
    ["DRK-001", "Espresso", drinks.id, null, 2.5, 0.6, 200, 50], ["DRK-002", "Flat White", drinks.id, null, 3.9, 1.0, 150, 50],
  ] as const;
  const products = [];
  for (const [sku, name, categoryId, supplierId, price, cost, stock, reorderLevel] of catalog) {
    const p = await prisma.product.create({ data: { businessId, sku, name, categoryId, supplierId, price, cost, stock, reorderLevel } });
    if (stock) await prisma.inventoryMovement.create({ data: { businessId, productId: p.id, type: "ADJUSTMENT", quantity: stock, note: "Opening stock" } });
    products.push(p);
  }

  // ~6 months of sales, growing over time (bulk inserts)
  const now = new Date(); const sales: Record<string, unknown>[] = []; const items: Record<string, unknown>[] = []; const saleDates: { id: string; at: Date; total: number }[] = [];
  for (let m = 5; m >= 0; m--) {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
    const maxDay = m === 0 ? now.getUTCDate() : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
    const count = Math.round((260 + (5 - m) * 25) * (maxDay / (m === 0 ? 28 : maxDay)));
    for (let i = 0; i < count; i++) {
      let at = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), int(1, maxDay), int(8, 18), int(0, 59)));
      if (at > now) at = now;
      const id = randomUUID(); let total = 0;
      for (const p of [...products].sort(() => rand() - 0.5).slice(0, int(2, 4))) {
        const quantity = int(1, 4); total += quantity * Number(p.price);
        items.push({ id: randomUUID(), saleId: id, productId: p.id, quantity, unitPrice: p.price, unitCost: p.cost });
      }
      sales.push({ id, businessId, customerId: rand() < 0.3 ? customers[int(0, customers.length - 1)].id : null, createdById: employee.id, total: total.toFixed(2), createdAt: at });
      saleDates.push({ id, at, total });
    }
  }
  await chunked(sales, (c) => prisma.sale.createMany({ data: c as never })); await chunked(items, (c) => prisma.saleItem.createMany({ data: c as never }));

  // expenses and payroll
  const expenses = []; const employees = await Promise.all([["Maya Okoro", "Head Baker", 1700], ["Daniel Reyes", "Barista", 1400], ["Sofia Marin", "Cashier", 1200]].map(([name, position, monthlySalary]) => prisma.employee.create({ data: { businessId, name: name as string, position: position as string, monthlySalary: monthlySalary as number } })));
  const salaries = [];
  for (let m = 5; m >= 0; m--) {
    const d = (day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, day, 10));
    for (const [category, amount, day] of [["Rent", 1100, 1], ["Utilities", int(240, 320), 5], ["Marketing", int(150, 300), 10], ["Supplies", int(300, 420), 12]] as const)
      if (d(day) <= now) expenses.push({ businessId, category, amount, incurredAt: d(day), description: category === "Rent" ? "Monthly shop rent" : null });
    if (m > 0) for (const e of employees) salaries.push({ employeeId: e.id, amount: e.monthlySalary, period: ym(d(1)), paidAt: d(28) }); // current month left unpaid so you can try "Run payroll"
  }
  await prisma.expense.createMany({ data: expenses }); await prisma.salary.createMany({ data: salaries });

  // investors (last month left undistributed so you can try "Distribute profit")
  const invAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6, 1));
  for (const [name, email, amount] of [["Alex Rivera", investorUser.email, 20000], ["Priya Nair", null, 15000], ["Tom Becker", null, 10000]] as const) {
    const inv = await prisma.investor.create({ data: { businessId, name, email } });
    await prisma.investment.create({ data: { investorId: inv.id, amount, investedAt: invAt } });
  }

  // purchase orders and invoices
  const ago = (days: number) => new Date(Date.now() - days * 864e5);
  await prisma.purchaseOrder.create({ data: { businessId, supplierId: mill.id, status: "RECEIVED", createdAt: ago(21), items: { create: [{ productId: products[0].id, quantity: 40, unitCost: 2.1 }, { productId: products[1].id, quantity: 60, unitCost: 0.8 }] } } });
  await prisma.purchaseOrder.create({ data: { businessId, supplierId: dairy.id, status: "ORDERED", createdAt: ago(2), items: { create: [{ productId: products[5].id, quantity: 50, unitCost: 1.05 }] } } });
  const recent = [...saleDates].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 3);
  await prisma.invoice.createMany({ data: recent.map((s, i) => ({ businessId, saleId: s.id, number: `INV-${String(i + 1).padStart(5, "0")}`, status: (["PAID", "SENT", "DRAFT"] as const)[i], total: s.total.toFixed(2), issuedAt: s.at, dueAt: new Date(s.at.getTime() + 14 * 864e5) })) });
  await prisma.auditLog.createMany({ data: [
    { businessId, userId: owner.id, action: "CREATE", entity: "Business", entityId: businessId }, { businessId, userId: owner.id, action: "UPSERT_MEMBER", entity: "BusinessMember" },
    { businessId, userId: manager.id, action: "RECEIVE", entity: "PurchaseOrder" }, { businessId, userId: employee.id, action: "CREATE", entity: "Sale" }] });
  await prisma.notification.create({ data: { userId: owner.id, message: "Welcome to BizFlow! This demo has 6 months of sample data." } });

  console.log(`\nSeeded "Sunrise Bakery": ${sales.length} sales, ${expenses.length} expenses, ${employees.length} employees.\nAll demo accounts use password: ${PASSWORD}`);
  for (const k of ["owner", "manager", "employee", "investor"]) console.log(`  ${k}${DOMAIN}`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
