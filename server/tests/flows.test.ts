// Integration tests: need a real Postgres (DATABASE_URL). They exercise the business rules interviewers ask about.
import crypto from "crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/lib/db";

type Agent = ReturnType<typeof request.agent>;
const PW = "password123";

async function signup(tag: string) {
  const email = `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.dev`;
  await request(app).post("/api/auth/register").send({ name: tag, email, password: PW }).expect(201);
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  await request(app).post("/api/auth/verify").send({ token: u.verifyToken }).expect(200);
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send({ email, password: PW }).expect(200);
  return { agent, email };
}
async function workspace() {
  const owner = await signup("owner");
  const biz = (await owner.agent.post("/api/businesses").send({ name: "Test Co" }).expect(201)).body.id as string;
  const member = async (tag: string, role: string) => {
    const u = await signup(tag);
    await owner.agent.post(`/api/businesses/${biz}/members`).send({ email: u.email, role }).expect(201);
    return u;
  };
  return { owner, biz, member, url: (p: string) => `/api/businesses/${biz}${p}` };
}
async function product(a: Agent, base: string, sku: string, price = 10, cost = 4, stock = 0) {
  const id = (await a.post(`${base}/products`).send({ sku, name: sku, price, cost }).expect(201)).body.id as string;
  if (stock) await a.post(`${base}/products/${id}/adjust`).send({ quantity: stock }).expect(200);
  return id;
}

describe("auth", () => {
  it("blocks login until email is verified", async () => {
    const email = `unverified-${Date.now()}@test.dev`;
    await request(app).post("/api/auth/register").send({ name: "U", email, password: PW }).expect(201);
    await request(app).post("/api/auth/login").send({ email, password: PW }).expect(403);
  });
});

describe("password reset & logout", () => {
  it("answers the same for unknown emails (no account discovery)", async () => {
    await request(app).post("/api/auth/forgot-password").send({ email: "nobody@test.dev" }).expect(200);
  });
  it("rejects an invalid reset token", async () => {
    await request(app).post("/api/auth/reset-password").send({ token: "not-a-real-token-123", password: "newpassword1" }).expect(400);
  });
  it("resets the password once with a valid token", async () => {
    const u = await signup("reset"); const token = "known-reset-token-123456";
    await prisma.user.update({ where: { email: u.email }, data: { resetToken: crypto.createHash("sha256").update(token).digest("hex"), resetExpires: new Date(Date.now() + 3600e3) } });
    await request(app).post("/api/auth/reset-password").send({ token, password: "brandnewpass1" }).expect(200);
    await request(app).post("/api/auth/login").send({ email: u.email, password: PW }).expect(401);
    await request(app).post("/api/auth/login").send({ email: u.email, password: "brandnewpass1" }).expect(200);
    await request(app).post("/api/auth/reset-password").send({ token, password: "anotherpass12" }).expect(400);
  });
  it("logout ends the session", async () => {
    const u = await signup("bye");
    await u.agent.get("/api/auth/me").expect(200);
    await u.agent.post("/api/auth/logout").expect(200);
    await u.agent.get("/api/auth/me").expect(401);
  });
});

describe("multi-tenancy & RBAC", () => {
  it("hides one business from members of another (404, not 403)", async () => {
    const a = await workspace(); const b = await workspace();
    await b.owner.agent.get(a.url("/products")).expect(404);
  });
  it("enforces roles per route", async () => {
    const w = await workspace();
    const employee = await w.member("employee", "EMPLOYEE");
    const investor = await w.member("investor", "INVESTOR");
    await employee.agent.post(w.url("/products")).send({ sku: "X", name: "X", price: 1, cost: 1 }).expect(403);
    await employee.agent.get(w.url("/products")).expect(200);
    await investor.agent.post(w.url("/sales")).send({ items: [{ productId: "x", quantity: 1 }] }).expect(403);
    await investor.agent.get(w.url("/reports/pnl")).expect(200);
    await employee.agent.get(w.url("/employees")).expect(403); // salary data is owner-only
  });
});

describe("inventory integrity", () => {
  it("never oversells under concurrent sales", async () => {
    const w = await workspace();
    const pid = await product(w.owner.agent, w.url(""), "SKU-1", 10, 4, 5);
    const sell = () => w.owner.agent.post(w.url("/sales")).send({ items: [{ productId: pid, quantity: 4 }] });
    const [a, b] = await Promise.all([sell(), sell()]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const stock = (await w.owner.agent.get(w.url("/products"))).body.find((p: { id: string }) => p.id === pid).stock;
    expect(stock).toBe(1);
  });
  it("receives a purchase order exactly once", async () => {
    const w = await workspace();
    const pid = await product(w.owner.agent, w.url(""), "SKU-2");
    const sup = (await w.owner.agent.post(w.url("/suppliers")).send({ name: "Acme" }).expect(201)).body.id;
    const po = (await w.owner.agent.post(w.url("/purchase-orders")).send({ supplierId: sup, items: [{ productId: pid, quantity: 10, unitCost: 3 }] }).expect(201)).body.id;
    await w.owner.agent.post(w.url(`/purchase-orders/${po}/receive`)).expect(200);
    await w.owner.agent.post(w.url(`/purchase-orders/${po}/receive`)).expect(409);
    const stock = (await w.owner.agent.get(w.url("/products"))).body.find((p: { id: string }) => p.id === pid).stock;
    expect(stock).toBe(10);
  });
});

describe("profit distribution", () => {
  it("splits to the cent and refuses to run twice for a month", async () => {
    const w = await workspace();
    const pid = await product(w.owner.agent, w.url(""), "SKU-3", 14, 4, 1);
    await w.owner.agent.post(w.url("/sales")).send({ items: [{ productId: pid, quantity: 1 }] }).expect(201); // net profit = 14 - 4 = 10.00
    for (const n of ["A", "B", "C"]) {
      const id = (await w.owner.agent.post(w.url("/investors")).send({ name: n }).expect(201)).body.id;
      await w.owner.agent.post(w.url(`/investors/${id}/investments`)).send({ amount: 100 }).expect(201);
    }
    const period = new Date().toISOString().slice(0, 7);
    const res = await w.owner.agent.post(w.url("/distributions")).send({ period }).expect(201);
    expect(res.body.distributed).toBe("10.00");
    const cents = res.body.shares.reduce((s: number, x: { amount: string }) => s + Math.round(Number(x.amount) * 100), 0);
    expect(cents).toBe(1000); // 3.34 + 3.33 + 3.33, nothing lost to rounding
    await w.owner.agent.post(w.url("/distributions")).send({ period }).expect(409);
  });
});
