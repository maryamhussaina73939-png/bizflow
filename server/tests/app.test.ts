import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
describe("API basics", () => {
  it("health", async () => { expect((await request(app).get("/api/health")).body.status).toBe("ok"); });
  it("rejects bad registration", async () => { expect((await request(app).post("/api/auth/register").send({ email: "x" })).status).toBe(400); });
  it("blocks unauthenticated business access", async () => { expect((await request(app).get("/api/businesses")).status).toBe(401); });
});
describe("tenant routes require auth", () => {
  for (const p of ["products", "sales", "expenses", "purchase-orders", "reports/pnl"])
    it(p, async () => { expect((await request(app).get(`/api/businesses/x/${p}`)).status).toBe(401); });
});
describe("finance routes require auth", () => {
  for (const p of ["employees", "salaries", "investors", "distributions", "my-investments"])
    it(p, async () => { expect((await request(app).get(`/api/businesses/x/${p}`)).status).toBe(401); });
});
describe("invoice & notification routes require auth", () => {
  it("invoices", async () => { expect((await request(app).get("/api/businesses/x/invoices")).status).toBe(401); });
  it("invoice pdf", async () => { expect((await request(app).get("/api/businesses/x/invoices/y/pdf")).status).toBe(401); });
  it("notifications", async () => { expect((await request(app).get("/api/notifications")).status).toBe(401); });
});
