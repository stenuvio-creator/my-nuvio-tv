import * as internals from "./homeScreenContext.js";
import { SidebarMenuStore } from "../../../data/local/sidebarMenuStore.js";
import { getActiveMenuId } from "../../navigation/homeRouteMode.js";
import { isHomeLikeRoute } from "../../navigation/forkRoutes.js";
import { isFlatMenuLayout } from "./homeForkMenuMode.js";

export function createHomeScreenMethods22() {
  const {
    Router,
    catalogRepository,
    filterReleasedItems,
    HomeCatalogStore,
    buildModernRowKey,
    buildCatalogDisableKey,
    buildCatalogOrderKey,
    HOME_ROW_RETRY_TIMEOUT_MS,
    HOME_ROW_TIMEOUT_MS,
    uniqueById,
    buildCollectionHomeRow,
    withTimeout,
    buildCatalogLoadingItems,
    normalizeContinueWatchingItem,
    isPresentableContinueWatchingItem
  } = internals;

  return {
    pickInitialHero() {
      if (this.layoutMode === "modern" && this.layoutPrefs?.continueWatchingEnabled !== false) {
        if (this.continueWatchingLoading && !this.continueWatchingInitialResolved && !this.continueWatchingDisplay?.length) {
          return null;
        }
        const continueHero = normalizeContinueWatchingItem(this.continueWatchingDisplay?.[0] || null);
        if (continueHero && isPresentableContinueWatchingItem(continueHero, { requireArtwork: true })) {
          return continueHero;
        }
      }
      return this.heroCandidates[0] || this.pickHeroItem(this.rows);
    },
    filterUnreleasedResult(result) {
      if (!this.layoutPrefs?.hideUnreleasedContent || result?.status !== "success") {
        return result;
      }
      const items = result.data?.items;
      if (!Array.isArray(items)) {
        return result;
      }
      const filtered = filterReleasedItems(items);
      if (filtered === items) {
        return result;
      }
      return { ...result, data: { ...result.data, items: filtered } };
    },
    async fetchCatalogRows(descriptors = [], options = {}) {
      const allowLoading = Boolean(options?.allowLoading);
      const forceRefresh = Boolean(options?.forceRefresh);
      const timeoutMs = Number(options?.timeoutMs || HOME_ROW_TIMEOUT_MS);
      const loadingCount = this.getLoadingRowItemCount();
      const batchSize = Math.max(0, Number(options?.batchSize || 0));
      const onBatch = typeof options?.onBatch === "function" ? options.onBatch : null;
      const onRow = typeof options?.onRow === "function" ? options.onRow : null;
      const fetchedRows = [];
      const normalizedDescriptors = Array.isArray(descriptors) ? descriptors : [];

      const fetchBatch = async (batchDescriptors = []) => {
        const rowResults = await Promise.all(
          batchDescriptors.map(async (catalog) => {
            const result = this.filterUnreleasedResult(
              await withTimeout(
                options.prefetchedResults?.get(catalog) ??
                  catalogRepository.getCatalog({
                    addonBaseUrl: catalog.addonBaseUrl,
                    addonId: catalog.addonId,
                    addonName: catalog.addonName,
                    catalogId: catalog.catalogId,
                    catalogName: catalog.catalogName,
                    type: catalog.type,
                    skip: 0,
                    skipStep: catalog.skipStep,
                    extraArgs: catalog.extraArgs,
                    supportsSkip: catalog.supportsSkip !== false,
                    forceRefresh
                  }),
                timeoutMs,
                { status: "error", message: "timeout" }
              )
            );
            const rowKey = buildModernRowKey(catalog);
            const row = {
              ...catalog,
              result: result?.status === "success" ? result : allowLoading ? { status: "loading" } : result,
              loadingItems: allowLoading && result?.status !== "success" ? buildCatalogLoadingItems(rowKey, loadingCount) : null,
              homeCatalogKey: buildCatalogOrderKey(catalog.addonId, catalog.type, catalog.catalogId),
              homeCatalogDisableKey: buildCatalogDisableKey(catalog.addonBaseUrl, catalog.type, catalog.catalogId, catalog.catalogName)
            };
            if (onRow && (row.result?.status === "success" || allowLoading)) {
              onRow(row);
            }
            return row;
          })
        );
        const mappedRows = rowResults.filter((row) => row.result?.status === "success" || allowLoading);
        fetchedRows.push(...mappedRows);
        if (onBatch && mappedRows.length) {
          onBatch(mappedRows);
        }
      };

      if (batchSize > 0 && normalizedDescriptors.length > batchSize) {
        for (let index = 0; index < normalizedDescriptors.length; index += batchSize) {
          await fetchBatch(normalizedDescriptors.slice(index, index + batchSize));
          if (index + batchSize < normalizedDescriptors.length) {
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }
        return fetchedRows;
      }

      await fetchBatch(normalizedDescriptors);
      return fetchedRows;
    },
    sortAndFilterRows(rows = [], collections = []) {
      // The Collections switch works at two levels: the global flag drives the
      // stock Home tab, a menu page overrides it with its own tri-state value
      // (null = inherit). sortAndFilterRows is the single choke point every
      // Home/menu row assignment goes through, so one gate hides the folder
      // rows everywhere, including snapshot restores and background merges.
      const menuConfig = SidebarMenuStore.get();
      const activeMenuId = getActiveMenuId();
      const activeMenu = activeMenuId ? SidebarMenuStore.getMenu(activeMenuId) : null;
      const showCollectionRows =
        activeMenu && activeMenu.showCollectionRows != null
          ? activeMenu.showCollectionRows !== false
          : menuConfig.showCollectionRows !== false;
      const collectionRows = showCollectionRows
        ? (Array.isArray(collections) ? collections : [])
            .map((collection) => buildCollectionHomeRow(collection))
            .filter((row) => Array.isArray(row?.result?.data?.items) && row.result.data.items.length)
        : [];
      // The flat merged row is rebuilt on every pass: never treat it as source.
      const catalogRows = (Array.isArray(rows) ? rows : []).filter(
        (row) => row?.rowKind !== "collection" && row?.homeCatalogKey !== "menu_flat"
      );
      const rowMap = new Map([...catalogRows, ...collectionRows].map((row) => [row.homeCatalogKey, row]));
      const allKeys = Array.from(rowMap.keys());
      const orderedKeys = HomeCatalogStore.ensureOrderKeys(allKeys);
      const homeCatalogPrefs = HomeCatalogStore.get();
      const disabledKeys = new Set(homeCatalogPrefs.disabled || []);
      const customTitles = homeCatalogPrefs.customTitles || {};
      const applyCustomTitle = (row) => {
        const customTitle = String(customTitles[row?.homeCatalogKey] || "").trim();
        return customTitle ? { ...row, catalogName: customTitle } : row;
      };
      const isRowDisabled = (row) => disabledKeys.has(row.homeCatalogDisableKey) || disabledKeys.has(row.homeCatalogKey);
      const pinnedTopRows = collectionRows.filter((row) => row.pinToTop && !isRowDisabled(row)).map(applyCustomTitle);
      const pinnedKeys = new Set(pinnedTopRows.map((row) => row.homeCatalogKey));
      const orderedRows = orderedKeys
        .filter((key) => !pinnedKeys.has(key))
        .map((key) => rowMap.get(key))
        .filter(Boolean)
        .filter((row) => !isRowDisabled(row))
        .map(applyCustomTitle);
      const ordered = [...pinnedTopRows, ...orderedRows];
      // A menu page in "flat" view mode collapses every catalog row into one
      // deduplicated grid section (rowKind "flat"); collections stay out of
      // the merged results.
      if (isFlatMenuLayout(activeMenuId)) {
        const sourceRows = ordered.filter((row) => row?.rowKind !== "collection");
        const seen = new Set();
        const items = [];
        sourceRows.forEach((row) => {
          (row?.result?.data?.items || []).forEach((item) => {
            const type = String(item?.type || item?.apiType || "").toLowerCase();
            const id = String(item?.id || item?.videoId || item?.contentId || "");
            if (!id) return;
            const key = `${type}:${id}`;
            if (seen.has(key)) return;
            seen.add(key);
            items.push(item);
          });
        });
        if (!items.length) {
          return [];
        }
        const base = sourceRows[0] || {};
        return [
          {
            ...base,
            rowKind: "flat",
            homeCatalogKey: "menu_flat",
            homeCatalogDisableKey: "menu_flat",
            catalogName: activeMenu.label || "Menu",
            type: "",
            addonName: "",
            addonId: "",
            addonBaseUrl: "",
            catalogId: "",
            pinToTop: false,
            supportsSkip: false,
            result: { status: "success", data: { items } }
          }
        ];
      }
      return ordered;
    },
    retryPendingCatalogRows() {
      if (this.catalogRetryInFlight) {
        return;
      }
      const pendingRows = (this.rows || []).filter((row) => row?.result?.status === "loading");
      if (!pendingRows.length) {
        return;
      }
      const token = this.homeLoadToken;
      this.catalogRetryInFlight = true;
      const retryBatchSize = Math.max(1, Number(this.getDeferredCatalogBatchSize() || pendingRows.length || 1));
      (async () => {
        for (let index = 0; index < pendingRows.length; index += retryBatchSize) {
          const batch = pendingRows.slice(index, index + retryBatchSize);
          const settled = await Promise.allSettled(
            batch.map(async (row) => {
              const result = this.filterUnreleasedResult(
                await withTimeout(
                  catalogRepository.getCatalog({
                    addonBaseUrl: row.addonBaseUrl,
                    addonId: row.addonId,
                    addonName: row.addonName,
                    catalogId: row.catalogId,
                    catalogName: row.catalogName,
                    type: row.type,
                    skip: 0,
                    skipStep: row.skipStep,
                    extraArgs: row.extraArgs,
                    supportsSkip: row.supportsSkip !== false
                  }),
                  HOME_ROW_RETRY_TIMEOUT_MS,
                  { status: "error", message: "timeout" }
                )
              );
              if (result?.status !== "success") {
                return null;
              }
              if (token !== this.homeLoadToken || !isHomeLikeRoute(Router.getCurrent())) {
                return null;
              }
              const updatedRow = { ...row, result };
              const combinedByKey = new Map((this.rows || []).map((entry) => [entry.homeCatalogKey, entry]));
              combinedByKey.set(updatedRow.homeCatalogKey, updatedRow);
              this.rows = this.sortAndFilterRows(Array.from(combinedByKey.values()), this.collections);
              this.heroCandidates = uniqueById(this.collectHeroCandidates(this.rows));
              if (!this.heroItem) {
                this.heroItem = this.pickInitialHero();
              }
              this.requestBackgroundRender();
              return updatedRow;
            })
          );
          if (token !== this.homeLoadToken || !isHomeLikeRoute(Router.getCurrent())) {
            return;
          }
          settled
            .filter((entry) => entry?.status === "rejected")
            .forEach((entry) => console.warn("Retry catalog row load failed", entry.reason));
          if (index + retryBatchSize < pendingRows.length) {
            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }
      })().finally(() => {
        if (token === this.homeLoadToken) {
          this.catalogRetryInFlight = false;
        }
      });
    }
  };
}
