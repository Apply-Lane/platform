/** En cookies, para que el servidor pinte la página ya con la elección, sin parpadeo. */
export type Theme = 'dark' | 'light';
export type SidebarLayout = 'expanded' | 'rail';

export const THEME_COOKIE = 'theme';
export const SIDEBAR_COOKIE = 'sidebar';

export function parseTheme(value: string | undefined): Theme {
  return value === 'light' ? 'light' : 'dark';
}

export function parseSidebar(value: string | undefined): SidebarLayout {
  return value === 'rail' ? 'rail' : 'expanded';
}

const ONE_YEAR = 60 * 60 * 24 * 365;

export function savePreference(name: typeof THEME_COOKIE | typeof SIDEBAR_COOKIE, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  savePreference(THEME_COOKIE, theme);
}
