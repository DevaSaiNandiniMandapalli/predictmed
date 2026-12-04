import { expect, test } from "@playwright/test";

/**
 * The API host answers 502 while an idle instance boots. The client must replay the
 * request instead of failing the sign-in, and tell the user what is happening.
 */
test("sign-in survives a cold-start gateway error", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/auth/login", async (route) => {
    attempts += 1;
    if (attempts <= 2) {
      await route.fulfill({ status: 502, contentType: "text/html", body: "<html>502</html>" });
      return;
    }
    await route.continue();
  });

  await page.goto("/login");
  await page.locator("#email").fill("admin@predictmed.health");
  await page.locator("#password").fill("PredictMed#2026");
  await page.getByRole("button", { name: /Sign in/ }).click();

  await expect(page.getByRole("status")).toContainText(/starting up/i);
  await page.waitForURL("/");
  expect(attempts).toBe(3);
});
