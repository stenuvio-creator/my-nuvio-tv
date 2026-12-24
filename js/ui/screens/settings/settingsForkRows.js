import { I18n } from "../../../i18n/index.js";
import { SidebarMenuStore } from "../../../data/local/sidebarMenuStore.js";

// Same translator the settings markup uses (settingsScreenHelpers-04-row-icons).
const t = (key, params = {}, fallback = key) => I18n.t(key, params, { fallback });

// Fork seam: the fork's extra rows in the settings layout section and their
// actions. Upstream-owned settings files only call in here, so fork rows never
// edit them and upstream syncs cannot conflict on them.
export function settingsForkLayoutRowsHtml(
  renderActionRow,
  ctx = { menuCount: SidebarMenuStore.get().menus.length }
) {
  return renderActionRow({
    focusKey: "layout:menuEditor",
    title: t("layout_custom_menus", {}, "Custom menus"),
    subtitle: t("layout_custom_menus_sub", {}, "Build pages that group your addons"),
    value: String(ctx.menuCount)
  });
}

export function registerSettingsForkActions(actionMap, router) {
  actionMap.set("layout:menuEditor", () => router.navigate("menuEditor"));
}
