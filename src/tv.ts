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
}

export interface Program {
  id: string;
  title: string;
  episode?: string;
  image?: string;
  /** De 0 à 1 */
  progress: number;
}

interface NovaTv {
  getApps(): string;
  launch(id: string): void;
  getTrack(): string;
  media(action: 'toggle' | 'next' | 'previous'): void;
  /** Ouvre android.settings.<action>, ou les réglages généraux si l'écran n'existe pas. */
  openSettings(action: string): void;
  appInfo(id: string): void;
  getWatchNext(): string;
  askWatchNext(): void;
  openWatchNext(id: string): void;
  /** Délai en minutes, 0 si désactivé, -1 si l'autorisation manque. */
  getScreensaver(): number;
  setScreensaver(minutes: number): void;
  installUpdate(url: string): void;
  getPhotos(): string;
  deletePhoto(id: string): void;
  /** Ouvre le serveur d'envoi ; renvoie son adresse, vide sans réseau local. */
  startPhotoServer(): string;
  stopPhotoServer(): void;
  version(): string;
}

/** Pont natif injecté par MainActivity.java ; absent dans un navigateur (npm run dev). */
export const tv = (window as Window & { NovaTv?: NovaTv }).NovaTv;

export const getApps = (): TvApp[] => (tv ? JSON.parse(tv.getApps()) : []);
export const getWatchNext = (): Program[] => (tv ? JSON.parse(tv.getWatchNext()) : []);
/** Identifiants des photos envoyées depuis un téléphone. */
export const getPhotos = (): string[] => (tv ? JSON.parse(tv.getPhotos()) : []);
export const getTrack = (): Track => (tv ? JSON.parse(tv.getTrack()) : { playing: false });
