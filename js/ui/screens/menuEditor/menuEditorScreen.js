import { I18n } from "../../../i18n/index.js";
import { Platform } from "../../../platform/index.js";
import { ScreenUtils } from "../../navigation/screen.js";
import { Router } from "../../navigation/routerState.js";
import { scrollFocusedIntoContainer } from "../../navigation/scrollFocusedIntoContainer.js";
import { focusWithoutScroll } from "../../navigation/focusWithoutScroll.js";
import { addonRepository } from "../../../data/repository/addonRepository.js";
import {
  SidebarMenuStore,
  SIDEBAR_BASE_ACTIONS,
  SIDEBAR_MENU_ICON_KEYS,
  buildSidebarMenuEntries
} from "../../../data/local/sidebarMenuStore.js";
import { getSidebarMenuIcon } from "../../components/sidebarMenuIcons.js";
import {
  ROOT_SIDEBAR_ITEMS,
  DISCOVER_SIDEBAR_ITEM
} from "../../components/sidebarNavigationHelpers-01-root-sidebar-items.js";

function t(key, fallback = key) {
  return I18n.t(key, {}, { fallback });
}

function escapeHtml(value = "") {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function baseActionLabel(action) {
  const item = [...ROOT_SIDEBAR_ITEMS, DISCOVER_SIDEBAR_ITEM].find(
    (candidate) => candidate.action === action
  );
  if (!item) {
    return action;
  }
  return I18n.t(item.labelKey, {}, { fallback: item.label || item.route || action });
}

export const MenuEditorScreen = {
  container: null,
  view: "list",
  focusIndex: 0,
  detailMenuId: null,
  dialog: null,
  confirmDeleteId: null,
  catalogAddonUrl: null,
  addonsFocusIndex: 0,
  installedAddons: [],
  onClickBound: null,
  dialogKeyInterceptor: null,

  async mount() {
    this.container = document.getElementById("menuEditor");
    ScreenUtils.show(this.container);
    this.view = "list";
    this.focusIndex = 0;
    this.detailMenuId = null;
    this.dialog = null;
    this.confirmDeleteId = null;
    this.catalogAddonUrl = null;
    this.addonsFocusIndex = 0;
    this.render();
    if (this.onClickBound) {
      this.container.removeEventListener("click", this.onClickBound);
    }
    this.onClickBound = this.onClick.bind(this);
    this.container.addEventListener("click", this.onClickBound);
    this.loadInstalledAddons();
  },

  async loadInstalledAddons() {
    try {
      const addons = await addonRepository.getInstalledAddons({
        includeMediaServers: true,
        cacheOnly: true
      });
      if (Router.getCurrent() !== "menuEditor") {
        return;
      }
      this.installedAddons = Array.isArray(addons) ? addons : [];
      this.render();
    } catch (error) {
      console.warn("Menu editor could not load installed addons", error);
    }
  },

  getDetailMenu() {
    return this.detailMenuId ? SidebarMenuStore.getMenu(this.detailMenuId) : null;
  },

  buildListRows() {
    const rows = [];
    const config = SidebarMenuStore.get();
    rows.push({ header: true, title: t("menu_editor_section_sidebar", "Sidebar items") });
    SIDEBAR_BASE_ACTIONS.forEach((action) => {
      if (action === "gotoSettings") {
        // Pinned row added at the very bottom of the list.
        return;
      }
      const visible = config.baseVisibility[action] !== false;
      rows.push({
        action: "toggleBase",
        actionValue: action,
        title: baseActionLabel(action),
        value: visible
          ? t("menu_editor_value_shown", "Shown")
          : t("menu_editor_value_hidden", "Hidden")
      });
    });
    rows.push({ header: true, title: t("menu_editor_section_home", "Home") });
    rows.push({
      action: "toggleCollectionRows",
      title: t("menu_editor_action_collection_rows", "Collection rows"),
      value:
        config.showCollectionRows !== false
          ? t("menu_editor_value_shown", "Shown")
          : t("menu_editor_value_hidden", "Hidden")
    });
    rows.push({ header: true, title: t("menu_editor_section_menus", "Custom menus") });
    rows.push({
      action: "addMenu",
      title: t("menu_editor_action_add_menu", "Add menu"),
      value: "+"
    });
    const entries = buildSidebarMenuEntries(config);
    let menuCount = 0;
    entries.forEach((entry) => {
      if (entry.kind !== "menu") {
        return;
      }
      menuCount += 1;
      const menu = entry.menu;
      rows.push({
        action: "openMenu",
        menuId: menu.id,
        icon: menu.icon,
        title: menu.label,
        value: menu.visible
          ? t("menu_editor_value_shown", "Shown")
          : t("menu_editor_value_hidden", "Hidden"),
        hint: t("menu_editor_row_move_hint", "Left/Right to move")
      });
    });
    if (!menuCount) {
      rows.push({
        action: "noop",
        title: t("menu_editor_empty_menus", "No menus yet. Choose Add menu."),
        muted: true
      });
    }
    rows.push({
      action: "noop",
      title: baseActionLabel("gotoSettings"),
      value: t("menu_editor_value_always_last", "Always last"),
      muted: true
    });
    return rows;
  },

  buildDetailRows() {
    const menu = this.getDetailMenu();
    if (!menu) {
      return [];
    }
    const globalCollectionsVisible = SidebarMenuStore.get().showCollectionRows !== false;
    const collectionsVisible =
      menu.showCollectionRows != null
        ? menu.showCollectionRows !== false
        : globalCollectionsVisible;
    const rows = [
      { header: true, title: menu.label },
      {
        action: "editLabel",
        title: t("menu_editor_action_name", "Name"),
        value: menu.label
      },
      {
        action: "openIcons",
        title: t("menu_editor_action_icon", "Icon"),
        icon: menu.icon,
        value: menu.icon ? menu.icon.charAt(0).toUpperCase() + menu.icon.slice(1) : ""
      },
      {
        action: "toggleMenuVisible",
        title: t("menu_editor_action_visible", "Show in sidebar"),
        value: menu.visible ? t("menu_editor_value_on", "On") : t("menu_editor_value_off", "Off")
      },
      {
        action: "toggleHero",
        title: t("menu_editor_action_hero", "Hero section"),
        value: menu.includeHero
          ? t("menu_editor_value_on", "On")
          : t("menu_editor_value_off", "Off")
      },
      {
        action: "toggleContinueWatching",
        title: t("menu_editor_action_continue_watching", "Continue Watching"),
        value: menu.includeContinueWatching
          ? t("menu_editor_value_on", "On")
          : t("menu_editor_value_off", "Off")
      },
      {
        action: "toggleMenuCollectionRows",
        title: t("menu_editor_action_collection_rows", "Collection rows"),
        value: collectionsVisible
          ? t("menu_editor_value_shown", "Shown")
          : t("menu_editor_value_hidden", "Hidden")
      },
      {
        action: "togglePageView",
        title: t("menu_editor_action_page_view", "Page view"),
        value:
          menu.viewMode === "flat"
            ? t("menu_editor_value_flat_grid", "Flat grid")
            : t("menu_editor_value_rows", "Rows")
      },
      {
        action: "openAddons",
        title: t("menu_editor_action_addons", "Addons on this page"),
        value: menu.addons.length
          ? String(menu.addons.length)
          : t("menu_editor_value_all_addons", "All")
      },
      {
        action: "moveMenuUp",
        title: t("menu_editor_action_move_up", "Move up in sidebar"),
        value: "↑"
      },
      {
        action: "moveMenuDown",
        title: t("menu_editor_action_move_down", "Move down in sidebar"),
        value: "↓"
      },
      {
        action: "deleteMenu",
        title:
          this.confirmDeleteId === menu.id
            ? t("menu_editor_confirm_delete", "Press OK again to delete")
            : t("menu_editor_action_delete", "Delete menu"),
        danger: this.confirmDeleteId === menu.id
      }
    ];
    return rows;
  },

  buildAddonRows() {
    const menu = this.getDetailMenu();
    if (!menu) {
      return [];
    }
    const selectedUrls = new Set(menu.addons.map((entry) => entry.url));
    const explicit = menu.addons.length > 0;
    const rows = [
      { header: true, title: t("menu_editor_addons_header", "Addons") },
      {
        action: "selectAllAddons",
        title: t("menu_editor_action_all_addons", "Use all addons"),
        value: t("menu_editor_value_reset", "Reset")
      }
    ];
    if (!this.installedAddons.length) {
      rows.push({
        action: "noop",
        title: t("menu_editor_no_addons", "No installed addons found."),
        muted: true
      });
      return rows;
    }
    this.installedAddons.forEach((addon) => {
      const url = String(addon.baseUrl || "");
      if (!url) {
        return;
      }
      const entry = menu.addons.find((item) => item.url === url);
      const checked = explicit ? selectedUrls.has(url) : true;
      const restrictedRows = entry && Array.isArray(entry.catalogIds) ? entry.catalogIds.length : 0;
      rows.push({
        action: "toggleAddon",
        actionValue: url,
        title: addon.displayName || addon.name || url,
        hint: t("menu_editor_row_catalogs_hint", "Right: rows"),
        value: checked ? (restrictedRows ? `✓ ${restrictedRows}` : "✓") : "–"
      });
    });
    return rows;
  },

  buildCatalogRows() {
    const menu = this.getDetailMenu();
    const addon = this.installedAddons.find(
      (candidate) => String(candidate.baseUrl || "") === this.catalogAddonUrl
    );
    if (!menu || !addon) {
      return [];
    }
    const url = String(addon.baseUrl || "");
    const entry = menu.addons.find((item) => item.url === url);
    const catalogs = (Array.isArray(addon.catalogs) ? addon.catalogs : []).filter((catalog) =>
      String(catalog?.id || "")
    );
    const restricted = Boolean(entry && Array.isArray(entry.catalogIds) && entry.catalogIds.length);
    const selected = new Set(
      restricted ? entry.catalogIds.map(String) : catalogs.map((catalog) => String(catalog.id))
    );
    const rows = [
      { header: true, title: addon.displayName || addon.name || url },
      {
        action: "resetCatalogs",
        title: t("menu_editor_action_all_rows", "All rows of this addon"),
        value: restricted ? t("menu_editor_value_reset", "Reset") : t("menu_editor_value_on", "On")
      }
    ];
    if (!catalogs.length) {
      rows.push({
        action: "noop",
        title: t("menu_editor_no_catalogs", "This addon exposes no rows."),
        muted: true
      });
      return rows;
    }
    catalogs.forEach((catalog) => {
      const id = String(catalog.id);
      rows.push({
        action: "toggleCatalog",
        actionValue: id,
        title: catalog.name || id,
        value: selected.has(id) ? "✓" : "–"
      });
    });
    return rows;
  },

  buildIconRows() {
    const menu = this.getDetailMenu();
    if (!menu) {
      return [];
    }
    const rows = [{ header: true, title: t("menu_editor_icons_header", "Choose an icon") }];
    SIDEBAR_MENU_ICON_KEYS.forEach((key) => {
      rows.push({
        action: "selectIcon",
        actionValue: key,
        icon: key,
        title: key.charAt(0).toUpperCase() + key.slice(1),
        value: menu.icon === key ? "✓" : ""
      });
    });
    return rows;
  },

  currentRows() {
    if (this.view === "detail") {
      return this.buildDetailRows();
    }
    if (this.view === "icons") {
      return this.buildIconRows();
    }
    if (this.view === "catalogs") {
      return this.buildCatalogRows();
    }
    if (this.view === "addons") {
      return this.buildAddonRows();
    }
    return this.buildListRows();
  },

  render() {
    if (!this.container) {
      return;
    }
    const rows = this.currentRows();
    const titleByView = {
      list: t("menu_editor_title", "Navigation menus"),
      detail: t("menu_editor_detail_title", "Menu"),
      icons: t("menu_editor_icons_title", "Icon"),
      catalogs: t("menu_editor_catalogs_title", "Rows"),
      addons: t("menu_editor_addons_title", "Addons")
    };
    let body = "";
    rows.forEach((row) => {
      if (row.header) {
        body += `<div class="menu-editor-header">${escapeHtml(row.title)}</div>`;
        return;
      }
      const icon = row.icon
        ? (() => {
            const svg = getSidebarMenuIcon(row.icon);
            return `<span class="menu-editor-row-icon"><svg viewBox="${escapeHtml(
              svg.viewBox
            )}" aria-hidden="true">${svg.markup}</svg></span>`;
          })()
        : "";
      body += `
        <button class="menu-editor-row focusable${row.muted ? " muted" : ""}${
          row.danger ? " danger" : ""
        }"
                data-editor-action="${escapeHtml(row.action)}"
                data-editor-value="${escapeHtml(row.actionValue || "")}"
                data-editor-menu="${escapeHtml(row.menuId || "")}"
                ${row.action === "noop" ? 'aria-disabled="true"' : ""}>
          ${icon}
          <span class="menu-editor-row-title">${escapeHtml(row.title)}</span>
          ${row.hint ? `<span class="menu-editor-row-hint">${escapeHtml(row.hint)}</span>` : ""}
          <span class="menu-editor-row-value">${escapeHtml(row.value || "")}</span>
        </button>`;
    });

    const dialog = this.dialog
      ? `
      <div class="menu-editor-dialog-backdrop">
        <div class="menu-editor-dialog">
          <div class="menu-editor-dialog-title">${escapeHtml(this.dialog.title)}</div>
          <input class="menu-editor-dialog-input focusable"
                 type="text"
                 maxlength="48"
                 autocomplete="off"
                 spellcheck="false"
                 value="${escapeHtml(this.dialog.value)}" />
          <div class="menu-editor-dialog-hint">${escapeHtml(
            t(
              "menu_editor_dialog_hint",
              "Type the name, then press Done or Enter to save. Back cancels."
            )
          )}</div>
        </div>
      </div>`
      : "";

    const backLabel =
      this.view === "catalogs"
        ? t("menu_editor_back_addons", "Back to addons")
        : this.view === "addons" || this.view === "icons"
          ? t("menu_editor_back_detail", "Back to menu")
          : this.view === "detail"
            ? t("menu_editor_back_list", "Back to list")
            : t("menu_editor_back_settings", "Back");

    this.container.innerHTML = `
      <main class="menu-editor-screen">
        <header class="menu-editor-topbar">
          <h1>${escapeHtml(titleByView[this.view] || titleByView.list)}</h1>
          <span class="menu-editor-back focusable" data-editor-action="back">${escapeHtml(
            backLabel
          )}</span>
        </header>
        <div class="menu-editor-list">${body}</div>
      </main>
      ${dialog}`;

    ScreenUtils.indexFocusables(this.container);
    this.restoreFocus();
    if (this.dialog) {
      const input = this.container.querySelector(".menu-editor-dialog-input");
      if (input) {
        input.focus();
        const length = String(input.value || "").length;
        try {
          input.setSelectionRange(length, length);
        } catch (_) {}
      }
      this.bindDialogKeyInterceptor();
    } else {
      this.unbindDialogKeyInterceptor();
    }
  },

  restoreFocus() {
    const nodes = Array.from(this.container?.querySelectorAll(".focusable") || []);
    if (!nodes.length) {
      return;
    }
    const index = Math.max(0, Math.min(this.focusIndex, nodes.length - 1));
    this.focusIndex = index;
    nodes.forEach((node, nodeIndex) => {
      node.classList.toggle("focused", nodeIndex === index);
    });
    focusWithoutScroll(nodes[index]);
    this.revealFocused();
  },

  revealFocused() {
    const scroller = this.container?.querySelector(".menu-editor-list");
    const row = this.container?.querySelector(".focusable.focused");
    if (!scroller || !row) {
      return;
    }
    scrollFocusedIntoContainer(scroller, row, { pad: 12 });
  },

  rememberFocus() {
    const focused = this.container?.querySelector(".focusable.focused");
    if (focused?.dataset?.index != null) {
      this.focusIndex = Number(focused.dataset.index) || 0;
    }
  },

  getRouteStateKey() {
    return "menuEditor";
  },

  // --- actions ------------------------------------------------------------

  handleAction(action, { value = "", menuId = "" } = {}) {
    switch (action) {
      case "noop":
        return;
      case "back":
        this.goBack();
        break;
      case "toggleBase": {
        const config = SidebarMenuStore.get();
        SidebarMenuStore.setBaseVisibility(value, config.baseVisibility[value] === false);
        break;
      }
      case "toggleCollectionRows": {
        const current = SidebarMenuStore.get();
        SidebarMenuStore.setConfig({ showCollectionRows: current.showCollectionRows === false });
        break;
      }
      case "addMenu": {
        const created = SidebarMenuStore.addMenu({
          label: t("menu_editor_new_menu", "New menu"),
          icon: "film"
        });
        if (created) {
          this.view = "detail";
          this.detailMenuId = created.id;
          this.focusIndex = 0;
          this.confirmDeleteId = null;
        }
        break;
      }
      case "openMenu":
        this.listFocusIndex = this.focusIndex;
        this.view = "detail";
        this.detailMenuId = menuId;
        this.focusIndex = 0;
        this.confirmDeleteId = null;
        break;
      case "editLabel": {
        const menu = this.getDetailMenu();
        if (menu) {
          this.dialog = {
            mode: "label",
            title: t("menu_editor_action_name", "Name"),
            value: menu.label
          };
        }
        break;
      }
      case "openIcons":
        this.detailFocusIndex = this.focusIndex;
        this.view = "icons";
        this.focusIndex = 0;
        break;
      case "selectIcon": {
        const iconMenu = this.getDetailMenu();
        if (iconMenu) {
          SidebarMenuStore.updateMenu(iconMenu.id, { icon: value });
        }
        this.view = "detail";
        this.focusIndex = this.detailFocusIndex || 0;
        break;
      }
      case "toggleMenuCollectionRows": {
        const menu = this.getDetailMenu();
        if (menu) {
          const globalVisible = SidebarMenuStore.get().showCollectionRows !== false;
          const effective =
            menu.showCollectionRows != null ? menu.showCollectionRows !== false : globalVisible;
          SidebarMenuStore.updateMenu(menu.id, { showCollectionRows: !effective });
        }
        break;
      }
      case "moveMenuUp":
      case "moveMenuDown": {
        const menu = this.getDetailMenu();
        if (menu) {
          this.swapMenu(menu.id, action === "moveMenuUp" ? -1 : 1);
        }
        break;
      }
      case "openCatalogs": {
        const menu = this.getDetailMenu();
        const url = String(value || "");
        if (!menu || !url) {
          break;
        }
        this.addonsFocusIndex = this.focusIndex;
        // Configuring rows implies the addon participates in this page: make
        // the selection explicit so the empty-means-all rule does not flip.
        if (!menu.addons.some((item) => item.url === url)) {
          SidebarMenuStore.updateMenu(menu.id, { addons: [...menu.addons, { url }] });
        }
        this.catalogAddonUrl = url;
        this.view = "catalogs";
        this.focusIndex = 0;
        break;
      }
      case "resetCatalogs": {
        const menu = this.getDetailMenu();
        if (menu && this.catalogAddonUrl) {
          const url = this.catalogAddonUrl;
          const addons = menu.addons.map((item) =>
            item.url === url ? { ...item, catalogIds: [] } : item
          );
          SidebarMenuStore.updateMenu(menu.id, { addons });
        }
        break;
      }
      case "toggleCatalog":
        this.toggleCatalog(value);
        break;
      case "toggleMenuVisible": {
        const menu = this.getDetailMenu();
        if (menu) {
          SidebarMenuStore.updateMenu(menu.id, { visible: !menu.visible });
        }
        break;
      }
      case "toggleHero": {
        const menu = this.getDetailMenu();
        if (menu) {
          SidebarMenuStore.updateMenu(menu.id, { includeHero: !menu.includeHero });
        }
        break;
      }
      case "toggleContinueWatching": {
        const menu = this.getDetailMenu();
        if (menu) {
          SidebarMenuStore.updateMenu(menu.id, {
            includeContinueWatching: !menu.includeContinueWatching
          });
        }
        break;
      }
      case "togglePageView": {
        const menu = this.getDetailMenu();
        if (menu) {
          SidebarMenuStore.updateMenu(menu.id, {
            viewMode: menu.viewMode === "flat" ? "rows" : "flat"
          });
        }
        break;
      }
      case "openAddons":
        this.view = "addons";
        this.focusIndex = 0;
        break;
      case "deleteMenu": {
        const menu = this.getDetailMenu();
        if (!menu) {
          break;
        }
        if (this.confirmDeleteId !== menu.id) {
          this.confirmDeleteId = menu.id;
          break;
        }
        SidebarMenuStore.removeMenu(menu.id);
        this.confirmDeleteId = null;
        this.view = "list";
        this.detailMenuId = null;
        this.focusIndex = this.listFocusIndex || 0;
        break;
      }
      case "selectAllAddons": {
        const menu = this.getDetailMenu();
        if (menu) {
          SidebarMenuStore.setMenuAddons(menu.id, []);
        }
        break;
      }
      case "toggleAddon":
        this.toggleAddon(value);
        break;
      default:
        return;
    }
    this.render();
  },

  toggleAddon(url) {
    const menu = this.getDetailMenu();
    if (!menu || !url) {
      return;
    }
    const installedUrls = this.installedAddons
      .map((addon) => String(addon.baseUrl || ""))
      .filter(Boolean);
    const existingByUrl = new Map(menu.addons.map((entry) => [entry.url, entry]));
    // An empty list means "all addons": the first uncheck materializes the
    // full explicit list minus that addon.
    const selected = menu.addons.length
      ? menu.addons.map((entry) => entry.url)
      : [...installedUrls];
    const next = selected.includes(url)
      ? selected.filter((entryUrl) => entryUrl !== url)
      : [...selected, url];
    if (installedUrls.length > 0 && next.length >= installedUrls.length) {
      SidebarMenuStore.setMenuAddons(menu.id, []);
      return;
    }
    SidebarMenuStore.setMenuAddons(
      menu.id,
      next.map((entryUrl) => existingByUrl.get(entryUrl) || { url: entryUrl })
    );
  },

  toggleCatalog(catalogId) {
    const menu = this.getDetailMenu();
    const url = this.catalogAddonUrl;
    const addon = this.installedAddons.find((candidate) => String(candidate.baseUrl || "") === url);
    if (!menu || !url || !addon || !catalogId) {
      return;
    }
    const allIds = (Array.isArray(addon.catalogs) ? addon.catalogs : [])
      .map((catalog) => String(catalog?.id || ""))
      .filter(Boolean);
    const entry = menu.addons.find((item) => item.url === url);
    // An empty catalogIds list means every row: the first uncheck materializes
    // the full list minus that row (same rule as the addon selection).
    const current =
      entry && Array.isArray(entry.catalogIds) && entry.catalogIds.length
        ? entry.catalogIds.map(String)
        : [...allIds];
    let next = current.includes(catalogId)
      ? current.filter((id) => id !== catalogId)
      : [...current, catalogId];
    if (allIds.length && next.length >= allIds.length) {
      next = [];
    }
    const addons = menu.addons.map((item) =>
      item.url === url ? { ...item, catalogIds: next } : item
    );
    SidebarMenuStore.updateMenu(menu.id, { addons });
  },

  swapMenu(menuId, delta) {
    const refs = buildSidebarMenuEntries(SidebarMenuStore.get()).map((entry) => entry.ref);
    const ref = `menu:${menuId}`;
    const index = refs.indexOf(ref);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= refs.length) {
      return false;
    }
    // Settings is pinned to the bottom: a menu can never move past it.
    if (refs[target] === "gotoSettings") {
      return false;
    }
    refs.splice(index, 1);
    refs.splice(target, 0, ref);
    SidebarMenuStore.setOrder(refs);
    return true;
  },

  moveMenu(menuId, delta) {
    if (!this.swapMenu(menuId, delta)) {
      return;
    }
    this.render();
    const nodes = Array.from(this.container?.querySelectorAll(".focusable") || []);
    const focusTarget = nodes.findIndex((node) => node.dataset.editorMenu === menuId);
    if (focusTarget >= 0) {
      this.focusIndex = focusTarget;
      this.restoreFocus();
    }
  },

  saveDialog() {
    const input = this.container?.querySelector(".menu-editor-dialog-input");
    const value = String(input?.value || "").trim();
    if (this.dialog?.mode === "label" && this.detailMenuId && value) {
      SidebarMenuStore.updateMenu(this.detailMenuId, { label: value });
    }
    this.dialog = null;
    this.unbindDialogKeyInterceptor();
    this.render();
  },

  // Backspace (8) is a global Back key on every Nuvio platform adapter and is
  // intercepted by the focus engine at document capture, before the focused
  // input can delete a character. While the rename dialog is open, a window
  // capture listener runs even earlier and turns Backspace/Delete into plain
  // text editing.
  bindDialogKeyInterceptor() {
    if (this.dialogKeyInterceptor) {
      return;
    }
    this.dialogKeyInterceptor = (event) => {
      if (!this.dialog) {
        return;
      }
      const code = Number(event?.keyCode || 0);
      if (code !== 8 && code !== 46) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      this.handleDialogTextDelete(code === 46);
    };
    window.addEventListener("keydown", this.dialogKeyInterceptor, true);
  },

  unbindDialogKeyInterceptor() {
    if (!this.dialogKeyInterceptor) {
      return;
    }
    window.removeEventListener("keydown", this.dialogKeyInterceptor, true);
    this.dialogKeyInterceptor = null;
  },

  handleDialogTextDelete(forward) {
    const input = this.container?.querySelector(".menu-editor-dialog-input");
    if (!input) {
      return;
    }
    const value = String(input.value || "");
    let start = input.selectionStart;
    let end = input.selectionEnd;
    if (start == null || end == null) {
      start = value.length;
      end = value.length;
    }
    let next = value;
    let pos = start;
    if (start !== end) {
      next = value.slice(0, start) + value.slice(end);
      pos = start;
    } else if (forward && start < value.length) {
      next = value.slice(0, start) + value.slice(start + 1);
      pos = start;
    } else if (!forward && start > 0) {
      next = value.slice(0, start - 1) + value.slice(start);
      pos = start - 1;
    } else {
      return;
    }
    input.value = next;
    try {
      input.setSelectionRange(pos, pos);
    } catch (_) {}
  },

  // Remote Back / Esc reach the focus engine before this screen's keydown:
  // consume them here so Back walks the editor views (and cancels the rename
  // dialog) instead of leaving the screen.
  consumeBackRequest() {
    if (this.dialog) {
      this.dialog = null;
      this.unbindDialogKeyInterceptor();
      this.render();
      return true;
    }
    if (this.view !== "list") {
      this.goBack();
      return true;
    }
    return false;
  },

  goBack() {
    if (this.view === "catalogs") {
      this.view = "addons";
      this.focusIndex = this.addonsFocusIndex || 0;
      this.render();
      return;
    }
    if (this.view === "icons") {
      this.view = "detail";
      this.focusIndex = this.detailFocusIndex || 0;
      this.render();
      return;
    }
    if (this.view === "addons") {
      this.view = "detail";
      this.focusIndex = 0;
      this.render();
      return;
    }
    if (this.view === "detail") {
      this.view = "list";
      this.detailMenuId = null;
      this.confirmDeleteId = null;
      this.focusIndex = this.listFocusIndex || 0;
      this.render();
      return;
    }
    Router.back();
  },

  // --- events -------------------------------------------------------------

  onClick(event) {
    const node = event?.target?.closest?.("[data-editor-action]");
    if (!node || !this.container?.contains(node)) {
      return;
    }
    if (node.dataset.index != null) {
      this.focusIndex = Number(node.dataset.index) || 0;
    }
    this.handleAction(String(node.dataset.editorAction || ""), {
      value: String(node.dataset.editorValue || ""),
      menuId: String(node.dataset.editorMenu || "")
    });
  },

  onKeyDown(event) {
    const code = Number(event?.keyCode || 0);
    const key = event?.key;
    const isUp = code === 38 || key === "ArrowUp";
    const isDown = code === 40 || key === "ArrowDown";
    const isLeft = code === 37 || key === "ArrowLeft";
    const isRight = code === 39 || key === "ArrowRight";
    const isEnter = code === 13 || key === "Enter";
    // Backspace/Back (8) never reaches here: the focus engine (or the dialog
    // interceptor) handles it first, via consumeBackRequest() when no dialog.
    const isBack = code === 27 || code === 461 || code === 10009 || key === "Escape";

    if (this.dialog) {
      const nativeCode = Number(event?.originalKeyCode || code);
      if (Platform.isTizen() && (nativeCode === 65376 || nativeCode === 65385)) {
        // Samsung's IME reports Done/Cancel instead of the remote Enter/Back,
        // and the remote OK with the field focused only opens that keyboard.
        // Done confirms the rename like Enter; Cancel ends the editing session
        // but keeps the dialog so the typed name survives the next OK.
        if (nativeCode === 65376) {
          event?.preventDefault?.();
          this.saveDialog();
        } else {
          this.container?.querySelector(".menu-editor-dialog-input")?.blur?.();
        }
        return;
      }
      if (isEnter) {
        event?.preventDefault?.();
        this.saveDialog();
      } else if (isBack) {
        event?.preventDefault?.();
        this.dialog = null;
        this.render();
      } else if (isUp || isDown || isLeft || isRight) {
        event?.preventDefault?.();
      }
      return;
    }

    if (isUp || isDown) {
      event?.preventDefault?.();
      ScreenUtils.moveFocus(this.container, isUp ? -1 : 1);
      this.rememberFocus();
      this.revealFocused();
      return;
    }
    if (isLeft || isRight) {
      event?.preventDefault?.();
      const focused = this.container?.querySelector(".focusable.focused");
      if (!focused) {
        return;
      }
      if (this.view === "list" && focused.dataset.editorMenu) {
        this.moveMenu(String(focused.dataset.editorMenu), isLeft ? -1 : 1);
        return;
      }
      if (
        this.view === "addons" &&
        isRight &&
        String(focused.dataset.editorAction || "") === "toggleAddon"
      ) {
        this.handleAction("openCatalogs", { value: String(focused.dataset.editorValue || "") });
        return;
      }
      if (this.view === "catalogs" && isLeft) {
        this.goBack();
        return;
      }
      return;
    }
    if (isEnter) {
      event?.preventDefault?.();
      this.container?.querySelector(".focusable.focused")?.click();
      return;
    }
    if (isBack) {
      event?.preventDefault?.();
      this.goBack();
    }
  },

  cleanup() {
    if (this.onClickBound && this.container) {
      this.container.removeEventListener("click", this.onClickBound);
    }
    this.onClickBound = null;
    this.dialog = null;
    this.unbindDialogKeyInterceptor();
    ScreenUtils.hide(this.container);
  }
};
