import { createProfileScopedStore } from "./profileScopedStore.js";

const KEY = "sidebarMenuPrefs";

export const SIDEBAR_MENU_SCHEMA_VERSION = 1;

// Icon keys available for custom sidebar menus. The SVG markup lives in
// js/ui/components/sidebarMenuIcons.js; keeping the key list here lets the
// store validate without importing UI code.
export const SIDEBAR_MENU_ICON_KEYS = [
  "film",
  "series",
  "sport",
  "live",
  "kids",
  "music",
  "news",
  "stream",
  "star",
  "anime",
  "games"
];

// Base sidebar actions in default render order. Keys double as the
// baseVisibility map keys.
export const SIDEBAR_BASE_ACTIONS = [
  "gotoHome",
  "gotoSearch",
  "gotoLibrary",
  "gotoCalendar",
  "gotoSettings",
  "gotoDiscover"
];

const MAX_MENUS = 20;
const MAX_ADDONS_PER_MENU = 50;
const MAX_LABEL_LENGTH = 48;
const MAX_ORDER_ENTRIES = 100;

const DEFAULT_BASE_VISIBILITY = SIDEBAR_BASE_ACTIONS.reduce((accumulator, action) => {
  accumulator[action] = true;
  return accumulator;
}, {});

const DEFAULTS = {
  schemaVersion: SIDEBAR_MENU_SCHEMA_VERSION,
  baseVisibility: { ...DEFAULT_BASE_VISIBILITY },
  order: [],
  menus: [],
  // Master switch for Collections folder rows on Home and menu pages.
  showCollectionRows: true
};

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function uniqueStrings(values, max = 200) {
  const source = Array.isArray(values) ? values : [];
  const seen = new Set();
  const result = [];
  for (const value of source) {
    const text = String(value ?? "").trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
    if (result.length >= max) break;
  }
  return result;
}

function normalizeLabel(value, fallback = "") {
  const text = String(value ?? "")
    .split("")
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("")
    .split(" ")
    .filter(Boolean)
    .join(" ")
    .trim()
    .slice(0, MAX_LABEL_LENGTH);
  return text || fallback;
}

function normalizeOptionalLabel(value) {
  const text = normalizeLabel(value, "");
  return text || null;
}

function normalizeBaseVisibility(value = {}) {
  const source = isPlainObject(value) ? value : {};
  return SIDEBAR_BASE_ACTIONS.reduce((accumulator, action) => {
    // Settings is pinned to the bottom of the sidebar and can never be hidden.
    accumulator[action] = action === "gotoSettings" ? true : source[action] !== false;
    return accumulator;
  }, {});
}

function normalizeAddonEntry(entry) {
  if (!isPlainObject(entry)) return null;
  const url = String(entry.url || entry.addonBaseUrl || "").trim();
  if (!url) return null;
  return {
    url,
    id: String(entry.id || "").trim() || null,
    enabled: entry.enabled !== false,
    // [] means "every catalog of this addon"; a non-empty list restricts the
    // page to those catalogs (per-page addon configuration).
    catalogIds: uniqueStrings(entry.catalogIds, 100),
    label: normalizeOptionalLabel(entry.label),
    // Free-form per-page addon settings (forward compatible with the phone
    // PWA and future addon config surfaces).
    overrides: isPlainObject(entry.overrides) ? entry.overrides : null
  };
}

function normalizeAddonList(value) {
  const source = Array.isArray(value) ? value : [];
  const byUrl = new Map();
  source.forEach((entry) => {
    const normalized = normalizeAddonEntry(entry);
    if (normalized && !byUrl.has(normalized.url)) {
      byUrl.set(normalized.url, normalized);
    }
  });
  return Array.from(byUrl.values()).slice(0, MAX_ADDONS_PER_MENU);
}

