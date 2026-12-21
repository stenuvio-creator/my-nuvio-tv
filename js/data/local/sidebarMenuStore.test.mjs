import assert from "node:assert/strict";
import { test } from "node:test";

globalThis.indexedDB = undefined;
globalThis.localStorage = (() => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    key: (index) => [...store.keys()][index],
    get length() {
      return store.size;
    }
  };
})();

const {
  SidebarMenuStore,
  normalizeSidebarMenuConfig,
  buildSidebarMenuEntries,
  getVisibleSidebarMenuEntries,
  getMenuAddonUrls
} = await import("./sidebarMenuStore.js");

function entryRefs(entries) {
  return entries.map((entry) => entry.ref);
}

test("defaults render every base action in source order with no menus", () => {
  SidebarMenuStore.reset();
  const entries = getVisibleSidebarMenuEntries();
  assert.deepEqual(
    entryRefs(entries),
    // Settings is pinned to the bottom of the sidebar.
    ["gotoHome", "gotoSearch", "gotoLibrary", "gotoCalendar", "gotoDiscover", "gotoSettings"],
    "a fresh profile shows the stock sidebar with Settings last"
  );
  assert.equal(
    entries.every((entry) => entry.kind === "base"),
    true
  );
});

test("addMenu normalizes label and icon and appends a visible entry", () => {
  SidebarMenuStore.reset();
  const created = SidebarMenuStore.addMenu({ label: "  Sport  ", icon: "sport" });
  assert.ok(created && created.id, "addMenu returns the stored menu");
  assert.equal(created.label, "Sport", "label is trimmed");
  assert.equal(created.icon, "sport");
  assert.equal(created.visible, true);
  assert.equal(created.addons.length, 0);

  const entries = SidebarMenuStore.getVisibleEntries();
  assert.ok(
    entries.some((entry) => entry.ref === `menu:${created.id}`),
    "the new menu entry is visible"
  );
  assert.equal(
    entries[entries.length - 1].ref,
    "gotoSettings",
    "Settings stays pinned below the new menu"
  );

  const badIcon = SidebarMenuStore.addMenu({ label: "X", icon: "does-not-exist" });
  assert.equal(badIcon.icon, "film", "unknown icon keys fall back to film");
  assert.equal(badIcon.showCollectionRows, null, "per-menu collections switch inherits global");
});

test("per-menu showCollectionRows is tri-state and persists explicit values", () => {
  SidebarMenuStore.reset();
  const menu = SidebarMenuStore.addMenu({ label: "Sport" });
  assert.equal(SidebarMenuStore.getMenu(menu.id).showCollectionRows, null, "defaults to inherit");

  SidebarMenuStore.updateMenu(menu.id, { showCollectionRows: false });
  assert.equal(SidebarMenuStore.getMenu(menu.id).showCollectionRows, false, "explicit hide");

  SidebarMenuStore.updateMenu(menu.id, { showCollectionRows: "x" });
  assert.equal(
    SidebarMenuStore.getMenu(menu.id).showCollectionRows,
    null,
    "junk resets to inherit"
  );
});

test("menu viewMode is rows by default and only 'flat' switches the page", () => {
  SidebarMenuStore.reset();
  const menu = SidebarMenuStore.addMenu({ label: "Film" });
  assert.equal(SidebarMenuStore.getMenu(menu.id).viewMode, "rows", "rows by default");

  SidebarMenuStore.updateMenu(menu.id, { viewMode: "flat" });
  assert.equal(SidebarMenuStore.getMenu(menu.id).viewMode, "flat", "flat persists");

  SidebarMenuStore.updateMenu(menu.id, { viewMode: "bogus" });
  assert.equal(SidebarMenuStore.getMenu(menu.id).viewMode, "rows", "junk falls back to rows");
});

test("per-page addon selection keeps order, dedupes and drops url-less entries", () => {
  SidebarMenuStore.reset();
  const menu = SidebarMenuStore.addMenu({ label: "Netflix" });
  SidebarMenuStore.setMenuAddons(menu.id, [
    { url: "https://a.example/manifest.json", catalogIds: ["movies", "movies"], label: "  A  " },
    { catalogIds: ["x"] },
    { url: "https://b.example/manifest.json", enabled: false },
    { url: "https://a.example/manifest.json", catalogIds: ["ignored"] }
  ]);
  const stored = SidebarMenuStore.getMenu(menu.id);
  assert.equal(stored.addons.length, 2, "deduped by url, url-less entry dropped");
  assert.equal(stored.addons[0].catalogIds.length, 1, "duplicate catalog ids collapse");
  assert.equal(stored.addons[0].catalogIds[0], "movies");
  assert.equal(stored.addons[0].label, "A");
  assert.deepEqual(
    getMenuAddonUrls(stored),
    ["https://a.example/manifest.json"],
    "disabled addons never reach the page"
  );
});

