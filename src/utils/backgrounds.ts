import { getPhotos } from '../tv';

export interface BackgroundOption {
  id: string;
  name: string;
  url: string;
}

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { id: 'ocean', name: 'Océan', url: '/backgrounds/Ocean.png' },
  { id: 'jellyfish', name: 'Méduses', url: '/backgrounds/Jellyfish.png' },
  { id: 'beach', name: 'Plage du Mourillon', url: '/backgrounds/Beach.jpg' },
  { id: 'neon', name: 'Néons', url: '/backgrounds/Neon.jpg' },
  { id: 'himalaya', name: 'Himalaya', url: '/backgrounds/Himalaya.jpg' },
  { id: 'summits', name: 'Sommets enneigés', url: '/backgrounds/Summits.jpg' },
  { id: 'yosemite', name: 'Yosemite', url: '/backgrounds/Yosemite.jpg' },
  { id: 'mountainNight', name: 'Nuit en montagne', url: '/backgrounds/MountainNight.jpg' },
  { id: 'forest', name: 'Forêt brumeuse', url: '/backgrounds/Forest.jpg' },
  { id: 'firs', name: 'Sapins enneigés', url: '/backgrounds/Firs.jpg' },
  { id: 'darkLake', name: 'Lac sombre', url: '/backgrounds/DarkLake.jpg' },
  { id: 'waterfall', name: 'Cascade', url: '/backgrounds/Waterfall.jpg' },
  { id: 'meadow', name: 'Prairie au couchant', url: '/backgrounds/Meadow.jpg' },
  { id: 'desert', name: 'Désert étoilé', url: '/backgrounds/Desert.jpg' },
  { id: 'dune', name: 'Dune', url: '/backgrounds/Dune.jpg' },
  { id: 'lagoon', name: 'Lagon', url: '/backgrounds/Lagoon.jpg' },
  { id: 'bay', name: 'Baie', url: '/backgrounds/Bay.jpg' },
  { id: 'waves', name: 'Vagues et rochers', url: '/backgrounds/Waves.jpg' },
  { id: 'stormyBeach', name: 'Plage orageuse', url: '/backgrounds/StormyBeach.jpg' },
  { id: 'pinkSky', name: 'Ciel rose', url: '/backgrounds/PinkSky.jpg' },
  { id: 'redBoat', name: 'Barque rouge', url: '/backgrounds/RedBoat.jpg' },
  { id: 'brooklyn', name: 'Pont de Brooklyn', url: '/backgrounds/Brooklyn.jpg' },
  { id: 'goldenGate', name: 'Golden Gate', url: '/backgrounds/GoldenGate.jpg' },
  { id: 'village', name: 'Village sur la falaise', url: '/backgrounds/Village.jpg' },
  { id: 'london', name: 'Londres la nuit', url: '/backgrounds/London.jpg' },
  { id: 'canal', name: 'Canal au crépuscule', url: '/backgrounds/Canal.jpg' },
  { id: 'lights', name: 'Traînées de lumière', url: '/backgrounds/Lights.jpg' },
];

const photoUrl = (id: string) => `/photos/${id}.jpg`;

/** Les photos de l'utilisateur, puis les fonds de Nova. */
export const getBackgrounds = (): BackgroundOption[] => [
  ...getPhotos().map(id => ({ id, name: 'Ma photo', url: photoUrl(id) })),
  ...BACKGROUND_OPTIONS,
];

/** Range les vignettes des paramètres par trois. */
export const inRows = <T,>(items: T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / 3) }, (_, row) => items.slice(row * 3, row * 3 + 3));

const STORAGE_KEY = 'nova_background_preference';

export const getDefaultBackground = (): string => {
  return BACKGROUND_OPTIONS[0].id;
};

export const getSavedBackground = (): string => {
  if (typeof window === 'undefined') return getDefaultBackground();
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved || getDefaultBackground();
};

export const saveBackground = (backgroundId: string): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, backgroundId);
};

export const getBackgroundUrl = (backgroundId: string): string => {
  if (/^photo\d+$/.test(backgroundId)) return photoUrl(backgroundId);
  const background = BACKGROUND_OPTIONS.find(bg => bg.id === backgroundId);
  return background ? background.url : BACKGROUND_OPTIONS[0].url;
};

const variant = (url: string, folder: string) => url.replace(/(\w+)\.\w+$/, `${folder}/$1.jpg`);

/** Version floue du fond : magick <fond> -resize 480x -blur 0x7.5 -modulate 100,130 blur/<nom>.jpg */
export const getBlurredBackgroundUrl = (backgroundId: string): string => variant(getBackgroundUrl(backgroundId), 'blur');

/** Vignette des paramètres : magick <fond> -resize 280x thumb/<nom>.jpg */
export const getThumbnailUrl = (backgroundId: string): string => variant(getBackgroundUrl(backgroundId), 'thumb');
