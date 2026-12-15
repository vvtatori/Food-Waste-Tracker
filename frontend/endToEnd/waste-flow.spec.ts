import { expect, test } from "@playwright/test";

test("saves, edits and deletes an entry and updates the dashboard", async ({ page }) => {
  const foodName = `Browser bread ${Date.now()}`;
  await page.goto("http://127.0.0.1:5173");

  const totalCost = page.getByTestId("total-cost");
  const totalItems = page.getByTestId("total-items");
  const initialCents = Math.round(Number((await totalCost.innerText()).replace("€", "")) * 100);
  const initialItems = Number(await totalItems.innerText());
  const expectedCost = (extraCents: number) => `€${((initialCents + extraCents) / 100).toFixed(2)}`;
  const row = page.getByRole("list", { name: "Saved waste entries" })
    .getByRole("listitem").filter({ hasText: foodName });

  await page.getByLabel("Food name").fill(foodName);
  await page.getByLabel("Category").fill("Bakery");
  await page.getByLabel("Quantity").fill("2");
  await page.getByLabel("Total cost (€)").fill("1.20");
  await page.getByLabel("Reason").fill("Stale");
  await page.getByLabel("Disposal date").fill("2026-12-01");
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(row).toContainText("€1.20");
  await expect(totalCost).toHaveText(expectedCost(120));
  await expect(totalItems).toHaveText(String(initialItems + 2));

  await page.reload();
  await expect(row).toContainText("€1.20");

  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Total cost (€)").fill("1.70");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row).toContainText("€1.70");
  await expect(totalCost).toHaveText(expectedCost(170));
  await expect(totalItems).toHaveText(String(initialItems + 2));

  page.once("dialog", (dialog) => void dialog.accept());
  await row.getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
  await expect(totalCost).toHaveText(expectedCost(0));
  await expect(totalItems).toHaveText(String(initialItems));
  await page.reload();
  await expect(totalCost).toHaveText(expectedCost(0));
  await expect(row).toHaveCount(0);
});
