import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/rbac";
import { audit } from "../lib/audit";

export const businessRouter = Router();
businessRouter.use(requireAuth);

// Create a business; creator becomes OWNER. Atomic via transaction.
businessRouter.post("/", async (req, res) => {
  const p = z.object({ name: z.string().min(1).max(100), currency: z.string().length(3).default("USD") }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.flatten() });
  const biz = await prisma.$transaction(async (tx) => {
    const b = await tx.business.create({ data: { ...p.data, members: { create: { userId: req.userId!, role: "OWNER" } } } });
    await audit({ businessId: b.id, userId: req.userId, action: "CREATE", entity: "Business", entityId: b.id }, tx);
    return b;
  });
  res.status(201).json(biz);
});

businessRouter.get("/", async (req, res) => {
  const m = await prisma.businessMember.findMany({ where: { userId: req.userId }, include: { business: true } });
  res.json(m.map((x) => ({ ...x.business, role: x.role })));
});

businessRouter.get("/:businessId/members", requireRole("OWNER", "MANAGER"), async (req, res) => {
  res.json(await prisma.businessMember.findMany({ where: { businessId: req.businessId }, include: { user: { select: { id: true, name: true, email: true } } } }));
});

// Owner adds an existing user to the business with a role.
businessRouter.post("/:businessId/members", requireRole("OWNER"), async (req, res) => {
  const p = z.object({ email: z.string().email().toLowerCase(), role: z.enum(["MANAGER", "EMPLOYEE", "INVESTOR"]) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.flatten() });
  const user = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (!user) return res.status(404).json({ error: "User must register first" });
  const m = await prisma.businessMember.upsert({
    where: { userId_businessId: { userId: user.id, businessId: req.businessId! } },
    update: { role: p.data.role }, create: { userId: user.id, businessId: req.businessId!, role: p.data.role } });
  await audit({ businessId: req.businessId, userId: req.userId, action: "UPSERT_MEMBER", entity: "BusinessMember", entityId: m.id, meta: p.data });
  res.status(201).json(m);
});

businessRouter.get("/:businessId/audit-logs", requireRole("OWNER"), async (req, res) => {
  res.json(await prisma.auditLog.findMany({ where: { businessId: req.businessId }, orderBy: { createdAt: "desc" }, take: 100 }));
});
