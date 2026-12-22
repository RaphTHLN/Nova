export interface TvApp {
  id: string;
  name: string;
}

export interface Track {
  playing: boolean;
  paused?: boolean;
  title?: string;
  artist?: string;
  album_image?: string;
  /** Pochette floutée et assombrie, pour le fond. */
  ambiance_image?: string;
  progress_ms?: number;
  duration_ms?: number;
}

interface NovaTv {
  getApps(): string;
  launch(id: string): void;
  getTrack(): string;
  media(action: 'toggle' | 'next' | 'previous'): void;
  /** Ouvre android.settings.<action>, ou les réglages généraux si l'écran n'existe pas. */
  openSettings(action: string): void;
  appInfo(id: string): void;
  version(): string;
}

/** Pont natif injecté par MainActivity.java ; absent dans un navigateur (npm run dev). */
export const tv = (window as Window & { NovaTv?: NovaTv }).NovaTv;

export const getApps = (): TvApp[] => (tv ? JSON.parse(tv.getApps()) : []);
export const getTrack = (): Track => (tv ? JSON.parse(tv.getTrack()) : { playing: false });
