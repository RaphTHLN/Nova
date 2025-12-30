export interface UserSettings {
  name: string;
}

const STORAGE_KEY = 'nova_user_settings';

export function getUserSettings(): UserSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Erreur lors de la lecture des paramètres utilisateur:', error);
  }

  // Valeur par défaut depuis .env ou fallback
  const envName = (import.meta as any).env.VITE_USER_NAME || 'Utilisateur';
  return {
    name: envName,
  };
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des paramètres utilisateur:', error);
  }
}

export function updateUserSettings(updates: Partial<UserSettings>): UserSettings {
  const current = getUserSettings();
  const updated = { ...current, ...updates };
  saveUserSettings(updated);
  return updated;
}

export function getUserName(): string {
  return getUserSettings().name;
}
