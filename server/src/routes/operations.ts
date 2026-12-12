import { Router } from "express";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { audit } from "../lib/audit";
import { HttpError } from "../lib/http";

// mergeParams so :businessId from the parent mount is visible to requireRole
export const opsRouter = Router({ mergeParams: true });
opsRouter.use(requireAuth);

const STAFF: Role[] = ["OWNER", "MANAGER", "EMPLOYEE"];
const MGMT: Role[] = ["OWNER", "MANAGER"];
const money = z.coerce.number().nonnegative().max(1e9);
const bad = (p: z.SafeParseError<unknown>) => new HttpError(400, JSON.stringify(p.error.flatten()));
const D = (n: number | string) => new Prisma.Decimal(n);

/* ---------- Simple tenant-scoped resources: categories, suppliers, customers ---------- */
const simple = {
  categories: { model: "category", schema: z.object({ name: z.string().min(1).max(80) }) },
  suppliers: { model: "supplier", schema: z.object({ name: z.string().min(1).max(120), email: z.string().email().optional(), phone: z.string().max(40).optional() }) },
  customers: { model: "customer", schema: z.object({ name: z.string().min(1).max(120), email: z.string().email().optional(), phone: z.string().max(40).optional() }) },
} as const;
for (const [path, { model, schema }] of Object.entries(simple)) {
  const db = (prisma as any)[model];
  opsRouter.get(`/${path}`, requireRole(...STAFF), async (req, res) =>
    res.json(await db.findMany({ where: { businessId: req.businessId }, orderBy: { name: "asc" } })));
  opsRouter.post(`/${path}`, requireRole(...STAFF), async (req, res) => {
    const p = schema.safeParse(req.body); if (!p.success) throw bad(p);
    const row = await db.create({ data: { ...p.data, businessId: req.businessId } });
    await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: model, entityId: row.id });
    res.status(201).json(row);
  });
}

/* ---------- Products & inventory ---------- */
const productSchema = z.object({
  sku: z.string().min(1).max(50), name: z.string().min(1).max(150),
  price: money, cost: money, reorderLevel: z.coerce.number().int().min(0).default(0),
  categoryId: z.string().optional(), supplierId: z.string().optional(),
});

async function assertOwned(model: "category" | "supplier" | "customer", id: string | undefined, businessId: string) {
  if (!id) return;
  const found = await (prisma as any)[model].findFirst({ where: { id, businessId }, select: { id: true } });
  if (!found) throw new HttpError(400, `Invalid ${model}`);
}

opsRouter.get("/products", requireRole(...STAFF), async (req, res) => {
  const low = req.query.lowStock === "true";
  const rows = await prisma.product.findMany({ where: { businessId: req.businessId }, orderBy: { name: "asc" } });
  res.json(low ? rows.filter((p) => p.stock <= p.reorderLevel) : rows);
});

opsRouter.post("/products", requireRole(...MGMT), async (req, res) => {
  const p = productSchema.safeParse(req.body); if (!p.success) throw bad(p);
  await assertOwned("category", p.data.categoryId, req.businessId!);
  await assertOwned("supplier", p.data.supplierId, req.businessId!);
  try {
    const row = await prisma.product.create({ data: { ...p.data, businessId: req.businessId! } });
    await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Product", entityId: row.id });
    res.status(201).json(row);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new HttpError(409, "SKU already exists");
    throw e;
  }
});

opsRouter.patch("/products/:id", requireRole(...MGMT), async (req, res) => {
  const p = productSchema.partial().safeParse(req.body); if (!p.success) throw bad(p);
  const r = await prisma.product.updateMany({ where: { id: req.params.id, businessId: req.businessId }, data: p.data });
  if (!r.count) throw new HttpError(404, "Product not found");
  await audit({ businessId: req.businessId, userId: req.userId, action: "UPDATE", entity: "Product", entityId: req.params.id, meta: p.data });
  res.json({ ok: true });
});

// Manual stock adjustment (signed). Never lets stock go negative.
opsRouter.post("/products/:id/adjust", requireRole(...MGMT), async (req, res) => {
  const p = z.object({ quantity: z.number().int().refine((n) => n !== 0), note: z.string().max(200).optional() }).safeParse(req.body);
  if (!p.success) throw bad(p);
  await prisma.$transaction(async (tx) => {
    const r = await tx.product.updateMany({
      where: { id: req.params.id, businessId: req.businessId, ...(p.data.quantity < 0 ? { stock: { gte: -p.data.quantity } } : {}) },
      data: { stock: { increment: p.data.quantity } } });
    if (!r.count) throw new HttpError(409, "Product not found or insufficient stock");
    await tx.inventoryMovement.create({ data: { businessId: req.businessId!, productId: req.params.id, type: "ADJUSTMENT", quantity: p.data.quantity, note: p.data.note } });
    await audit({ businessId: req.businessId, userId: req.userId, action: "ADJUST_STOCK", entity: "Product", entityId: req.params.id, meta: p.data }, tx);
  });
  res.json({ ok: true });
});

opsRouter.get("/inventory-movements", requireRole(...MGMT), async (req, res) =>
  res.json(await prisma.inventoryMovement.findMany({ where: { businessId: req.businessId }, include: { product: { select: { name: true, sku: true } } }, orderBy: { createdAt: "desc" }, take: 200 })));

/* ---------- Sales: atomic stock deduction ---------- */
const saleSchema = z.object({
  customerId: z.string().optional(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive().max(100000) })).min(1).max(100),
});

