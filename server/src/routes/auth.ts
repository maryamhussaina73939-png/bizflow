import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../lib/db";
import { env } from "../env";
import { requireAuth } from "../middleware/auth";
import { mailConfigured, sendPasswordResetEmail, sendVerificationEmail } from "../lib/mail";
import { audit } from "../lib/audit";

export const authRouter = Router();
const email = z.string().email().toLowerCase();
const password = z.string().min(8).max(100);
const creds = z.object({ email, password });
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const newToken = () => crypto.randomBytes(32).toString("hex");
const prod = env.NODE_ENV === "production";
// Same attributes must be used to set and clear the cookie, otherwise browsers keep it (breaks logout in production)
const cookieOpts = { httpOnly: true, sameSite: (prod ? "none" : "lax") as "none" | "lax", secure: prod, path: "/" };

authRouter.post("/register", async (req, res) => {
  const p = creds.extend({ name: z.string().min(1).max(80) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: p.error.flatten() });
  if (await prisma.user.findUnique({ where: { email: p.data.email } })) return res.status(409).json({ error: "Email already registered" });
  // With no email provider configured, AUTO_VERIFY=true lets people sign up instantly (demo mode)
  const auto = env.AUTO_VERIFY === "true" && !mailConfigured;
  const token = auto ? null : newToken();
  const user = await prisma.user.create({ data: {
    email: p.data.email, name: p.data.name, passwordHash: await bcrypt.hash(p.data.password, 12), emailVerified: auto,
    verifyToken: token, verifyExpires: token ? new Date(Date.now() + 24 * 3600e3) : null } });
  if (token) await sendVerificationEmail(user.email, token);
  await audit({ userId: user.id, action: "REGISTER", entity: "User", entityId: user.id });
  res.status(201).json({ verified: auto, message: auto ? "Account created. You can sign in now." : "Registered. Check your email to verify." });
});

authRouter.post("/verify", async (req, res) => {
  const p = z.object({ token: z.string() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Token required" });
  const u = await prisma.user.findUnique({ where: { verifyToken: p.data.token } });
  if (!u || !u.verifyExpires || u.verifyExpires < new Date()) return res.status(400).json({ error: "Invalid or expired token" });
  await prisma.user.update({ where: { id: u.id }, data: { emailVerified: true, verifyToken: null, verifyExpires: null } });
  res.json({ message: "Email verified" });
});

// Same answer whether or not the account exists, so this can't be used to discover who has an account
authRouter.post("/resend-verification", async (req, res) => {
  const p = z.object({ email }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Enter a valid email" });
  const u = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (u && !u.emailVerified) {
    const token = newToken();
    await prisma.user.update({ where: { id: u.id }, data: { verifyToken: token, verifyExpires: new Date(Date.now() + 24 * 3600e3) } });
    await sendVerificationEmail(u.email, token);
  }
  res.json({ message: "If that account needs verification, a new link is on its way." });
});

authRouter.post("/forgot-password", async (req, res) => {
  const p = z.object({ email }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Enter a valid email" });
  const u = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (u) {
    const token = newToken();
    // only a hash is stored, so a database leak can't be used to reset passwords
    await prisma.user.update({ where: { id: u.id }, data: { resetToken: sha(token), resetExpires: new Date(Date.now() + 3600e3) } });
    await sendPasswordResetEmail(u.email, token);
    await audit({ userId: u.id, action: "PASSWORD_RESET_REQUESTED", entity: "User", entityId: u.id });
  }
  res.json({ message: "If an account exists for that email, a reset link is on its way." });
});

authRouter.post("/reset-password", async (req, res) => {
  const p = z.object({ token: z.string().min(10), password }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Password must be at least 8 characters" });
  const u = await prisma.user.findUnique({ where: { resetToken: sha(p.data.token) } });
  if (!u || !u.resetExpires || u.resetExpires < new Date()) return res.status(400).json({ error: "This reset link is invalid or has expired" });
  await prisma.user.update({ where: { id: u.id }, data: {
    passwordHash: await bcrypt.hash(p.data.password, 12), resetToken: null, resetExpires: null,
    emailVerified: true, verifyToken: null, verifyExpires: null } }); // clicking the emailed link also proves the inbox is theirs
  await audit({ userId: u.id, action: "PASSWORD_RESET", entity: "User", entityId: u.id });
  res.json({ message: "Password updated. You can sign in now." });
});

authRouter.post("/login", async (req, res) => {
  const p = creds.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Invalid credentials" });
  const u = await prisma.user.findUnique({ where: { email: p.data.email } });
  if (!u || !(await bcrypt.compare(p.data.password, u.passwordHash))) return res.status(401).json({ error: "Invalid credentials" });
  if (!u.emailVerified) return res.status(403).json({ error: "Please verify your email first" });
  res.cookie("token", jwt.sign({ sub: u.id }, env.JWT_SECRET, { expiresIn: "7d" }), { ...cookieOpts, maxAge: 7 * 24 * 3600e3 });
  res.json({ id: u.id, email: u.email, name: u.name });
});

authRouter.post("/logout", (_req, res) => { res.clearCookie("token", cookieOpts); res.json({ ok: true }); });

authRouter.get("/me", requireAuth, async (req, res) => {
  const u = await prisma.user.findUnique({ where: { id: req.userId }, select: { id: true, email: true, name: true,
    memberships: { select: { role: true, business: { select: { id: true, name: true, currency: true } } } } } });
  res.json(u);
});
