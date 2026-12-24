import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

// Samsung's IME reports Done (65376) and Cancel (65385) instead of the remote
// Enter/Back, and the remote OK with the field focused is consumed by the TV
// to open that keyboard. The rename dialog used to accept only DOM Enter (13),
// so on a Samsung TV there was no remote key that could ever confirm it: every
// OK press just reopened the keyboard and the name could not be saved.

const stripModule = (source) =>
  source
    .replace(/^import [\s\S]*?from\s+["'][^"']+["'];\r?\n/gm, "")
    .replace(/^import\s+["'][^"']+["'];\r?\n/gm, "")
    .replace(/^export /gm, "");

const moduleSource = stripModule(
  await readFile(new URL("./menuEditorScreen.js", import.meta.url), "utf8")
);

function createScreen({ isTizen = true } = {}) {
  const updates = [];
  const input = {
    value: "Cinema",
    blurred: 0,
    focus() {},
    blur() {
      this.blurred += 1;
    },
    setSelectionRange() {}
  };
  const container = {
    innerHTML: "",
    querySelector: (selector) => (selector === ".menu-editor-dialog-input" ? input : null),
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  const context = vm.createContext({
    console,
    Platform: { isTizen: () => isTizen },
    I18n: { t: (key, _params, options) => options?.fallback ?? key },
    ScreenUtils: {
      show() {},
      hide() {},
      indexFocusables() {},
      moveFocus() {}
    },
    Router: {
      getCurrent: () => "menuEditor",
      back() {}
    },
    scrollFocusedIntoContainer() {},
    focusWithoutScroll() {},
    addonRepository: { getInstalledAddons: async () => [] },
    SidebarMenuStore: {
      get: () => ({ baseVisibility: {}, showCollectionRows: true }),
      getMenu: () => null,
      updateMenu: (id, patch) => {
        updates.push({ id, patch });
      }
    },
    SIDEBAR_BASE_ACTIONS: [],
    SIDEBAR_MENU_ICON_KEYS: [],
    buildSidebarMenuEntries: () => [],
    getSidebarMenuIcon: () => ({ viewBox: "0 0 24 24", markup: "" }),
    ROOT_SIDEBAR_ITEMS: [],
    DISCOVER_SIDEBAR_ITEM: {}
  });
  vm.runInContext(`${moduleSource}\nglobalThis.__api = MenuEditorScreen;`, context);

  const screen = Object.assign(Object.create(context.__api), {
    container,
    view: "list",
    focusIndex: 0,
    detailMenuId: "menu-1",
    dialog: { mode: "label", title: "Name", value: "Old name" },
    confirmDeleteId: null
  });
  return { screen, input, updates };
}

test("Samsung IME Done saves the rename dialog", () => {
  const { screen, updates } = createScreen();

  screen.onKeyDown({ keyCode: 65376, originalKeyCode: 65376, key: "", target: null });

  assert.equal(updates.length, 1, "IME Done must confirm the name like Enter");
  assert.equal(updates[0].id, "menu-1");
  assert.equal(updates[0].patch.label, "Cinema");
  assert.equal(screen.dialog, null, "the dialog must close after IME Done");
});

test("Samsung IME Cancel ends editing without discarding the typed name", () => {
  const { screen, input, updates } = createScreen();

  screen.onKeyDown({ keyCode: 65385, originalKeyCode: 65385, key: "", target: null });

  assert.equal(updates.length, 0, "IME Cancel must not save");
  assert.equal(input.blurred, 1, "IME Cancel must end the editing session");
  assert.equal(input.value, "Cinema", "the typed name must survive IME Cancel");
  assert.notEqual(screen.dialog, null, "the dialog must stay open for the next OK");
});

test("Enter still saves the rename dialog", () => {
  const { screen, updates } = createScreen();

  screen.onKeyDown({ keyCode: 13, originalKeyCode: 13, key: "Enter", target: null });

  assert.equal(updates.length, 1);
  assert.equal(updates[0].id, "menu-1");
  assert.equal(updates[0].patch.label, "Cinema");
  assert.equal(screen.dialog, null);
});

console.log("Menu editor rename dialog checks passed");
