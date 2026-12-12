import "express-async-errors";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./env";
import { authRouter } from "./routes/auth";
import { businessRouter } from "./routes/businesses";
import { opsRouter } from "./routes/operations";
import { financeRouter } from "./routes/finance";
import { invoiceRouter } from "./routes/invoices";
import { notificationRouter } from "./routes/notifications";
import { reportsRouter } from "./routes/reports";
import { HttpError } from "./lib/http";
import swaggerUi from "swagger-ui-express";
import rateLimit from "express-rate-limit";
import { buildSpec } from "./openapi";

export const app = express();
app.set("trust proxy", 1); // behind Render/Vercel proxies
const spec = buildSpec();
app.get("/api/openapi.json", (_req, res) => res.json(spec));
app.use("/api/docs", helmet({ contentSecurityPolicy: false }), swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: "BizFlow API" }));
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
if (env.NODE_ENV !== "test") // brute-force protection on credential endpoints
  app.use(["/api/auth/login", "/api/auth/register", "/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/resend-verification"], rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: "Too many attempts, try again later" } }));
app.use("/api/auth", authRouter);
app.use("/api/businesses", businessRouter);
app.use("/api/businesses/:businessId", opsRouter);
app.use("/api/businesses/:businessId", financeRouter);
app.use("/api/businesses/:businessId", invoiceRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/businesses/:businessId/reports", reportsRouter);
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(err); res.status(500).json({ error: "Internal server error" });
});
