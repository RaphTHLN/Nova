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

export type WeatherIcon = 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'snow' | 'night';

export interface WeatherData {
  temperature: string;
  icon: WeatherIcon;
}

const STORAGE_KEY = 'nova_weather_settings';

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

/** Codes météo WMO : https://open-meteo.com/en/docs */
const wmoCodeToIcon = (code: number): WeatherIcon => {
  if (code === 0) return 'sun';
  if (code <= 2) return 'cloud-sun';
  if (code <= 48) return 'cloud';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return 'rain';
};

export async function fetchWeather(latitude: number, longitude: number, temperatureUnit: string): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: 'temperature_2m,weather_code,is_day',
    temperature_unit: temperatureUnit,
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error(`Open-Meteo a répondu ${response.status}`);
  const { current } = await response.json();
  const icon = wmoCodeToIcon(current.weather_code);
  return {
    temperature: `${current.temperature_2m}${temperatureUnit === 'celsius' ? '°C' : '°F'}`,
    icon: current.is_day === 0 && (icon === 'sun' || icon === 'cloud-sun') ? 'night' : icon,
  };
}

export interface City {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export async function searchCities(name: string): Promise<City[]> {
  const params = new URLSearchParams({ name, count: '6', language: 'fr' });
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!response.ok) throw new Error(`Open-Meteo a répondu ${response.status}`);
  const { results = [] } = await response.json();
  return results.map((city: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: city.name,
    region: [city.admin1, city.country].filter(Boolean).join(', '),
    latitude: city.latitude,
    longitude: city.longitude,
  }));
}
