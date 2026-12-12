import { expect, Page, test } from "@playwright/test";

const PASSWORD = "Demo1234!";
async function login(page: Page, who: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(`${who}@demo.bizflow.app`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible();
}

test("visitors see the landing page and can reach sign-up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Your whole business/ })).toBeVisible();
  await page.getByRole("link", { name: "Get started" }).first().click();
  await expect(page).toHaveURL(/register/);
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@demo.bizflow.app");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText(/invalid/i);
});

test("owner sees finance data and every section", async ({ page }) => {
  await login(page, "owner");
  await expect(page.getByText("Net profit")).toBeVisible();
  for (const name of ["Payroll", "Investors", "Team & audit"]) await expect(page.getByRole("link", { name })).toBeVisible();
});

test("owner completes a sale from the POS", async ({ page }) => {
  await login(page, "owner");
  await page.getByRole("link", { name: "Sales", exact: true }).click();
  await page.locator("main button:not([disabled])").filter({ hasText: "in stock" }).first().click();
  await page.getByRole("button", { name: "Complete sale" }).click();
  await expect(page.getByText(/Sale completed/)).toBeVisible();
});

test("employees cannot reach payroll", async ({ page }) => {
  await login(page, "employee");
  await expect(page.getByRole("link", { name: "Payroll" })).toHaveCount(0);
  await page.goto("/payroll");
  await expect(page).toHaveURL("/");
});

test("investors only see their own view", async ({ page }) => {
  await login(page, "investor");
  await expect(page.getByRole("link", { name: "Sales", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "My investments" }).click();
  await expect(page.getByText("Capital invested")).toBeVisible();
});
