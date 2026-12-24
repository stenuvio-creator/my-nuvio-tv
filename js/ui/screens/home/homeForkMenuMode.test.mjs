import test from "node:test";
import assert from "node:assert/strict";

import { isFlatMenuLayout, resetHomeForMenuChange } from "./homeForkMenuMode.js";
import { Router } from "../../navigation/routerState.js";
import { SidebarMenuStore } from "../../../data/local/sidebarMenuStore.js";

function stubActiveMenu(menuId) {
  const originalGetCurrent = Router.getCurrent;
  const originalParams = Router.currentParams;
  Router.getCurrent = () => (menuId ? "menu" : "home");
  Router.currentParams = menuId ? { menuId } : {};
  return () => {
    Router.getCurrent = originalGetCurrent;
    Router.currentParams = originalParams;
  };
}

function stubMenuStore(menusById) {
  const originalGetMenu = SidebarMenuStore.getMenu;
  SidebarMenuStore.getMenu = (menuId) => menusById[String(menuId)] || null;
  return () => {
    SidebarMenuStore.getMenu = originalGetMenu;
  };
}

test("menu change resets home caches", () => {
  const restoreStore = stubMenuStore({
    films: { id: "films", includeContinueWatching: true },
    shows: { id: "shows", includeContinueWatching: false }
  });
  try {
    const restoreFilms = stubActiveMenu("films");
    const fakeScreen = {
      loadedMenuId: "shows",
      hasLoadedOnce: true,
      hasAppliedInitialContinueWatchingFocus: true,
      savedFocusStates: { classic: { rowKey: "row-1" } }
    };
    resetHomeForMenuChange(fakeScreen);
    assert.equal(fakeScreen.hasLoadedOnce, false, "rows loaded for the old target are dropped");
    assert.deepEqual(fakeScreen.savedFocusStates, {}, "saved focus states are cleared");
    assert.equal(fakeScreen.loadedMenuId, "films", "the new target is remembered");
    restoreFilms();

    // The same reset drops Continue Watching when the menu turns it off, and
    // records the allowance for the load gate.
    const restoreShows = stubActiveMenu("shows");
    const cwScreen = {
      loadedMenuId: "shows",
      continueWatchingDisplay: [{ id: "stale" }],
      continueWatchingLoading: true,
      continueWatchingInitialResolved: false,
      continueWatchingHydratedFromSnapshot: true
    };
    resetHomeForMenuChange(cwScreen);
    assert.equal(cwScreen.menuContinueWatchingAllowed, false, "the menu hides Continue Watching");
    assert.deepEqual(
      cwScreen.continueWatchingDisplay,
      [],
      "the Continue Watching surface is dropped"
    );
    assert.equal(cwScreen.continueWatchingLoading, false);
    assert.equal(cwScreen.continueWatchingInitialResolved, true);
    assert.equal(cwScreen.continueWatchingHydratedFromSnapshot, false);
    restoreShows();
  } finally {
    restoreStore();
  }
});

test("flat menu layout is grid", () => {
  const restoreStore = stubMenuStore({
    flat: { id: "flat", viewMode: "flat" },
    rows: { id: "rows", viewMode: "rows" }
  });
  try {
    assert.equal(isFlatMenuLayout("flat"), true, "a flat menu renders through the grid pipeline");
    assert.equal(isFlatMenuLayout("rows"), false, "a rows menu keeps its layout");
    assert.equal(isFlatMenuLayout(""), false, "the stock Home tab is not a flat menu");
  } finally {
    restoreStore();
  }
});
