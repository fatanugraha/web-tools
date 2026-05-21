import { expect, type Locator, type Page, test } from "@playwright/test";

function editorField(page: Page, label: "Input" | "Output"): Locator {
  return page
    .locator(".editor-field")
    .filter({ has: page.locator("span", { hasText: new RegExp(`^${label}$`) }) });
}

function jsonInputEditor(page: Page): Locator {
  return page.getByRole("textbox", { name: "Input" });
}

function jsonEditorView(page: Page, label: "Input" | "Output"): Locator {
  return editorField(page, label).locator(".json-editor .cm-editor");
}

function inputStats(page: Page): Locator {
  return page.locator(".editor-field-input .stats");
}

async function jsonEditorValue(page: Page, label: "Input" | "Output") {
  return editorField(page, label)
    .locator(".cm-line")
    .evaluateAll((lines) => lines.map((line) => line.textContent ?? "").join("\n"));
}

async function firstLineMetrics(page: Page, label: "Input" | "Output") {
  return editorField(page, label)
    .locator(".cm-line")
    .first()
    .evaluate((line) => {
      const scroller = line.closest(".cm-scroller") as HTMLElement | null;
      const content = line.closest(".cm-content") as HTMLElement | null;
      const lineBox = line.getBoundingClientRect();
      const lineHeight = Number.parseFloat(window.getComputedStyle(line).lineHeight);

      return {
        contentClass: content?.className ?? "",
        height: lineBox.height,
        lineHeight,
        scrollWidth: scroller?.scrollWidth ?? 0,
        clientWidth: scroller?.clientWidth ?? 0
      };
    });
}

async function editorScrollMetrics(page: Page, label: "Input" | "Output") {
  return editorField(page, label)
    .locator(".cm-scroller")
    .evaluate((scroller) => ({
      clientHeight: scroller.clientHeight,
      scrollHeight: scroller.scrollHeight
    }));
}

async function editorTop(page: Page, label: "Input" | "Output") {
  return jsonEditorView(page, label).evaluate((editor) => editor.getBoundingClientRect().top);
}

async function pageVerticalOverflow(page: Page) {
  return page.evaluate(() => {
    const scrollHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    );

    return scrollHeight - window.innerHeight;
  });
}

async function editorPageRightGutter(page: Page) {
  return page.locator(".tool-page-editor").evaluate((element) => {
    const mainPanel = element.closest(".main-panel");
    if (!mainPanel) return Number.POSITIVE_INFINITY;

    const pageBox = element.getBoundingClientRect();
    const mainBox = mainPanel.getBoundingClientRect();

    return mainBox.right - pageBox.right;
  });
}

async function replaceValue(locator: Locator, value: string) {
  const isFormControl = await locator.evaluate(
    (element) => element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
  );

  if (isFormControl) {
    await locator.fill(value);
    return;
  }

  await locator.click();
  await locator.press("ControlOrMeta+A");
  await locator.press("Backspace");
  await locator.type(value);
}

async function pasteValue(page: Page, locator: Locator, value: string) {
  await locator.click();
  await locator.press("ControlOrMeta+A");
  await locator.press("Backspace");
  await page.evaluate((text) => navigator.clipboard.writeText(text), value);
  await locator.press("ControlOrMeta+V");
}

