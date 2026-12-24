import test from "node:test";
import assert from "node:assert/strict";

import { forkRouteEntries, getForkRouteAlias, isHomeLikeRoute } from "./forkRoutes.js";
import { Router } from "./routerState.js";

test("fork routes map menu pages to Home and the editor to its screen", () => {
  const homeScreen = { name: "HomeScreen" };
  const entries = forkRouteEntries(homeScreen);
  assert.equal(entries.menu, homeScreen, "menu pages reuse Home");
  assert.equal(typeof entries.menuEditor?.mount, "function", "menuEditor keeps its screen");
});

test("home-like routes cover home and menu", () => {
  assert.equal(isHomeLikeRoute("home"), true);
  assert.equal(isHomeLikeRoute("menu"), true);
  assert.equal(isHomeLikeRoute("catalogSeeAll"), false);
});

test("route alias follows the active menu", () => {
  const originalGetCurrent = Router.getCurrent;
  const originalParams = Router.currentParams;
  try {
    Router.getCurrent = () => "menu";
    Router.currentParams = { menuId: "films" };
    assert.equal(getForkRouteAlias(), "menu", "a custom menu page aliases to menu");
    Router.getCurrent = () => "home";
    Router.currentParams = {};
    assert.equal(getForkRouteAlias(), "home", "the stock Home tab aliases to home");
  } finally {
    Router.getCurrent = originalGetCurrent;
    Router.currentParams = originalParams;
  }
});
