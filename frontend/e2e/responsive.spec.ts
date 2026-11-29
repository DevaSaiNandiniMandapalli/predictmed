import { expect, test } from "@playwright/test";

const WIDTHS = [
  { label: "small phone", width: 360 },
  { label: "phone", width: 390 },
  { label: "tablet", width: 768 },
  { label: "laptop", width: 1280 },
  { label: "desktop", width: 1536 },
];

test("no horizontal overflow on key pages", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.locator("#email").fill("viewer@predictmed.health");
    await page.locator("#password").fill("PredictMed#2026");
    if ((await page.locator("#email").inputValue()) === "viewer@predictmed.health") break;
    await page.waitForTimeout(400);
  }
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);

  for (const size of WIDTHS) {
    await page.setViewportSize({ width: size.width, height: 900 });
    for (const path of ["/", "/patients", "/trends", "/workflows", "/reviews/queue", "/health"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} overflows at ${size.label} (${size.width}px)`).toBeLessThanOrEqual(1);
    }
  }
});
