import { MenuEditorScreen } from "../screens/menuEditor/menuEditorScreen.js";
import { getActiveMenuId } from "./homeRouteMode.js";

// Fork seam: the fork's extra router entries and route helpers. Upstream-owned
// router/home files only call in here, so fork routing never edits them and
// upstream syncs cannot conflict on it.
export function forkRouteEntries(homeScreen) {
  return {
    // Custom sidebar menu pages reuse the Home screen (rows filtered by the
    // menu's addon selection, params.menuId picks the menu).
    menu: homeScreen,
    menuEditor: MenuEditorScreen
  };
}

export function isHomeLikeRoute(routeName) {
  const route = String(routeName || "");
  return route === "home" || route === "menu";
}

// Route name of the page currently open: "menu" while a custom sidebar menu
// page is active, "home" for the stock Home tab.
export function getForkRouteAlias() {
  return getActiveMenuId() ? "menu" : "home";
}