function normalizeMenu(menu) {
  if (!isPlainObject(menu)) return null;
  const id = String(menu.id || "").trim();
  if (!id) return null;
  const icon = String(menu.icon || "").trim();
  return {
    id,
    label: normalizeLabel(menu.label, "Menu"),
    icon: SIDEBAR_MENU_ICON_KEYS.includes(icon) ? icon : "film",
    visible: menu.visible !== false,
    includeHero: menu.includeHero !== false,
    includeContinueWatching: menu.includeContinueWatching !== false,
    filterContinueWatching: menu.filterContinueWatching === true,
    // Tri-state: null inherits the global showCollectionRows switch, true/false
    // overrides it for this page only.
    showCollectionRows:
      menu.showCollectionRows === false ? false : menu.showCollectionRows === true ? true : null,
    // "rows" = shelves per catalog; "flat" = one grid with every result.
    viewMode: menu.viewMode === "flat" ? "flat" : "rows",
    addons: normalizeAddonList(menu.addons)
  };
}

function normalizeMenus(value) {
  const source = Array.isArray(value) ? value : [];
  const byId = new Map();
  source.forEach((menu) => {
    const normalized = normalizeMenu(menu);
    if (normalized && !byId.has(normalized.id)) {
      byId.set(normalized.id, normalized);
    }
  });
  return Array.from(byId.values()).slice(0, MAX_MENUS);
}

function normalizeOrder(value, menus) {
  const menuRefs = new Set(menus.map((menu) => `menu:${menu.id}`));
  const refs = uniqueStrings(value, MAX_ORDER_ENTRIES).filter((ref) => {
    if (ref.startsWith("menu:")) return menuRefs.has(ref);
    return SIDEBAR_BASE_ACTIONS.includes(ref);
  });
  // Drop duplicated refs while preserving first occurrence order.
  const seen = new Set();
  return refs.filter((ref) => {
    if (seen.has(ref)) return false;
    seen.add(ref);
    return true;
  });
}

export function normalizeSidebarMenuConfig(value = {}) {
  const source = isPlainObject(value) ? value : {};
  const menus = normalizeMenus(source.menus);
  return {
    schemaVersion: SIDEBAR_MENU_SCHEMA_VERSION,
    baseVisibility: normalizeBaseVisibility(source.baseVisibility),
    order: normalizeOrder(source.order, menus),
    menus,
    // Only an explicit false hides the Collections rows.
    showCollectionRows: source.showCollectionRows !== false
  };
}

function baseEntry(action, visible) {
  return { kind: "base", ref: action, action, visible };
}

function menuEntry(menu) {
  return { kind: "menu", ref: `menu:${menu.id}`, menu, visible: menu.visible !== false };
}

// Ordered sidebar entries: stored order first (stale refs dropped), then any
// base action or menu missing from the order appended in default position.
export function buildSidebarMenuEntries(config = {}) {
  const normalized = normalizeSidebarMenuConfig(config);
  const menuById = new Map(normalized.menus.map((menu) => [menu.id, menu]));
  const seen = new Set();
  const entries = [];

  normalized.order.forEach((ref) => {
    if (seen.has(ref)) return;
    if (ref.startsWith("menu:")) {
      const menu = menuById.get(ref.slice("menu:".length));
      if (!menu) return;
      seen.add(ref);
      entries.push(menuEntry(menu));
      return;
    }
    seen.add(ref);
    entries.push(baseEntry(ref, normalized.baseVisibility[ref] !== false));
  });

  SIDEBAR_BASE_ACTIONS.forEach((action) => {
    if (seen.has(action)) return;
    seen.add(action);
    entries.push(baseEntry(action, normalized.baseVisibility[action] !== false));
  });

  normalized.menus.forEach((menu) => {
    const ref = `menu:${menu.id}`;
    if (seen.has(ref)) return;
    seen.add(ref);
    entries.push(menuEntry(menu));
  });

  // Settings is pinned to the very bottom of the sidebar (below every custom
  // menu) and always stays visible, whatever the saved order says.
  const settingsIndex = entries.findIndex(
    (entry) => entry.kind === "base" && entry.action === "gotoSettings"
  );
  if (settingsIndex >= 0) {
    const [settings] = entries.splice(settingsIndex, 1);
    entries.push({ ...settings, visible: true });
  }

  return entries;
}

// Entries the sidebar should render, in order, with hidden ones removed.
export function getVisibleSidebarMenuEntries(config = {}) {
  return buildSidebarMenuEntries(config).filter((entry) => entry.visible !== false);
}

