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
  const markup = await readSource("js/ui/screens/settings/settingsLayoutMarkup.js");
  assert.ok(
    markup.includes("layout:menuEditor"),
    "settingsLayoutMarkup.js lost the Custom menus row"
  );
  const actions = await readSource("js/ui/screens/settings/settingsLayoutActions.js");
  assert.ok(
    actions.includes('set("layout:menuEditor"'),
    "settingsLayoutActions.js lost the Custom menus action"
  );
});

test("sidebar menu store is wired", async () => {
  const source = await readSource("js/data/local/sidebarMenuStore.js");
  assert.ok(
    source.includes("export const SIDEBAR_BASE_ACTIONS"),
    "sidebarMenuStore.js no longer exports SIDEBAR_BASE_ACTIONS"
  );
});