test("home page links to every tool", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Dev Tools" })).toBeVisible();
  await expect(page.locator(".app-shell")).toHaveClass(/is-sidebar-collapsed/);

  const sidebarToggle = page.getByRole("button", { name: "Expand sidebar" });
  await expect(sidebarToggle).toHaveAttribute("aria-expanded", "false");
  await sidebarToggle.click();
  await expect(page.locator(".app-shell")).not.toHaveClass(/is-sidebar-collapsed/);
  await expect(page.getByRole("button", { name: "Collapse sidebar" })).toHaveAttribute(
    "aria-expanded",
    "true"
  );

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
  const input = `{"safe":9007199254740991,"unsafe":${largeInteger},"nested":[{"b":null,"a":true}]}`;
  const sortedMinified = `{"nested":[{"a":true,"b":null}],"safe":9007199254740991,"unsafe":${largeInteger}}`;

  await page.goto("/tools/json/");
  await expect(page.getByRole("heading", { name: "JSON Formatter" })).toBeVisible();
  await expect(page.getByText(/chars$/)).toHaveCount(0);
  await expect(inputStats(page).locator(".stats-item").nth(0)).toContainText(/\d+ lines/);
  await expect(inputStats(page).locator(".stats-item").nth(1)).toContainText(/\d+ bytes/);
  await expect(inputStats(page).locator(".stats-item").nth(2)).toContainText("Valid JSON");
  await expect(inputStats(page).locator(".stats-status")).toHaveClass(/is-valid/);

  const inputArea = jsonInputEditor(page);
  const sortKeysToggle = page.getByLabel("Sort keys");
  const wrapToggle = page.getByLabel("Wrap");

  await expect(sortKeysToggle).not.toBeChecked();
  await expect(wrapToggle).toBeChecked();
  await expect(page.getByLabel("Indent size")).toBeEnabled();
  await expect(jsonEditorView(page, "Input")).toHaveClass(/is-wrapped/);
  await expect(jsonEditorView(page, "Output")).toHaveClass(/is-wrapped/);

  await wrapToggle.uncheck();
  await expect(jsonEditorView(page, "Input")).not.toHaveClass(/is-wrapped/);
  await expect(jsonEditorView(page, "Output")).not.toHaveClass(/is-wrapped/);

  await wrapToggle.check();
  await expect(jsonEditorView(page, "Input")).toHaveClass(/is-wrapped/);
  await expect(jsonEditorView(page, "Output")).toHaveClass(/is-wrapped/);

  await replaceValue(inputArea, input);
  await expect(inputStats(page)).toContainText("Valid JSON");
  await expect.poll(() => jsonEditorValue(page, "Output")).toContain('"unsafe": 9007199254740993');

  const formatted = await jsonEditorValue(page, "Output");
  expect(formatted).toContain(`"unsafe": ${largeInteger}`);
  expect(formatted).not.toContain("9007199254740992");
  expect(formatted).toContain('\n  "nested": [\n');

  const editorTopBeforeMinify = await editorTop(page, "Input");
  await page.getByRole("button", { name: "Minify" }).click();
  await expect(page.getByLabel("Indent size")).toHaveCount(0);
  await expect.poll(() => jsonEditorValue(page, "Output")).toBe(input);
  expect(Math.abs((await editorTop(page, "Input")) - editorTopBeforeMinify)).toBeLessThanOrEqual(1);

  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(input);

  await sortKeysToggle.check();
  await expect.poll(() => jsonEditorValue(page, "Output")).toBe(sortedMinified);

  const editorTopBeforeFormat = await editorTop(page, "Input");
  await page.getByRole("button", { name: "Format" }).click();
  await expect(page.getByLabel("Indent size")).toBeEnabled();
  await expect.poll(() => jsonEditorValue(page, "Output")).toMatch(/^\{\n  "nested": \[\n/m);
  expect(Math.abs((await editorTop(page, "Input")) - editorTopBeforeFormat)).toBeLessThanOrEqual(1);
  const sortedFormatted = await jsonEditorValue(page, "Output");
  expect(sortedFormatted.indexOf('"nested"')).toBeLessThan(sortedFormatted.indexOf('"safe"'));
  expect(sortedFormatted.indexOf('"safe"')).toBeLessThan(sortedFormatted.indexOf('"unsafe"'));
  expect(sortedFormatted.indexOf('"a": true')).toBeLessThan(sortedFormatted.indexOf('"b": null'));
  expect(sortedFormatted).toContain(`"unsafe": ${largeInteger}`);
  expect(sortedFormatted).not.toContain("9007199254740992");

  await replaceValue(inputArea, '{"value" 123}');
  await expect(inputStats(page).locator(".stats-status")).toHaveClass(/is-error/);
  await expect(inputStats(page)).toContainText("1 JSON issue");
  await expect(page.locator(".json-editor .cm-lintRange-error").first()).toBeVisible();
  await expect(page.locator(".json-editor .cm-lint-marker-error").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "JSON diagnostics" })).toHaveCount(0);
  await expect.poll(() => jsonEditorValue(page, "Output")).toBe("");

  await replaceValue(inputArea, '{foo: 1, "bar":,}');
  await expect(inputStats(page)).toContainText("6 JSON issues");
  await expect(page.locator(".json-editor .cm-lintRange-error")).toHaveCount(5);
});

test("JSON page keeps long documents inside editor scroll areas", async ({ page }) => {
  const input = JSON.stringify(
    {
      items: Array.from({ length: 180 }, (_, index) => ({
        index,
        value: `entry-${index}`
      }))
    },
    null,
    2
  );

  await page.setViewportSize({ width: 1728, height: 720 });
  await page.goto("/tools/json/");

  await pasteValue(page, jsonInputEditor(page), input);
  await expect(inputStats(page)).toContainText("Valid JSON");

  await expect.poll(() => pageVerticalOverflow(page)).toBeLessThanOrEqual(1);
  await expect.poll(() => editorPageRightGutter(page)).toBeLessThanOrEqual(16);
  await expect.poll(async () => {
    const metrics = await editorScrollMetrics(page, "Input");
    return metrics.scrollHeight - metrics.clientHeight;
  }).toBeGreaterThan(100);
  await expect.poll(async () => {
    const metrics = await editorScrollMetrics(page, "Output");
    return metrics.scrollHeight - metrics.clientHeight;
  }).toBeGreaterThan(100);
});

