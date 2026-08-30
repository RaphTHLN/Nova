export type AlarmSound = 'default' | 'gentle' | 'sharp';

export interface AlarmSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  sound: AlarmSound;
}

export interface UserSettings {
  name: string;
  alarm: AlarmSettings;
}

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  enabled: false,
  hour: 7,
  minute: 0,
  sound: 'default',
};

const STORAGE_KEY = 'nova_user_settings';

export function getUserSettings(): UserSettings {
  const defaultSettings: UserSettings = {
    name: (import.meta as any).env.VITE_USER_NAME || 'Utilisateur',
    alarm: { ...DEFAULT_ALARM_SETTINGS },
  };

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<UserSettings>;
      return {
        ...defaultSettings,
        ...parsed,
        alarm: {
          ...defaultSettings.alarm,
          ...(parsed.alarm ?? {}),
        },
      };
    }
  } catch (error) {
    console.error('Erreur lors de la lecture des paramètres utilisateur:', error);
  }

  return defaultSettings;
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
  const updated = {
    ...current,
    ...updates,
    alarm: {
      ...current.alarm,
      ...(updates.alarm ?? {}),
    },
  };
  saveUserSettings(updated);
  return updated;
}

export function getUserName(): string {
  return getUserSettings().name;
}
