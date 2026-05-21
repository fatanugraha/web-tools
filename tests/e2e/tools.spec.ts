import { expect, type Locator, type Page, test } from "@playwright/test";

function editorTextarea(page: Page, label: "Input" | "Output"): Locator {
  return page
    .locator(".editor-field")
    .filter({ has: page.locator("span", { hasText: new RegExp(`^${label}$`) }) })
    .locator("textarea");
}

async function replaceValue(locator: Locator, value: string) {
  await locator.click();
  await locator.press("ControlOrMeta+A");
  await locator.press("Backspace");
  await locator.type(value);
}

test("home page links to every tool", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Dev Tools" })).toBeVisible();

  await expect(page.getByRole("link", { name: "JSON Formatter", exact: true })).toHaveAttribute(
    "href",
    "/tools/json/"
  );
  await expect(
    page.getByRole("link", { name: "Stock Average Price", exact: true })
  ).toHaveAttribute("href", "/tools/stock-average/");

  await expect(page.getByRole("link", { name: /URL Codec/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Timestamp Converter/ })).toHaveCount(0);
});

test("JSON tool formats and minifies with Zig WASM while preserving large number text", async ({
  page
}) => {
  const largeInteger = "9007199254740993";
  const input = `{"safe":9007199254740991,"unsafe":${largeInteger},"nested":[{"a":true,"b":null}]}`;

  await page.goto("/tools/json/");
  await expect(page.getByRole("heading", { name: "JSON Formatter" })).toBeVisible();

  const inputArea = editorTextarea(page, "Input");
  const outputArea = editorTextarea(page, "Output");

  await replaceValue(inputArea, input);
  await expect(page.getByText("Valid JSON · Zig WASM")).toBeVisible();
  await expect(outputArea).toHaveValue(/"unsafe": 9007199254740993/);

  const formatted = await outputArea.inputValue();
  expect(formatted).toContain(`"unsafe": ${largeInteger}`);
  expect(formatted).not.toContain("9007199254740992");
  expect(formatted).toContain('\n  "nested": [\n');

  await page.getByRole("button", { name: "Minify" }).click();
  await expect(outputArea).toHaveValue(input);

  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(input);

  await replaceValue(inputArea, '{"value":01}');
  await expect(page.locator(".status.is-error")).toContainText("Invalid JSON");
  await expect(outputArea).toHaveValue("");
});

test("stock average calculator updates weighted totals across buys", async ({ page }) => {
  await page.goto("/tools/stock-average/");
  await expect(page.getByRole("heading", { name: "Stock Average Price" })).toBeVisible();

  await replaceValue(page.getByLabel("Shares lot 1"), "100");
  await replaceValue(page.getByLabel("Buy price lot 1"), "10");
  await replaceValue(page.getByLabel("Fee lot 1"), "0");
  await replaceValue(page.getByLabel("Shares lot 2"), "50");
  await replaceValue(page.getByLabel("Buy price lot 2"), "16");
  await replaceValue(page.getByLabel("Fee lot 2"), "10");

  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "150"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Total cost" })).toContainText(
    "$1,810.00"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$12.07"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Total fees" })).toContainText(
    "$10.00"
  );

  await page.getByRole("button", { name: "Add lot" }).click();
  await replaceValue(page.getByLabel("Shares lot 3"), "25");
  await replaceValue(page.getByLabel("Buy price lot 3"), "8");
  await replaceValue(page.getByLabel("Fee lot 3"), "0");

  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "175"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$11.49"
  );

  await page.getByRole("button", { name: "Remove lot 2" }).click();
  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "125"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Total cost" })).toContainText(
    "$1,200.00"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$9.60"
  );

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "15"
  );
  await expect(page.locator(".status")).toContainText("Ready");
});
