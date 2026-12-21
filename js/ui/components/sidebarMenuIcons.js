// SVG icon set for custom sidebar menu pages. Keys match
// SIDEBAR_MENU_ICON_KEYS in js/data/local/sidebarMenuStore.js.
const ICONS = {
  film: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5Zm2 1v2h2V6H5Zm0 4v2h2v-2H5Zm0 4v2h2v-2H5Zm5-4v6h8v-6H10Zm0 8v2h8v-2h-8Z"/>'
  },
  series: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm0 14H3V5h18v12ZM7 7v6h2V7H7Zm4 0v6h6V7h-6Z"/>'
  },
  sport: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M17 3H7v2H5c-1.1 0-2 .9-2 2v3c0 1.66 1.34 3 3 3 .33 1.23 1.5 2 2.85 2H9v2H7v2h4v-2H9v-2h6v2h-2v2h4v-2h-2v-2h1.15c1.35 0 2.52-.77 2.85-2 1.66 0 3-1.34 3-3V7c0-1.1-.9-2-2-2h-2V3ZM7 10V7h10v3c0 1.1-.9 2-2 2H9c-1.1 0-2-.9-2-2Z"/>'
  },
  live: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6.3-3.9-1.4 1.4a7 7 0 0 1 0 9l1.4 1.4a9 9 0 0 0 0-11.8Zm-12.6 0a9 9 0 0 0 0 11.8l1.4-1.4a7 7 0 0 1 0-9L5.7 6.1Z"/>'
  },
  kids: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16ZM8 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm8 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM12 17.5c-2.3 0-4.3-1.5-5-3.5h10c-.7 2-2.7 3.5-5 3.5Z"/>'
  },
  music: {
    viewBox: "0 0 24 24",
    markup: '<path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM8 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"/>'
  },
  news: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm2 4v2h6V8H6Zm0 4v2h6v-2H6Zm0 4v2h4v-2H6Zm8-8v2h4V8h-4Zm0 4v2h4v-2h-4Z"/>'
  },
  stream: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm6 3.5v7l6-3.5-6-3.5Z"/>'
  },
  star: {
    viewBox: "0 0 24 24",
    markup: '<path d="M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7-6.2-3.6L5.8 21l1.6-7L2 9.3l7.1-.7L12 2Z"/>'
  },
  anime: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2Zm7 11 .9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z"/>'
  },
  games: {
    viewBox: "0 0 24 24",
    markup:
      '<path d="M21 6H3a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2ZM7 14H5v-2h2v-2h2v2H7v2Zm4-1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5-2h-2v2h-2v-2H9v-2h2V7h2v2h2v-2Z"/>'
  }
};

export const SIDEBAR_MENU_ICONS = ICONS;

export function getSidebarMenuIcon(iconKey) {
  return ICONS[iconKey] || ICONS.film;
}
