import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
declare global { namespace Express { interface Request { userId?: string; role?: string; businessId?: string } } }
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: "Not authenticated" });
  try {
    req.userId = (jwt.verify(token, env.JWT_SECRET) as { sub: string }).sub;
    next();
  } catch { res.status(401).json({ error: "Invalid session" }); }
}
