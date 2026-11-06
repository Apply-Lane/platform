/**
 * Preferencias de la interfaz que se recuerdan entre recargas: el modo y si la
 * sidebar está colapsada. Viven en cookies para que el servidor pinte la
 * página ya con la elección del usuario, sin parpadeo.
 */
export type Theme = 'dark' | 'light';
export type SidebarLayout = 'expanded' | 'rail';

export const THEME_COOKIE = 'theme';
export const SIDEBAR_COOKIE = 'sidebar';

/** El modo guardado; oscuro si no hay elección (§2: el oscuro es el principal). */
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

/** Aplica el modo al instante en toda la app y lo recuerda. */
export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  savePreference(THEME_COOKIE, theme);
}