// Enabled addon urls a menu page should render rows for. An empty list means
// the page falls back to every installed addon (nothing selected yet).
export function getMenuAddonUrls(menu) {
  if (!isPlainObject(menu)) return [];
  return (Array.isArray(menu.addons) ? menu.addons : [])
    .filter((entry) => entry && entry.enabled !== false)
    .map((entry) => String(entry.url || "").trim())
    .filter(Boolean);
}

function generateMenuId() {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const store = createProfileScopedStore({
  key: KEY,
  normalize: normalizeSidebarMenuConfig
});

// Menu configuration is local-first: the official profile settings sync only
// pushes FEATURE_ADAPTERS keys, so queueing it here would only generate
// traffic. menuSyncService (sync phase) owns the transport for this store.
function writeConfig(mutator, options = {}) {
  const profileId = options.profileId ?? null;
  const current = store.getForProfile(profileId);
  const next = normalizeSidebarMenuConfig(mutator(current) || current);
  store.replaceForProfile(profileId, next, { silentSync: options.silentSync ?? true });
  return next;
}

export const SidebarMenuStore = {
  get() {
    return store.get();
  },

  getForProfile(profileId) {
    return store.getForProfile(profileId);
  },

  getMenu(menuId, options = {}) {
    const id = String(menuId || "").trim();
    if (!id) return null;
    const profileId = options.profileId ?? null;
    return store.getForProfile(profileId).menus.find((menu) => menu.id === id) || null;
  },

  getVisibleEntries(options = {}) {
    const profileId = options.profileId ?? null;
    return getVisibleSidebarMenuEntries(store.getForProfile(profileId));
  },

  setConfig(partial, options = {}) {
    return writeConfig((current) => ({ ...current, ...(partial || {}) }), options);
  },

  setBaseVisibility(action, visible, options = {}) {
    const key = String(action || "").trim();
    // Settings is always on and always last: its visibility is not editable.
    if (!SIDEBAR_BASE_ACTIONS.includes(key) || key === "gotoSettings") {
      return null;
    }
    return writeConfig(
      (current) => ({
        ...current,
        baseVisibility: { ...current.baseVisibility, [key]: visible !== false }
      }),
      options
    );
  },

  addMenu({ label, icon } = {}, options = {}) {
    const created = normalizeMenu({
      id: generateMenuId(),
      label: normalizeLabel(label, "Menu"),
      icon
    });
    if (!created) return null;
    writeConfig((current) => {
      if (current.menus.length >= MAX_MENUS) return current;
      return { ...current, menus: [...current.menus, created] };
    }, options);
    return this.getMenu(created.id, options);
  },

  updateMenu(menuId, partial, options = {}) {
    const id = String(menuId || "").trim();
    if (!id) return null;
    const next = writeConfig(
      (current) => ({
        ...current,
        menus: current.menus.map((menu) =>
          menu.id === id ? normalizeMenu({ ...menu, ...(partial || {}), id }) : menu
        )
      }),
      options
    );
    return next.menus.find((menu) => menu.id === id) || null;
  },

  removeMenu(menuId, options = {}) {
    const id = String(menuId || "").trim();
    if (!id) return false;
    let removed = false;
    writeConfig((current) => {
      if (!current.menus.some((menu) => menu.id === id)) return current;
      removed = true;
      return {
        ...current,
        menus: current.menus.filter((menu) => menu.id !== id),
        order: current.order.filter((ref) => ref !== `menu:${id}`)
      };
    }, options);
    return removed;
  },

  setMenuAddons(menuId, addons, options = {}) {
    const updated = this.updateMenu(menuId, { addons }, options);
    return Boolean(updated);
  },

  setOrder(order, options = {}) {
    return writeConfig(
      (current) => ({
        ...current,
        order: normalizeOrder(order, current.menus)
      }),
      options
    );
  },

  reset(options = {}) {
    store.replaceForProfile(options.profileId ?? null, DEFAULTS, {
      silentSync: options.silentSync ?? true
    });
  }
};
