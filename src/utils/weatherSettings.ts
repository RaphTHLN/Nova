/**
 * Utilitaires pour gérer les paramètres météo
 */

export interface WeatherSettings {
  latitude: number | null;
  longitude: number | null;
  temperatureUnit: 'celsius' | 'fahrenheit';
  enableWeather: boolean;
  locationName?: string;
}

const STORAGE_KEY = 'nova_weather_settings';

// Emplacements prédéfinis populaires
export const PRESET_LOCATIONS = [
  { name: 'Paris, France', latitude: 48.8566, longitude: 2.3522 },
  { name: 'Lyon, France', latitude: 45.7640, longitude: 4.8357 },
  { name: 'Marseille, France', latitude: 43.2965, longitude: 5.3698 },
  { name: 'Toulouse, France', latitude: 43.6047, longitude: 1.4422 },
  { name: 'Bordeaux, France', latitude: 44.8378, longitude: -0.5792 },
  { name: 'Lille, France', latitude: 50.6292, longitude: 3.0573 },
  { name: 'Nice, France', latitude: 43.7102, longitude: 7.2620 },
  { name: 'Amsterdam, Pays-Bas', latitude: 52.3676, longitude: 4.9041 },
  { name: 'Berlin, Allemagne', latitude: 52.5200, longitude: 13.4050 },
  { name: 'Londres, Royaume-Uni', latitude: 51.5074, longitude: -0.1278 },
  { name: 'Madrid, Espagne', latitude: 40.4168, longitude: -3.7038 },
  { name: 'Barcelone, Espagne', latitude: 41.3874, longitude: 2.1686 },
  { name: 'Rome, Italie', latitude: 41.9028, longitude: 12.4964 },
  { name: 'Milan, Italie', latitude: 45.4642, longitude: 9.1900 },
  { name: 'Zurich, Suisse', latitude: 47.3769, longitude: 8.5472 },
  { name: 'Vienne, Autriche', latitude: 48.2082, longitude: 16.3738 },
  { name: 'Prague, République tchèque', latitude: 50.0755, longitude: 14.4378 },
];

/**
 * Récupère les paramètres météo du localStorage
 */
export function getWeatherSettings(): WeatherSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.warn('Erreur lors de la lecture des paramètres météo:', error);
  }

  // Paramètres par défaut (Paris)
  return {
    latitude: 48.8566,
    longitude: 2.3522,
    temperatureUnit: 'celsius',
    enableWeather: true,
    locationName: 'Paris, France',
  };
}

/**
 * Sauvegarde les paramètres météo dans le localStorage
 */
export function saveWeatherSettings(settings: WeatherSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des paramètres météo:', error);
  }
}

/**
 * Met à jour les paramètres météo en fusionnant avec les existants
 */
export function updateWeatherSettings(
  updates: Partial<WeatherSettings>
): WeatherSettings {
  const current = getWeatherSettings();
  const updated = { ...current, ...updates };
  saveWeatherSettings(updated);
  return updated;
}

/**
 * Récupère les données météo via l'API backend
 */
export async function fetchWeatherData(
  latitude: number,
  longitude: number,
  temperatureUnit: 'celsius' | 'fahrenheit' = 'celsius'
) {
  try {
    const params = new URLSearchParams({
      lat: latitude.toString(),
      lon: longitude.toString(),
      unit: temperatureUnit,
    });

    const response = await fetch(`/api/weather?${params}`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Erreur lors de la récupération de la météo');
    }

    return await response.json();
  } catch (error) {
    console.error('Erreur lors de la récupération de la météo:', error);
    throw error;
  }
}

/**
 * Détecte la localisation de l'utilisateur via Geolocation API
 */
export async function detectUserLocation(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      console.warn('Geolocation API non disponible');
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        console.warn('Erreur lors de la détection de localisation:', error);
        resolve(null);
      }
    );
  });
}

/**
 * Valide les coordonnées GPS
 */
export function validateCoordinates(
  latitude: number | null,
  longitude: number | null
): boolean {
  if (latitude === null || longitude === null) {
    return false;
  }

  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}
