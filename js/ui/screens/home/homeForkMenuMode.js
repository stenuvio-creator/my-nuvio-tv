import { getActiveMenuId } from "../../navigation/homeRouteMode.js";
import { SidebarMenuStore } from "../../../data/local/sidebarMenuStore.js";

// Fork seam: the fork's custom-menu rules for the Home screen family.
// Upstream-owned home files only call in here, so menu logic never edits them
// and upstream syncs cannot conflict on it.

// Custom menu pages never reuse rows loaded for a different target (the stock
// Home tab or another menu): a menu id change forces the cold path. The cold
// load also remembers its target on the screen, so a later mount only reuses
// rows when the target is unchanged. A menu page can additionally turn Continue
// Watching off; the allowance is recorded on the screen and its surface is
// reset so the menu never populates it.
export function resetHomeForMenuChange(screen) {
  const menuId = getActiveMenuId();
  if (menuId !== String(screen.loadedMenuId || "")) {
    screen.hasLoadedOnce = false;
    screen.hasAppliedInitialContinueWatchingFocus = false;
    screen.savedFocusStates = {};
  }
  screen.loadedMenuId = menuId;
  const continueWatchingAllowed =
    !menuId || SidebarMenuStore.getMenu(menuId)?.includeContinueWatching !== false;
  screen.menuContinueWatchingAllowed = continueWatchingAllowed;
  if (!continueWatchingAllowed) {
    screen.continueWatchingDisplay = [];
    screen.continueWatchingLoading = false;
    screen.continueWatchingInitialResolved = true;
    screen.continueWatchingHydratedFromSnapshot = false;
  }
}

// Flat menu pages always render through the grid pipeline.
export function isFlatMenuLayout(menuId) {
  return Boolean(menuId) && SidebarMenuStore.getMenu(menuId)?.viewMode === "flat";
}