test("JSON word wrap changes actual editor layout for input and output", async ({ page }) => {
  const longValue = "x".repeat(260);
  const input = `{"long":"${longValue}"}`;

  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto("/tools/json/");

  await replaceValue(jsonInputEditor(page), input);
  await expect.poll(() => jsonEditorValue(page, "Output")).toContain(longValue);

  await page.getByRole("button", { name: "Minify" }).click();
  await expect(page.getByRole("button", { name: "Minify" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect.poll(() => jsonEditorValue(page, "Output")).toBe(input);

  await expect.poll(async () => {
    const metrics = await firstLineMetrics(page, "Input");
    return Math.round(metrics.height / metrics.lineHeight);
  }).toBeGreaterThan(1);
  await expect.poll(async () => {
    const metrics = await firstLineMetrics(page, "Output");
    return Math.round(metrics.height / metrics.lineHeight);
  }).toBeGreaterThan(1);
  await expect.poll(async () => (await firstLineMetrics(page, "Input")).contentClass).toContain(
    "cm-lineWrapping"
  );
  await expect.poll(async () => (await firstLineMetrics(page, "Output")).contentClass).toContain(
    "cm-lineWrapping"
  );

  await page.getByLabel("Wrap").uncheck();

  await expect.poll(async () => {
    const metrics = await firstLineMetrics(page, "Input");
    return Math.round(metrics.height / metrics.lineHeight);
  }).toBe(1);
  await expect.poll(async () => {
    const metrics = await firstLineMetrics(page, "Output");
    return Math.round(metrics.height / metrics.lineHeight);
  }).toBe(1);

  const inputMetrics = await firstLineMetrics(page, "Input");
  const outputMetrics = await firstLineMetrics(page, "Output");
  expect(inputMetrics.scrollWidth).toBeGreaterThan(inputMetrics.clientWidth + 40);
  expect(outputMetrics.scrollWidth).toBeGreaterThan(outputMetrics.clientWidth + 40);
  expect(inputMetrics.contentClass).not.toContain("cm-lineWrapping");
  expect(outputMetrics.contentClass).not.toContain("cm-lineWrapping");
});

test("JSON editor tab reindents selected lines by JSON hierarchy", async ({ page }) => {
  const messy = `{\n"outer": {\n"value": true\n}\n}`;
  const expected = `{\n  "outer": {\n    "value": true\n  }\n}`;

  await page.goto("/tools/json/");

  const inputArea = jsonInputEditor(page);
  await pasteValue(page, inputArea, messy);
  await expect.poll(() => jsonEditorValue(page, "Input")).toBe(messy);

  await inputArea.press("ControlOrMeta+A");
  await inputArea.press("Tab");

  await expect.poll(() => jsonEditorValue(page, "Input")).toBe(expected);
});

test("stock average calculator updates weighted totals across buys", async ({ page }) => {
  await page.goto("/tools/stock-average/");
  await expect(page.getByRole("heading", { name: "Stock Average Price" })).toBeVisible();
  await expect(page.locator(".tool-panel")).toHaveAttribute("data-tool-ready", "true");

  await replaceValue(page.getByLabel("Shares lot 1"), "100");
  await replaceValue(page.getByLabel("Buy price lot 1"), "10");
  await replaceValue(page.getByLabel("Shares lot 2"), "50");
  await replaceValue(page.getByLabel("Buy price lot 2"), "16");

  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "150"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Total cost basis" })).toContainText(
    "$1,800.00"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$12.00"
  );

  await expect(page.getByLabel("Cost basis lot 1")).toHaveValue("1000");
  await expect(page.getByLabel("Cost basis lot 2")).toHaveValue("800");

  await replaceValue(page.getByLabel("Cost basis lot 2"), "850");
  await expect(page.getByLabel("Buy price lot 2")).toHaveValue("17");
  await expect(page.locator(".summary-item").filter({ hasText: "Total cost basis" })).toContainText(
    "$1,850.00"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$12.33"
  );

  await page.getByRole("button", { name: "Add lot" }).click();
  await replaceValue(page.getByLabel("Buy price lot 3"), "8");
  await replaceValue(page.getByLabel("Cost basis lot 3"), "200");
  await expect(page.getByLabel("Shares lot 3")).toHaveValue("25");

  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "175"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Average price" })).toContainText(
    "$11.71"
  );

  await page.getByRole("button", { name: "Remove lot 2" }).click();
  await expect(page.locator(".summary-item").filter({ hasText: "Total shares" })).toContainText(
    "125"
  );
  await expect(page.locator(".summary-item").filter({ hasText: "Total cost basis" })).toContainText(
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
