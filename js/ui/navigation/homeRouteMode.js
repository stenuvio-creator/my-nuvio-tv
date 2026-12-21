// Shared route helpers for the Home screen family: the stock "home" tab and
// the custom sidebar menu pages both mount HomeScreen through the "menu"
// route (one entry per configured menu, selected by params.menuId).
import { Router } from "./routerState.js";

export function isHomeLikeRoute(routeName) {
  const route = String(routeName || "");
  return route === "home" || route === "menu";
}

// Menu id of the page currently open, or "" when the stock Home tab is active.
export function getActiveMenuId() {
  if (String(Router.getCurrent?.() || "") !== "menu") {
    return "";
  }
  return String(Router.currentParams?.menuId || "");
}
