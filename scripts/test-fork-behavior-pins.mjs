import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const rootUrl = new URL("..", import.meta.url);

async function readSource(relativePath) {
  return readFile(new URL(relativePath, rootUrl), "utf8");
}

test("router keeps the fork routes", async () => {
  const source = await readSource("js/ui/navigation/router.js");
  assert.ok(source.includes("menuEditor"), "router.js lost the menuEditor route");
  assert.ok(
    source.includes("menu: HomeScreen"),
    "router.js lost the menu route for custom sidebar menus"
  );
});

test("settings keeps the Custom menus entry", async () => {
  const rows = await readSource("js/ui/screens/settings/settingsForkRows.js");
  assert.ok(rows.includes("layout:menuEditor"), "settingsForkRows.js lost the Custom menus row");
  assert.ok(
    rows.includes('set("layout:menuEditor"'),
    "settingsForkRows.js lost the Custom menus action"
  );
  const markup = await readSource("js/ui/screens/settings/settingsLayoutMarkup.js");
  assert.ok(
    markup.includes("settingsForkLayoutRowsHtml("),
    "settingsLayoutMarkup.js lost the fork rows seam call"
  );
  const actions = await readSource("js/ui/screens/settings/settingsLayoutActions.js");
  assert.ok(
    actions.includes("registerSettingsForkActions("),
    "settingsLayoutActions.js lost the fork actions seam call"
  );
});

test("sidebar menu store is wired", async () => {
  const source = await readSource("js/data/local/sidebarMenuStore.js");
  assert.ok(
    source.includes("export const SIDEBAR_BASE_ACTIONS"),
    "sidebarMenuStore.js no longer exports SIDEBAR_BASE_ACTIONS"
  );
});
