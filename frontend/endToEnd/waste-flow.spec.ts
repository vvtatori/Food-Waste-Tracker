import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const entries = [
  { id: 1, food_name: "Bread", category: "Bakery", quantity: 2, estimated_value_cents: 120, reason: "Stale", discarded_on: "2026-11-29" },
  { id: 2, food_name: "Apples", category: "Produce", quantity: 1, estimated_value_cents: 230, reason: "Bruised", discarded_on: "2026-11-30" },
  { id: 3, food_name: "Rolls", category: "Bakery", quantity: 3, estimated_value_cents: 150, reason: "Stale", discarded_on: "2026-12-01" },
];

async function openTracker(page: Page) {
  // Mock responses so the filters and responsive layout can be tested without a database.
  const headers = { "access-control-allow-origin": "*" };
  await page.route("**/entries", (route) => route.fulfill({ headers, json: entries }));
  await page.route("**/analytics/summary", (route) => route.fulfill({
    headers,
    json: {
      total_cost_cents: 500,
      total_items: 6,
      by_category: { Bakery: 270, Produce: 230 },
      by_week: { "2026-11-23": 120, "2026-11-30": 380 },
      by_month: { "2026-11": 350, "2026-12": 150 },
      top_foods: [{ food_name: "Rolls", quantity: 3 }, { food_name: "Bread", quantity: 2 }],
    },
  }));
  await page.goto("http://127.0.0.1:5173");
  await expect(page.getByTestId("total-cost")).toHaveText("€5.00");
}

test("filters and sorts saved entries without changing the overall totals", async ({ page }) => {
  await openTracker(page);
  const rows = page.getByRole("list", { name: "Saved waste entries" }).getByRole("listitem");

  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("Rolls");

  await page.getByLabel("Food group").selectOption("Bakery");
  await expect(rows).toHaveCount(2);
  await expect(page.getByText("Showing 2 of 3 entries")).toBeVisible();

  await page.getByLabel("Sort by").selectOption("oldest");
  await expect(rows.first()).toContainText("Bread");

  await page.getByLabel("From date").fill("2026-12-01");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Rolls");

  await page.getByLabel("To date").fill("2026-11-30");
  await expect(page.getByText("The end date must be on or after the start date.")).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(3);
  await expect(page.getByTestId("total-cost")).toHaveText("€5.00");
  await expect(page.getByTestId("total-items")).toHaveText("6");
});

test("mobile navigation, trend toggle and inline validation work without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTracker(page);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link", { name: "Saved entries" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  const month = page.getByRole("button", { name: "Month", exact: true });
  await month.click();
  await expect(month).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Nov 2026", { exact: true })).toBeVisible();

  await nav.getByRole("link", { name: "Record waste" }).click();
  await expect(page).toHaveURL(/#record$/);
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(page.getByText("Enter the food name.")).toBeVisible();
  await expect(page.getByLabel("Food name")).toBeFocused();
});
