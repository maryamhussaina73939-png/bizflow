import { Prisma } from "@prisma/client";
import { prisma } from "./db";
type Client = Prisma.TransactionClient | typeof prisma;
export function audit(
  a: { businessId?: string; userId?: string; action: string; entity: string; entityId?: string; meta?: Prisma.InputJsonValue },
  tx: Client = prisma,
) {
  return tx.auditLog.create({ data: a });
}