opsRouter.post("/sales", requireRole(...STAFF), async (req, res) => {
  const p = saleSchema.safeParse(req.body); if (!p.success) throw bad(p);
  await assertOwned("customer", p.data.customerId, req.businessId!);
  // merge duplicate lines
  const qty = new Map<string, number>();
  for (const i of p.data.items) qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.quantity);

  const sale = await prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({ where: { id: { in: [...qty.keys()] }, businessId: req.businessId } });
    if (products.length !== qty.size) throw new HttpError(400, "One or more products not found");
    let total = D(0);
    const items: Prisma.SaleItemCreateWithoutSaleInput[] = [];
    for (const pr of products) {
      const q = qty.get(pr.id)!;
      // Conditional decrement: atomic check-and-update, safe under concurrent sales (no oversell)
      const r = await tx.product.updateMany({ where: { id: pr.id, stock: { gte: q } }, data: { stock: { decrement: q } } });
      if (!r.count) throw new HttpError(409, `Insufficient stock for ${pr.name}`);
      total = total.add(pr.price.mul(q));
      items.push({ product: { connect: { id: pr.id } }, quantity: q, unitPrice: pr.price, unitCost: pr.cost });
    }
    const s = await tx.sale.create({
      data: { businessId: req.businessId!, customerId: p.data.customerId, createdById: req.userId!, total, items: { create: items } },
      include: { items: true } });
    await tx.inventoryMovement.createMany({ data: products.map((pr) => ({
      businessId: req.businessId!, productId: pr.id, type: "SALE" as const, quantity: -qty.get(pr.id)!, note: `Sale ${s.id}` })) });
    await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Sale", entityId: s.id, meta: { total: total.toString() } }, tx);
    return s;
  });
  res.status(201).json(sale);
});

opsRouter.get("/sales", requireRole(...STAFF), async (req, res) =>
  res.json(await prisma.sale.findMany({ where: { businessId: req.businessId }, include: { items: { include: { product: { select: { name: true } } } }, customer: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 100 })));

/* ---------- Expenses ---------- */
opsRouter.post("/expenses", requireRole(...MGMT), async (req, res) => {
  const p = z.object({ category: z.string().min(1).max(60), description: z.string().max(200).optional(), amount: money.refine((n) => n > 0), incurredAt: z.coerce.date().optional() }).safeParse(req.body);
  if (!p.success) throw bad(p);
  const e = await prisma.expense.create({ data: { ...p.data, businessId: req.businessId! } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Expense", entityId: e.id });
  res.status(201).json(e);
});
opsRouter.get("/expenses", requireRole(...MGMT), async (req, res) =>
  res.json(await prisma.expense.findMany({ where: { businessId: req.businessId }, orderBy: { incurredAt: "desc" }, take: 200 })));

/* ---------- Purchase orders ---------- */
const poSchema = z.object({
  supplierId: z.string(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().positive(), unitCost: money })).min(1).max(100),
});

opsRouter.post("/purchase-orders", requireRole(...MGMT), async (req, res) => {
  const p = poSchema.safeParse(req.body); if (!p.success) throw bad(p);
  await assertOwned("supplier", p.data.supplierId, req.businessId!);
  const ids = [...new Set(p.data.items.map((i) => i.productId))];
  if ((await prisma.product.count({ where: { id: { in: ids }, businessId: req.businessId } })) !== ids.length) throw new HttpError(400, "Invalid product");
  const po = await prisma.purchaseOrder.create({
    data: { businessId: req.businessId!, supplierId: p.data.supplierId, status: "ORDERED", items: { create: p.data.items } }, include: { items: true } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "PurchaseOrder", entityId: po.id });
  res.status(201).json(po);
});

opsRouter.get("/purchase-orders", requireRole(...MGMT), async (req, res) =>
  res.json(await prisma.purchaseOrder.findMany({ where: { businessId: req.businessId }, include: { items: true, supplier: { select: { name: true } } }, orderBy: { createdAt: "desc" } })));

// Receive: flips status exactly once, then adds stock. All-or-nothing.
opsRouter.post("/purchase-orders/:id/receive", requireRole(...MGMT), async (req, res) => {
  await prisma.$transaction(async (tx) => {
    const flipped = await tx.purchaseOrder.updateMany({
      where: { id: req.params.id, businessId: req.businessId, status: { in: ["DRAFT", "ORDERED"] } }, data: { status: "RECEIVED" } });
    if (!flipped.count) throw new HttpError(409, "Order not found or already received/cancelled");
    const items = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: req.params.id } });
    for (const it of items) {
      await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.quantity }, cost: it.unitCost } });
      await tx.inventoryMovement.create({ data: { businessId: req.businessId!, productId: it.productId, type: "PURCHASE", quantity: it.quantity, note: `PO ${req.params.id}` } });
    }
    await audit({ businessId: req.businessId, userId: req.userId, action: "RECEIVE", entity: "PurchaseOrder", entityId: req.params.id }, tx);
  });
  res.json({ ok: true });
});

opsRouter.post("/purchase-orders/:id/cancel", requireRole(...MGMT), async (req, res) => {
  const r = await prisma.purchaseOrder.updateMany({ where: { id: req.params.id, businessId: req.businessId, status: { in: ["DRAFT", "ORDERED"] } }, data: { status: "CANCELLED" } });
  if (!r.count) throw new HttpError(409, "Cannot cancel this order");
  await audit({ businessId: req.businessId, userId: req.userId, action: "CANCEL", entity: "PurchaseOrder", entityId: req.params.id });
  res.json({ ok: true });
});
