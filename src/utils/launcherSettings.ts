import type { TvApp } from '../tv';

export interface LauncherSettings {
  order: string[];
  hidden: string[];
  tileSize: 'small' | 'medium' | 'large';
  dimBackground: boolean;
  showPlayer: boolean;
  showWatchNext: boolean;
}

/** Applis par rangée. */
export const COLUMNS = { small: 6, medium: 5, large: 4 };

const STORAGE_KEY = 'nova_launcher_settings';

const DEFAULT_SETTINGS: LauncherSettings = {
  order: [],
  hidden: [],
  tileSize: 'medium',
  dimBackground: false,
  showPlayer: true,
  showWatchNext: true,
};

export function getLauncherSettings(): LauncherSettings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch (error) {
    console.error('Erreur lors de la lecture des paramètres du launcher:', error);
    return DEFAULT_SETTINGS;
  }
}

export function saveLauncherSettings(settings: LauncherSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

/** Applique l'ordre choisi ; les applis jamais déplacées (ou nouvelles) restent à la fin. */
export function sortApps(apps: TvApp[], order: string[]): TvApp[] {
  const rank = (app: TvApp) => (order.includes(app.id) ? order.indexOf(app.id) : order.length);
  return [...apps].sort((a, b) => rank(a) - rank(b));
}

/** Renvoie le nouvel ordre après avoir décalé une appli d'un cran, en sautant les applis masquées. */
export function moveApp(sorted: TvApp[], hidden: string[], id: string, delta: -1 | 1): string[] {
  const ids = sorted.map(app => app.id);
  const from = ids.indexOf(id);
  let to = from + delta;
  while (hidden.includes(ids[to])) to += delta;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return ids;
}
