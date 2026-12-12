import "dotenv/config"; // load server/.env in local dev
import { z } from "zod";
export const env = z.object({
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(16),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.string().default("development"),
  // "true" = new accounts are verified instantly (use when no email provider is configured)
  // Real email (e.g. Gmail app password). Leave empty to just print links in the server console.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().default("587"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  AUTO_VERIFY: z.string().default("false"),
}).parse(process.env);
