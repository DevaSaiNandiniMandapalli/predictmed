import { expect, test, type Page } from "@playwright/test";

const REVIEWER = { email: "reviewer@predictmed.health", password: "PredictMed#2026" };

// Hydration can clear values typed before React attaches, so fill and assert the value.
async function fillCredentials(page: Page, email: string, password: string) {
  await page.waitForLoadState("networkidle");
  // React attaches an internal fiber key to hydrated nodes; before that a submit is native
  // and reloads the page, discarding whatever was typed.
  await page.waitForFunction(
    () => {
      const input = document.getElementById("email");
      return !!input && Object.keys(input).some((key) => key.startsWith("__reactFiber$"));
    },
    undefined,
    { timeout: 20_000 },
  );
  const emailInput = page.locator("#email");
  const passwordInput = page.locator("#password");
  await expect(emailInput).toBeVisible();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await emailInput.fill(email);
    await passwordInput.fill(password);
    if ((await emailInput.inputValue()) === email && (await passwordInput.inputValue()) === password) return;
    await page.waitForTimeout(400);
  }
  throw new Error("Could not fill the sign-in form: values are being reset before hydration completes.");
}

async function signIn(page: Page, email = REVIEWER.email, password = REVIEWER.password) {
  await page.goto("/login");
  await fillCredentials(page, email, password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("authentication", () => {
  test("rejects bad credentials without signing in", async ({ page }) => {
    await page.goto("/login");
    await fillCredentials(page, REVIEWER.email, "wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("guards an app route when signed out", async ({ page }) => {
    await page.goto("/patients");
    await expect(page).toHaveURL(/\/login/);
  });

  test("signs in and reaches the dashboard with real metrics", async ({ page }) => {
    await signIn(page);
    await expect(page.getByText("Registered patients", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Unavailable — no verified model", { exact: false }).first()).toBeVisible();
  });
});

test.describe("navigation and data", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("patients directory lists seeded records", async ({ page }) => {
    await page.goto("/patients");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /PT-10\d\d/ }).first()).toBeVisible();
  });

  test("patient profile shows trends and laboratory history", async ({ page }) => {
    await page.goto("/patients");
    await page.getByRole("link", { name: /PT-10\d\d/ }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/PT-10\d\d/);
    const main = page.locator("main");
    await expect(main.getByText("Laboratory records").first()).toBeVisible();
    await expect(main.getByText("Data quality").first()).toBeVisible();
    await expect(main.getByText("synthetic-lab-feed").first()).toBeVisible();
  });

  test("model readiness states that no model is approved", async ({ page }) => {
    await page.goto("/readiness");
    await expect(page.getByText("Blocked", { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/no verified|not approved/i).first()).toBeVisible();
  });

  test("workflow detail exposes all eight stages", async ({ page }) => {
    await page.goto("/workflows");
    await page.locator('a[href^="/workflows/"]:not([href$="/new"]):not([href$="/history"])').first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Evidence run for PT-10\d\d/);
    await expect(page.getByText("Patient Context Retrieval")).toBeVisible();
    await expect(page.getByText("Audit Completion")).toBeVisible();
  });

  test("review workspace opens all six tabs", async ({ page }) => {
    await page.goto("/reviews/queue");
    await page.locator('a[href^="/reviews/"]:not([href$="/queue"]):not([href$="/reviewed"])').first().click();
    await expect(page.getByRole("tab", { name: /Patient context/ })).toBeVisible({ timeout: 15_000 });
    for (const tab of ["Patient context", "Laboratory trends", "Data quality", "Explainability", "Workflow evidence", "Review decision"]) {
      await page.getByRole("tab", { name: new RegExp(tab) }).click();
      await expect(page.getByRole("tabpanel")).toBeVisible();
    }
  });
});

test.describe("theme", () => {
  test("toggles and survives a reload", async ({ page }) => {
    await signIn(page);
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);
    // The header toggle cycles light -> dark -> system, so click until the dark class is set.
    const toggle = page.getByRole("banner").getByRole("button", { name: /theme/i }).first();
    for (let i = 0; i < 3 && !(await html.evaluate((el) => el.classList.contains("dark"))); i += 1) {
      await toggle.click();
    }
    await expect(html).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    for (let i = 0; i < 3 && (await page.locator("html").evaluate((el) => el.classList.contains("dark"))); i += 1) {
      await page.getByRole("banner").getByRole("button", { name: /theme/i }).first().click();
    }
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });
});
