import { expect, test } from "@playwright/test";
import { rm } from "node:fs/promises";
test.beforeAll(async () => {
  await rm(".nbpl/e2e.json", { force: true });
});
test("desktop and seven mobile and tablet widths fit the viewport", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Nalanda Badminton Premier League/ }),
  ).toBeVisible();
  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Points Table" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Points Table" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Historical snapshot" }).click();
  await expect(
    page.getByRole("row", { name: /Gabbar Gladiators.*90/ }),
  ).toBeVisible();
  for (const route of [
    "teams",
    "teams/gabbar",
    "fixtures",
    "results",
    "live",
    "knockouts",
    "statistics",
    "rules",
  ]) {
    await page.goto("/" + route);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  }
});
test("admin generates fixtures, scores and undoes a live rally, publishes result, and exports standings", async ({
  page,
}) => {
  await page.goto("/admin/login");
  await page.getByRole("link", { name: "Open demo dashboard" }).click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Fixtures" })
    .click();
  await page.getByRole("button", { name: "Preview fixtures" }).click();
  await expect(page.getByRole("heading", { name: "Round 7" })).toBeVisible();
  await page
    .getByRole("button", { name: "Confirm fixture generation" })
    .click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(
    page
      .locator(".admin-main details")
      .filter({ hasText: "Bhallal Braves vs Shaakal Soldiers" }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Live Scoring" })
    .click();
  await page
    .getByRole("link", { name: /Bhallal Braves vs Shaakal Soldiers/ })
    .click();
  await page.getByRole("button", { name: "Start Live Match" }).click();
  await expect(
    page.getByRole("button", { name: "1 point" }).first(),
  ).toBeEnabled();
  await page.getByRole("button", { name: "1 point" }).first().click();
  await expect(page.locator(".rally-grid b").first()).toHaveText("1");
  await page.getByRole("button", { name: "Undo last rally" }).click();
  await expect(page.locator(".rally-grid b").first()).toHaveText("0");
  const fields = page.getByRole("spinbutton");
  await expect(fields).toHaveCount(10);
  for (let i = 0; i < 5; i++) {
    await fields.nth(2 * i).fill(i < 3 ? "15" : "11");
    await fields.nth(2 * i + 1).fill(i < 3 ? "11" : "15");
  }
  await page.getByRole("button", { name: "Publish Result" }).click();
  await page.getByRole("button", { name: "Confirm publication" }).click();
  await expect(
    page.getByRole("button", { name: "Edit published result" }),
  ).toBeVisible();
  await page.goto("/standings");
  await expect(
    page.locator(".standings tbody tr").first().locator(".points"),
  ).toHaveText("20");
  for (const format of ["CSV", "PNG", "PDF"]) {
    const download = page.waitForEvent("download", { timeout: 15_000 });
    await page.getByRole("button", { name: format, exact: true }).click();
    expect((await download).suggestedFilename()).toBe(
      "NBPL-points-table." + format.toLowerCase(),
    );
  }
});