test("base items can be hidden without losing their order slot", () => {
  SidebarMenuStore.reset();
  SidebarMenuStore.setBaseVisibility("gotoCalendar", false);
  SidebarMenuStore.setBaseVisibility("gotoDiscover", false);
  const refs = SidebarMenuStore.getVisibleEntries().map((entry) => entry.ref);
  assert.equal(refs.includes("gotoCalendar"), false);
  assert.equal(refs.includes("gotoDiscover"), false);
  assert.equal(refs.includes("gotoHome"), true);

  assert.equal(
    SidebarMenuStore.setBaseVisibility("gotoNope", false),
    null,
    "unknown action rejected"
  );
  assert.equal(
    SidebarMenuStore.setBaseVisibility("gotoSettings", false),
    null,
    "Settings visibility is not editable"
  );
  assert.equal(
    SidebarMenuStore.getVisibleEntries().some((entry) => entry.ref === "gotoSettings"),
    true,
    "Settings always stays visible"
  );

  SidebarMenuStore.setBaseVisibility("gotoCalendar", true);
  assert.equal(
    SidebarMenuStore.getVisibleEntries().some((e) => e.ref === "gotoCalendar"),
    true
  );
});

test("custom order interleaves menus and drops stale or bogus refs", () => {
  SidebarMenuStore.reset();
  const first = SidebarMenuStore.addMenu({ label: "First" });
  const second = SidebarMenuStore.addMenu({ label: "Second" });
  SidebarMenuStore.setOrder([
    `menu:${second.id}`,
    "gotoHome",
    "menu:missing",
    "bogus",
    "gotoSearch"
  ]);
  const refs = entryRefs(buildSidebarMenuEntries(SidebarMenuStore.get()));
  assert.deepEqual(refs.slice(0, 2), [`menu:${second.id}`, "gotoHome"]);
  assert.equal(refs.includes("menu:missing"), false, "stale menu ref dropped");
  assert.equal(refs.includes("bogus"), false, "unknown base ref dropped");
  assert.equal(
    refs[refs.length - 1],
    "gotoSettings",
    "Settings is always pinned to the very bottom"
  );
  assert.equal(refs[refs.length - 2], `menu:${first.id}`, "unordered menu appended above Settings");
  assert.equal(refs.indexOf("gotoSearch"), 2);
});

test("removeMenu clears the menu and its order ref", () => {
  SidebarMenuStore.reset();
  const menu = SidebarMenuStore.addMenu({ label: "Temp" });
  SidebarMenuStore.setOrder(["gotoHome", `menu:${menu.id}`]);
  assert.equal(SidebarMenuStore.removeMenu(menu.id), true);
  assert.equal(SidebarMenuStore.getMenu(menu.id), null);
  const config = SidebarMenuStore.get();
  assert.equal(config.menus.length, 0);
  assert.equal(config.order.includes(`menu:${menu.id}`), false);
  assert.equal(SidebarMenuStore.removeMenu(menu.id), false, "second removal is a no-op");
});

test("normalizeSidebarMenuConfig repairs junk input", () => {
  const normalized = normalizeSidebarMenuConfig({
    menus: [null, {}, { id: "x", icon: "nope", label: null }, { id: "x" }],
    order: ["gotoHome", "gotoHome", "menu:x", "menu:x"],
    baseVisibility: { gotoSearch: false, bogus: false }
  });
  assert.equal(normalized.menus.length, 1, "menu without id dropped, duplicate ids collapse");
  assert.equal(normalized.menus[0].icon, "film");
  assert.equal(normalized.menus[0].label, "Menu", "non-string label falls back");
  assert.deepEqual(normalized.order, ["gotoHome", "menu:x"], "duplicates collapsed");
  assert.equal(normalized.baseVisibility.gotoSearch, false);
  assert.equal("bogus" in normalized.baseVisibility, false, "unknown keys not carried");
  assert.equal(normalizeSidebarMenuConfig(null).menus.length, 0);
});

test("showCollectionRows defaults to visible and only an explicit false hides rows", () => {
  SidebarMenuStore.reset();
  assert.equal(SidebarMenuStore.get().showCollectionRows, true, "collections visible by default");

  SidebarMenuStore.setConfig({ showCollectionRows: false });
  assert.equal(SidebarMenuStore.get().showCollectionRows, false, "toggle persists");

  SidebarMenuStore.setConfig({ showCollectionRows: "yes" });
  assert.equal(SidebarMenuStore.get().showCollectionRows, true, "junk values fall back to visible");

  assert.equal(
    normalizeSidebarMenuConfig({ showCollectionRows: false }).showCollectionRows,
    false,
    "normalize keeps an explicit false"
  );
});

test("menus are isolated per profile", () => {
  SidebarMenuStore.reset();
  SidebarMenuStore.reset({ profileId: "2" });
  const before = SidebarMenuStore.getVisibleEntries({ profileId: "1" }).length;
  SidebarMenuStore.addMenu({ label: "Profile2Menu" }, { profileId: "2" });
  assert.equal(
    SidebarMenuStore.getVisibleEntries({ profileId: "1" }).length,
    before,
    "profile 1 sidebar unchanged"
  );
  const second = SidebarMenuStore.getVisibleEntries({ profileId: "2" });
  assert.ok(second.some((entry) => entry.kind === "menu" && entry.menu.label === "Profile2Menu"));
});
