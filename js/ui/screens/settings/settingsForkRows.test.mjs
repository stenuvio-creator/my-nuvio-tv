import test from "node:test";
import assert from "node:assert/strict";

import { registerSettingsForkActions, settingsForkLayoutRowsHtml } from "./settingsForkRows.js";

test("renders the Custom menus row with the live count", () => {
  const menuCount = 3;
  const html = settingsForkLayoutRowsHtml(
    (row) => `<div data-focus-key="${row.focusKey}">${row.value}</div>`,
    { menuCount }
  );
  assert.ok(html.includes("layout:menuEditor"));
  assert.ok(html.includes(String(menuCount)));
});

test("registers the menu editor action", () => {
  const actionMap = new Map();
  const navigations = [];
  registerSettingsForkActions(actionMap, {
    navigate: (route) => navigations.push(route)
  });
  assert.ok(actionMap.has("layout:menuEditor"));
  actionMap.get("layout:menuEditor")();
  assert.deepEqual(navigations, ["menuEditor"]);
});
