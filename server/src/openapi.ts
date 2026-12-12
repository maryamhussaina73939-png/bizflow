// Compact OpenAPI 3 description generated from a route table. Served at /api/docs.
type Op = [method: "get" | "post" | "patch", path: string, tag: string, summary: string, access: string, example?: object];
const B = "/businesses/{businessId}";
const ops: Op[] = [
  ["post", "/auth/register", "Auth", "Register (sends verification email)", "public", { name: "Maya Lee", email: "maya@shop.com", password: "password123" }],
  ["post", "/auth/verify", "Auth", "Verify email with token", "public", { token: "..." }],
  ["post", "/auth/login", "Auth", "Log in (sets httpOnly cookie)", "public", { email: "maya@shop.com", password: "password123" }],
  ["post", "/auth/logout", "Auth", "Log out", "any user"],
  ["get", "/auth/me", "Auth", "Current user and memberships", "any user"],
  ["get", "/businesses", "Businesses", "List my businesses", "any user"],
  ["post", "/businesses", "Businesses", "Create a business (caller becomes OWNER)", "any user", { name: "Sunrise Bakery", currency: "USD" }],
  ["get", `${B}/members`, "Businesses", "List members", "OWNER, MANAGER"],
  ["post", `${B}/members`, "Businesses", "Add or change a member's role", "OWNER", { email: "sam@shop.com", role: "EMPLOYEE" }],
  ["get", `${B}/audit-logs`, "Businesses", "Latest 100 audit entries", "OWNER"],
  ["get", `${B}/categories`, "Catalog", "List categories", "OWNER, MANAGER, EMPLOYEE"],
  ["post", `${B}/categories`, "Catalog", "Create category", "OWNER, MANAGER, EMPLOYEE", { name: "Bread" }],
  ["get", `${B}/suppliers`, "Catalog", "List suppliers", "OWNER, MANAGER, EMPLOYEE"],
  ["post", `${B}/suppliers`, "Catalog", "Create supplier", "OWNER, MANAGER, EMPLOYEE", { name: "Golden Mill", email: "orders@mill.com" }],
  ["get", `${B}/customers`, "Catalog", "List customers", "OWNER, MANAGER, EMPLOYEE"],
  ["post", `${B}/customers`, "Catalog", "Create customer", "OWNER, MANAGER, EMPLOYEE", { name: "Ali" }],
  ["get", `${B}/products`, "Inventory", "List products (?lowStock=true)", "OWNER, MANAGER, EMPLOYEE"],
  ["post", `${B}/products`, "Inventory", "Create product", "OWNER, MANAGER", { sku: "BRD-001", name: "Sourdough", price: 6.5, cost: 2.1, reorderLevel: 10 }],
  ["patch", `${B}/products/{id}`, "Inventory", "Update product", "OWNER, MANAGER"],
  ["post", `${B}/products/{id}/adjust`, "Inventory", "Adjust stock by a signed amount (never below 0)", "OWNER, MANAGER", { quantity: 20, note: "Opening stock" }],
  ["get", `${B}/inventory-movements`, "Inventory", "Stock movement history", "OWNER, MANAGER"],
  ["get", `${B}/purchase-orders`, "Inventory", "List purchase orders", "OWNER, MANAGER"],
  ["post", `${B}/purchase-orders`, "Inventory", "Create purchase order", "OWNER, MANAGER", { supplierId: "...", items: [{ productId: "...", quantity: 10, unitCost: 2 }] }],
  ["post", `${B}/purchase-orders/{id}/receive`, "Inventory", "Receive order into stock (once only, transactional)", "OWNER, MANAGER"],
  ["post", `${B}/purchase-orders/{id}/cancel`, "Inventory", "Cancel an open order", "OWNER, MANAGER"],
  ["get", `${B}/sales`, "Sales", "Recent sales", "OWNER, MANAGER, EMPLOYEE"],
  ["post", `${B}/sales`, "Sales", "Create sale; deducts stock atomically, 409 if insufficient", "OWNER, MANAGER, EMPLOYEE", { customerId: "...", items: [{ productId: "...", quantity: 2 }] }],
  ["get", `${B}/expenses`, "Finance", "List expenses", "OWNER, MANAGER"],
  ["post", `${B}/expenses`, "Finance", "Record expense", "OWNER, MANAGER", { category: "Rent", amount: 1100 }],
  ["get", `${B}/employees`, "Payroll", "List employees", "OWNER"],
  ["post", `${B}/employees`, "Payroll", "Add employee", "OWNER", { name: "Daniel", position: "Barista", monthlySalary: 1500 }],
  ["patch", `${B}/employees/{id}`, "Payroll", "Update / deactivate employee", "OWNER"],
  ["post", `${B}/employees/{id}/pay`, "Payroll", "Pay one employee for a month (409 if already paid)", "OWNER", { period: "2026-12" }],
  ["post", `${B}/payroll/run`, "Payroll", "Pay all active employees for a month (idempotent)", "OWNER", { period: "2026-12" }],
  ["get", `${B}/salaries`, "Payroll", "List salary payments (?period=YYYY-MM)", "OWNER"],
  ["get", `${B}/investors`, "Investors", "Investors with invested capital and ownership %", "OWNER, MANAGER"],
  ["post", `${B}/investors`, "Investors", "Add investor", "OWNER", { name: "Alex", email: "alex@mail.com" }],
  ["post", `${B}/investors/{id}/investments`, "Investors", "Record capital contribution", "OWNER", { amount: 5000 }],
  ["post", `${B}/distributions`, "Investors", "Distribute a month's profit pro-rata (once per month)", "OWNER", { period: "2026-11", percent: 100 }],
  ["get", `${B}/distributions`, "Investors", "Distribution history", "OWNER"],
  ["get", `${B}/my-investments`, "Investors", "Investor's own capital and payouts", "INVESTOR"],
  ["post", `${B}/sales/{saleId}/invoice`, "Invoices", "Create invoice for a sale (one per sale)", "OWNER, MANAGER, EMPLOYEE", { dueInDays: 14 }],
  ["get", `${B}/invoices`, "Invoices", "List invoices", "OWNER, MANAGER, EMPLOYEE"],
  ["patch", `${B}/invoices/{id}/status`, "Invoices", "SENT / PAID / VOID (forward-only)", "OWNER, MANAGER", { status: "PAID" }],
  ["get", `${B}/invoices/{id}/pdf`, "Invoices", "Download invoice as PDF", "OWNER, MANAGER, EMPLOYEE"],
  ["get", `${B}/reports/pnl`, "Reports", "Profit & loss (?from=&to=)", "OWNER, MANAGER, INVESTOR"],
  ["get", `${B}/reports/monthly`, "Reports", "Revenue vs expenses, last 12 months", "OWNER, MANAGER, INVESTOR"],
  ["get", `${B}/reports/top-products`, "Reports", "Top 5 products by revenue", "OWNER, MANAGER, INVESTOR"],
  ["get", "/notifications", "Notifications", "My notifications", "any user"],
  ["post", "/notifications/read-all", "Notifications", "Mark all read", "any user"],
  ["post", "/notifications/{id}/read", "Notifications", "Mark one read", "any user"],
  ["get", "/health", "System", "Health check", "public"],
];

export function buildSpec() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [method, path, tag, summary, access, example] of ops) {
    const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } }));
    (paths[path] ??= {})[method] = {
      tags: [tag], summary, description: `**Access:** ${access}`, parameters,
      ...(access === "public" ? { security: [] } : {}),
      ...(example ? { requestBody: { required: true, content: { "application/json": { schema: { type: "object" }, example } } } } : {}),
      responses: { "2XX": { description: "Success" }, "400": { description: "Validation error" }, "401": { description: "Not authenticated" }, "403": { description: "Insufficient role" }, "404": { description: "Not found (or not in your business)" }, "409": { description: "Conflict (e.g. insufficient stock, duplicate)" } },
    };
  }
  return {
    openapi: "3.0.3",
    info: { title: "BizFlow API", version: "1.0.0", description: "Multi-tenant SME management API. Auth uses an httpOnly `token` cookie set by `/auth/login`; every `/businesses/{businessId}/...` route checks membership and role." },
    servers: [{ url: "/api" }],
    components: { securitySchemes: { cookieAuth: { type: "apiKey", in: "cookie", name: "token" } } },
    security: [{ cookieAuth: [] }],
    paths,
  };
}
