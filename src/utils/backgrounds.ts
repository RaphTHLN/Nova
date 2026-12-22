export interface BackgroundOption {
  id: string;
  name: string;
  url: string;
  thumbnail?: string;
}

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  {
    id: 'ocean',
    name: 'Océan',
    url: '/backgrounds/Ocean.png',
    thumbnail: '/backgrounds/Ocean.png'
  },
  {
    id: 'jellyfish',
    name: 'Méduses',
    url: '/backgrounds/Jellyfish.png',
    thumbnail: '/backgrounds/Jellyfish.png'
  },
  {
    id: 'beach',
    name: 'Plage du Mourillon',
    url: '/backgrounds/Beach.jpg',
    thumbnail: '/backgrounds/Beach.jpg'
  },
  {
    id: 'neon',
    name: 'Néons',
    url: '/backgrounds/Neon.jpg',
    thumbnail: '/backgrounds/Neon.jpg'
  }
];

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
  const background = BACKGROUND_OPTIONS.find(bg => bg.id === backgroundId);
  return background ? background.url : BACKGROUND_OPTIONS[0].url;
};

/** Version floue du fond, préparée dans public/backgrounds/blur (magick <fond> -resize 480x -blur 0x7.5 -modulate 100,130). */
export const getBlurredBackgroundUrl = (backgroundId: string): string =>
  getBackgroundUrl(backgroundId).replace(/^\/backgrounds\/(\w+)\.\w+$/, '/backgrounds/blur/$1.jpg');
