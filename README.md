# BizFlow: SME Business Management SaaS

A multi-tenant platform where small businesses run **sales, inventory, expenses, payroll, investors and invoices** in one place, with live profit & loss and role-based access.

> **Live demo:** _add your Vercel URL_ · **API docs:** _your-api_`/api/docs`
> Demo logins (password `Demo1234!`): `owner@` · `manager@` · `employee@` · `investor@` + `demo.bizflow.app`

<!-- Add 2-3 screenshots or a short GIF of the dashboard and POS here. -->

## Features
- **Auth:** registration with real email verification (SMTP), forgot/reset password (hashed, single-use, 1-hour tokens), bcrypt, httpOnly-cookie JWT sessions, rate-limited login.
- **Multi-tenant:** one user can belong to many businesses with a different role in each.
- **RBAC:** Owner / Manager / Employee / Investor, enforced in the API (and mirrored in the UI).
- **Sales (POS), products, inventory movements, purchase orders, suppliers, customers.**
- **Finance:** expenses, employees and monthly payroll, investor capital, profit distribution.
- **Reports:** automated P&L (revenue − COGS − expenses − salaries), 12-month trend, top products.
- **Invoices:** sequential numbering, status workflow, **PDF export**.
- **Audit log** of every important action, plus real-time **notifications** (Socket.IO).

## Tech
| Layer | Choice |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Motion, TanStack Query, Recharts |
| Backend | Node.js, Express, Zod validation, Socket.IO, PDFKit |
| Database | PostgreSQL 16 + Prisma ORM |
| Quality | Vitest + Supertest (integration), Playwright (E2E), GitHub Actions CI |
| Infra | Docker / Docker Compose, Neon + Render + Vercel |

## Architecture
```mermaid
flowchart LR
  B[Browser · React SPA] -->|REST + cookie| A[Express API]
  B <-.->|Socket.IO| A
  A --> M{{auth → requireRole<br/>tenant check}}
  M --> R[Route modules<br/>sales · inventory · finance · invoices · reports]
  R --> P[(PostgreSQL via Prisma)]
```
A modular monolith: one deployable API, one module per domain.

## Engineering decisions (the interesting parts)
- **Tenant isolation:** shared schema, every business-owned row carries `businessId`. The `requireRole` middleware checks membership on every `/businesses/:id/*` route and answers **404** to non-members, so IDs of other tenants can't be probed.
- **No overselling:** a sale decrements stock with a conditional `UPDATE … WHERE stock >= qty` inside one transaction. Two concurrent sales for the last units: exactly one wins, the other gets `409`. (Covered by an integration test.)
- **Money:** `Decimal(12,2)` end to end, never floats. Sale items snapshot price and cost, so historical profit never changes when prices do.
- **Idempotent finance operations:** a purchase order can be received once; payroll is one payment per employee per month; a month's profit can be distributed once. Each is enforced by guarded updates or **database unique constraints**, not just application checks.
- **Profit distribution:** net profit for the month is computed in SQL and split pro-rata by invested capital with exact decimal math, rounding down to cents and giving leftover cents to the largest investor, so shares always sum to the pool.
- **Audit logs** are written in the same transaction as the change they describe. Realtime notifications are emitted only *after* commit.
- **Privacy:** salaries and distributions are owner-only; investors can see only their own records.

## Run locally
```bash
docker compose up -d db                 # Postgres on :5432

cd server
npm install
cp .env.example .env
npx prisma migrate dev --name init      # creates + applies migrations (commit prisma/migrations!)
npm run seed                            # optional: 6 months of demo data
npm run dev                             # API on :4000 · docs at /api/docs

cd ../client
npm install && npm run dev              # http://localhost:5173
```
Verification emails are printed in the API terminal in dev. The seeded accounts are already verified.

**Everything in Docker:** `docker compose --profile full up --build` → http://localhost:8080

## Tests
```bash
cd server && npm test                   # needs the database from above
cd e2e && npm install && npx playwright install chromium && npx playwright test   # needs a seeded database
```
The integration tests cover auth gating, tenant isolation, role enforcement, concurrent-sale safety, single-receive purchase orders and exact profit distribution. CI runs everything on every push (`.github/workflows/ci.yml`).

## Deploy
See **[DEPLOYMENT.md](DEPLOYMENT.md)** (Neon + Render + Vercel, all free tiers).

## Project structure
```
server/  prisma/schema.prisma · src/{routes,middleware,lib} · tests/
client/  src/{pages,components,lib}
e2e/     Playwright specs
```

## Roadmap
Redis caching for reports · S3 storage for invoice logos · email via Resend · CSV export · AI insights (e.g. cash-flow summaries, low-stock reorder suggestions).

## License
MIT
