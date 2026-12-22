export interface UserSettings {
  name: string;
}

const STORAGE_KEY = 'nova_user_settings';

export function getUserName(): string {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<UserSettings>).name ?? '';
  } catch (error) {
    console.error('Erreur lors de la lecture des paramètres utilisateur:', error);
    return '';
  }
}

export function saveUserName(name: string): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ name }));
}
