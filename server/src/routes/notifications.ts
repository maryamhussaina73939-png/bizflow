import { Router } from "express";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/auth";
import { HttpError } from "../lib/http";

export const notificationRouter = Router();
notificationRouter.use(requireAuth);

notificationRouter.get("/", async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.userId }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.notification.count({ where: { userId: req.userId, read: false } }),
  ]);
  res.json({ unread, items });
});

notificationRouter.post("/read-all", async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.userId, read: false }, data: { read: true } });
  res.json({ ok: true });
});

notificationRouter.post("/:id/read", async (req, res) => {
  const r = await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.userId }, data: { read: true } });
  if (!r.count) throw new HttpError(404, "Notification not found");
  res.json({ ok: true });
});
