import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/db";
/** Tenant isolation + RBAC: the user must be a member of :businessId with one of the allowed roles. */
export const requireRole = (...allowed: Role[]) => async (req: Request, res: Response, next: NextFunction) => {
  const businessId = req.params.businessId;
  const m = await prisma.businessMember.findUnique({
    where: { userId_businessId: { userId: req.userId!, businessId } },
  });
  // 404 (not 403) so other tenants' IDs can't be probed
  if (!m) return res.status(404).json({ error: "Business not found" });
  if (allowed.length && !allowed.includes(m.role)) return res.status(403).json({ error: "Insufficient role" });
  req.role = m.role; req.businessId = businessId;
  next();
};
