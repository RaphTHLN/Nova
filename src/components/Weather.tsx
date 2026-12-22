import { useState, useEffect } from 'react';
import '../styles/Weather.css';
import { getWeatherSettings, fetchWeather, type WeatherData } from '../utils/weatherSettings';

export const Weather: React.FC<{ settingsOpen: boolean }> = ({ settingsOpen }) => {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    const refresh = async () => {
      const settings = getWeatherSettings();
      if (!settings.enableWeather || settings.latitude === null || settings.longitude === null) {
        setWeather(null);
        return;
      }
      try {
        setWeather(await fetchWeather(settings.latitude, settings.longitude, settings.temperatureUnit));
      } catch (error) {
        console.error('Erreur lors de la récupération de la météo:', error);
      }
    };

    refresh();
    const interval = setInterval(refresh, 10 * 60 * 1000);
    return () => clearInterval(interval);
    // Relance aussi à la fermeture des paramètres, pour appliquer la nouvelle ville.
  }, [settingsOpen]);

  if (!weather) {
    return null;
  }

  const renderIcon = () => {
    switch (weather.icon) {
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
      case 'cloud':
        return (
          <svg viewBox="0 0 24 24" fill="#EAEAFF" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>
          </svg>
        );
    }
  };

  return (
    <div className="weather-widget">
      <div className="weather-icon">
        {renderIcon()}
      </div>
      <span className="weather-temperature">
        {weather.temperature}
      </span>
    </div>
  );
};
