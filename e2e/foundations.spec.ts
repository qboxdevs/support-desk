import { expect, test, type Page } from "@playwright/test";

const OWNER = { name: "Jamie Owner", email: "owner@example.com", password: "owner-password-123" };
const AGENT = { name: "Sam Agent", email: "sam@example.com", password: "agent-password-123" };

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("first run: owner sets up the helpdesk", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup/);
  await expect(page.getByText("Abeo Support").first()).toBeVisible();
  await page.getByLabel("Your name").fill(OWNER.name);
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password", { exact: true }).fill(OWNER.password);
  await page.getByLabel("Confirm password").fill(OWNER.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard\?welcome=1/);
  await expect(page.getByRole("heading", { name: "Hello, Jamie" })).toBeVisible();

  // Setup cannot be run twice.
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/dashboard|\/login/);
});

test("sign-in rejects a wrong password", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".notice-error")).toContainText("don't match");
});

test("owner manages groups, agents and branding", async ({ page }) => {
  await signIn(page, OWNER.email, OWNER.password);

  // Group
  await page.getByRole("link", { name: "Groups" }).first().click();
  await page.getByRole("link", { name: "Add group" }).click();
  await page.getByLabel("Name").fill("General Support");
  await page.getByLabel("Description").fill("First line support");
  await page.getByRole("button", { name: "Add group" }).click();
  await expect(page).toHaveURL(/\/admin\/groups$/);
  await expect(page.getByRole("link", { name: "General Support" })).toBeVisible();

  // Agent in that group
  await page.getByRole("navigation").getByRole("link", { name: "Agents" }).click();
  await page.getByRole("link", { name: "Add agent" }).click();
  await page.getByLabel("Name").fill(AGENT.name);
  await page.getByLabel("Email").fill(AGENT.email);
  await page.getByLabel("Role").selectOption({ label: "Agent" });
  await page.getByLabel("Ticket access").selectOption("groups");
  await page.getByLabel("General Support").check();
  await page.getByLabel("Temporary password").fill(AGENT.password);
  await page.getByRole("button", { name: "Add agent" }).click();
  await expect(page.getByText("Agent added.")).toBeVisible();
  await page.getByRole("link", { name: "Agents" }).first().click();
  const row = page.getByRole("row", { name: new RegExp(AGENT.name) });
  await expect(row).toContainText("General Support");

  // Branding
  await page.getByRole("link", { name: "Branding" }).click();
  await page.getByLabel("Helpdesk name").fill("Abeo Help Desk");
  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.getByText("Branding saved.")).toBeVisible();
  await page.reload();
  await expect(page.locator(".sidebar .brand")).toContainText("Abeo Help Desk");

  // Audit log shows what happened
  await page.getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByText("agent.created")).toBeVisible();
  await expect(page.getByText("branding.updated")).toBeVisible();
});

test("an agent has no admin access", async ({ page }) => {
  await signIn(page, AGENT.email, AGENT.password);
  await expect(page.locator(".sidebar")).not.toContainText("Admin");
  await page.goto("/admin/agents");
  await expect(page).toHaveURL(/\/dashboard\?denied=1/);
  await expect(page.getByText("You don't have access to that page.")).toBeVisible();

  // Signing out ends the session.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("health check reports database and Redis", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ status: "ok", checks: { database: "ok", redis: "ok" } });
});
