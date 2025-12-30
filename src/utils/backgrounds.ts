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
    url: 'https://cdn.pixabay.com/photo/2023/05/02/17/16/ocean-7965657_1280.jpg',
    thumbnail: 'https://cdn.pixabay.com/photo/2023/05/02/17/16/ocean-7965657_1280.jpg'
  },
  {
    id: 'neon',
    name: 'Néons',
    url: 'https://cdn.pixabay.com/photo/2012/03/09/13/47/neon-22534_1280.jpg',
    thumbnail: 'https://cdn.pixabay.com/photo/2012/03/09/13/47/neon-22534_1280.jpg'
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

