import { useState, useEffect } from 'react';
import '../styles/Weather.css';
import { repeat } from '../utils/repeat';
import { getWeatherSettings, fetchWeather, type WeatherData, type WeatherIcon } from '../utils/weatherSettings';

const CLOUD = 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z';

const ICONS: Record<WeatherIcon, React.ReactNode> = {
  sun: (
    <g className="weather-icon__sun">
      <circle cx="12" cy="12" r="5" />
      <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
    </g>
  ),
  night: <path className="weather-icon__sun" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />,
  'cloud-sun': (
    <>
      <g className="weather-icon__sun">
        <circle cx="15.5" cy="8.5" r="4" />
        <path d="M15.5 1v1.2M23 8.5h-1.2M10.2 3.2l.8.8M20.8 3.2l-.8.8M20.8 13.8l-.8-.8" />
      </g>
      <path className="weather-icon__cloud" d={CLOUD} transform="translate(0 6.5) scale(0.78)" />
    </>
  ),
  cloud: <path className="weather-icon__cloud" d={CLOUD} />,
  rain: (
    <>
      <path className="weather-icon__cloud" d={CLOUD} transform="translate(2 -2) scale(0.83)" />
      <path className="weather-icon__rain" d="M8 17.5l-1.5 4M12.7 17.5l-1.5 4M17.4 17.5l-1.5 4" />
    </>
  ),
  snow: (
    <>
      <path className="weather-icon__cloud" d={CLOUD} transform="translate(2 -2) scale(0.83)" />
      <path className="weather-icon__snow" d="M7 18v.01M12 18v.01M17 18v.01M9.5 21.8v.01M14.5 21.8v.01" />
    </>
  ),
};

export const Weather: React.FC<{ settingsOpen: boolean }> = ({ settingsOpen }) => {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    const refresh = async () => {
      const settings = getWeatherSettings();
      if (!settings.enableWeather || settings.latitude === null || settings.longitude === null) {
        setWeather(null);
        return;
      }
      setWeather(await fetchWeather(settings.latitude, settings.longitude, settings.temperatureUnit));
    };
    return repeat(refresh, 10 * 60 * 1000);
    // Relance aussi à la fermeture des paramètres, pour appliquer la nouvelle ville.
  }, [settingsOpen]);

  if (!weather) {
    return null;
  }

  return (
    <div className="weather-widget">
      <div className="weather-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[weather.icon]}</svg>
      </div>
      <span className="weather-temperature">
        {weather.temperature}
      </span>
    </div>
  );
};
