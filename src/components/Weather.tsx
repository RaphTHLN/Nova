import { useState, useEffect } from 'react';
import '../styles/Weather.css';
import { getWeatherSettings, fetchWeatherData } from '../utils/weatherSettings';
import { useOptionalDebug } from '../contexts/DebugContext';

interface WeatherData {
  temperature: number;
  temperature_unit: string;
  weather_description: string;
  icon: string;
  wind_speed: number;
  is_night?: boolean;
  temperature_max?: number;
  temperature_min?: number;
}

type WeatherIcon = 'sun' | 'rain' | 'wind' | 'night' | 'cloud' | 'cloud-sun';

const mapIconToType = (icon: string, isNight: boolean = false): WeatherIcon => {
  // Mapper les icônes du backend vers le type local
  if (isNight && icon !== 'rain' && icon !== 'cloud') {
    return 'night';
  }
  
  switch (icon) {
    case 'sun':
      return isNight ? 'night' : 'sun';
    case 'rain':
      return 'rain';
    case 'wind':
      return 'wind';
    case 'night':
      return 'night';
    case 'cloud-sun':
      return 'cloud-sun';
    case 'cloud':
      return 'cloud';
    default:
      return isNight ? 'night' : 'sun';
  }
};

export const Weather: React.FC = () => {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const debug = useOptionalDebug();

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        setLoading(true);

        // Récupérer les paramètres météo
        const settings = getWeatherSettings();

        if (!settings.enableWeather || !settings.latitude || !settings.longitude) {
          setLoading(false);
          return;
        }

        // Appeler l'API
        const data = await fetchWeatherData(
          settings.latitude,
          settings.longitude,
          settings.temperatureUnit
        );

        setWeather(data);
      } catch (err) {
        console.error('Erreur lors de la récupération de la météo:', err);
        if (debug?.debugMode && debug?.notificationsEnabled) {
          const errorMessage = err instanceof Error ? err.message : 'Erreur inconnue';
          debug.showPopUp({
            type: 'warning',
            title: 'Erreur Météo',
            message: errorMessage,
            duration: 4000,
            sound: true,
          });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchWeather();

    // Rafraîchir la météo toutes les 10 minutes
    const interval = setInterval(fetchWeather, 10 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  if (loading || !weather) {
    return null;
  }

  const iconType = mapIconToType(weather.icon, weather.is_night);

  const renderIcon = () => {
    switch (iconType) {
      case 'sun':
        return (
          <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="5" fill="currentColor"/>
            <line x1="12" y1="1" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="12" y1="21" x2="12" y2="23" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="1" y1="12" x2="3" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="21" y1="12" x2="23" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        );
      case 'rain':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12h-1M6 12H5M12 6V5M12 19v-1M5.64 7.05l.71.71M17.65 16.95l.71.71M7.05 18.36l.71-.71M16.95 6.35l.71-.71"/>
            <path d="M16 12a4 4 0 0 0-8 0"/>
            <path d="M12 16v4M8 20h8"/>
            <path d="M10 18l2 2 2-2"/>
          </svg>
        );
      case 'wind':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/>
            <path d="M9.6 4.6A2 2 0 1 1 11 8H2"/>
            <path d="M12.6 19.4A2 2 0 1 0 14 16H2"/>
          </svg>
        );
      case 'night':
        return (
          <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
        );
      case 'cloud-sun':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.5 15a3.5 3.5 0 1 1-3.5-3.5"/>
            <path d="M18 10a4 4 0 1 0-4-4"/>
            <path d="M12 2v2M4.93 4.93l1.41 1.41M2 12h2M19.07 4.93l-1.41 1.41M22 12h-2M6.34 17.66l-1.41 1.41M19.07 19.07l-1.41-1.41"/>
            <path d="M8 15a4 4 0 0 0 8 0"/>
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <div className="weather-widget">
      <div className="weather-icon">
        {renderIcon()}
      </div>
      <span className="weather-temperature">
        {weather.temperature}{weather.temperature_unit === 'celsius' ? '°C' : '°F'}
      </span>
    </div>
  );
};

