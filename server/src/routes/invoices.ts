import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { audit } from "../lib/audit";
import { HttpError } from "../lib/http";
import { renderInvoicePdf } from "../lib/invoicePdf";

export const invoiceRouter = Router({ mergeParams: true });
invoiceRouter.use(requireAuth);

const STAFF = ["OWNER", "MANAGER", "EMPLOYEE"] as const;
const MGMT = ["OWNER", "MANAGER"] as const;

// Create an invoice for a sale (one per sale). Invoice numbers are sequential per business;
// the unique (businessId, number) constraint + retry keeps numbers gap-free-ish under concurrency.
invoiceRouter.post("/sales/:saleId/invoice", requireRole(...STAFF), async (req, res) => {
  const p = z.object({ dueInDays: z.number().int().min(0).max(365).default(14) }).safeParse(req.body ?? {});
  if (!p.success) throw new HttpError(400, "Invalid due days");
  const sale = await prisma.sale.findFirst({ where: { id: req.params.saleId, businessId: req.businessId } });
  if (!sale) throw new HttpError(404, "Sale not found");
  if (await prisma.invoice.findUnique({ where: { saleId: sale.id } })) throw new HttpError(409, "Sale already invoiced");

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const inv = await prisma.$transaction(async (tx) => {
        const n = (await tx.invoice.count({ where: { businessId: req.businessId } })) + 1 + attempt;
        const created = await tx.invoice.create({ data: {
          businessId: req.businessId!, saleId: sale.id, customerId: sale.customerId, total: sale.total,
          number: `INV-${String(n).padStart(5, "0")}`, dueAt: new Date(Date.now() + p.data.dueInDays * 864e5) } });
        await audit({ businessId: req.businessId, userId: req.userId, action: "CREATE", entity: "Invoice", entityId: created.id }, tx);
        return created;
      });
      return res.status(201).json(inv);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        if (await prisma.invoice.findUnique({ where: { saleId: sale.id } })) throw new HttpError(409, "Sale already invoiced");
        continue; // number collision, retry
      }
      throw e;
    }
  }
  throw new HttpError(503, "Could not allocate invoice number, please retry");
});

invoiceRouter.get("/invoices", requireRole(...STAFF), async (req, res) =>
  res.json(await prisma.invoice.findMany({ where: { businessId: req.businessId },
    include: { customer: { select: { name: true } } }, orderBy: { issuedAt: "desc" }, take: 200 })));

// Allowed status transitions; PAID and VOID are final
const NEXT: Record<string, string[]> = { DRAFT: ["SENT", "PAID", "VOID"], SENT: ["PAID", "VOID"] };
invoiceRouter.patch("/invoices/:id/status", requireRole(...MGMT), async (req, res) => {
  const p = z.object({ status: z.enum(["SENT", "PAID", "VOID"]) }).safeParse(req.body);
  if (!p.success) throw new HttpError(400, "Invalid status");
  const from = Object.keys(NEXT).filter((s) => NEXT[s].includes(p.data.status)) as ("DRAFT" | "SENT")[];
  const r = await prisma.invoice.updateMany({ where: { id: req.params.id, businessId: req.businessId, status: { in: from } }, data: { status: p.data.status } });
  if (!r.count) throw new HttpError(409, "Invoice not found or status change not allowed");
  await audit({ businessId: req.businessId, userId: req.userId, action: "INVOICE_STATUS", entity: "Invoice", entityId: req.params.id, meta: { status: p.data.status } });
  res.json({ ok: true });
});

invoiceRouter.get("/invoices/:id/pdf", requireRole(...STAFF), async (req, res) => {
  const inv = await prisma.invoice.findFirst({ where: { id: req.params.id, businessId: req.businessId },
    include: { business: true, customer: true, sale: { include: { items: { include: { product: { select: { name: true, sku: true } } } } } } } });
  if (!inv) throw new HttpError(404, "Invoice not found");
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${inv.number}.pdf"`);
  renderInvoicePdf({
    number: inv.number, status: inv.status, issuedAt: inv.issuedAt, dueAt: inv.dueAt, currency: inv.business.currency,
    business: inv.business, customer: inv.customer,
    lines: (inv.sale?.items ?? []).map((i) => ({ name: i.product.name, sku: i.product.sku, quantity: i.quantity,
      unitPrice: i.unitPrice.toFixed(2), lineTotal: i.unitPrice.mul(i.quantity).toFixed(2) })),
    total: inv.total.toFixed(2),
  }, res);
});
