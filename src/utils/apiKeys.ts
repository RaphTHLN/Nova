const STORAGE_KEY = 'nova_api_keys';

export interface ApiKeys {
  spotifyClientId?: string;
  spotifyClientSecret?: string;
  weatherApiKey?: string;
}

export const getApiKeys = (): ApiKeys => {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

export const saveApiKeys = (keys: Partial<ApiKeys>): void => {
  if (typeof window === 'undefined') return;
  const current = getApiKeys();
  const updated = { ...current, ...keys };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const clearApiKeys = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
};

