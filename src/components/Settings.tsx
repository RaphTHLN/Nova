import { useEffect, useRef, useState } from 'react';
import { PhotoUpload } from './PhotoUpload';
import { tv, getApps } from '../tv';
import { sortApps, type LauncherSettings } from '../utils/launcherSettings';
import { getBackgrounds, getDefaultBackground, getThumbnailUrl, inRows, saveBackground } from '../utils/backgrounds';
import type { Update } from '../utils/updates';
import { getUserName, saveUserName } from '../utils/userSettings';
import { getWeatherSettings, searchCities, updateWeatherSettings, type City, type WeatherSettings } from '../utils/weatherSettings';
import '../styles/Settings.css';

type Page = 'root' | 'apps' | 'wallpaper' | 'photos' | 'look' | 'weather' | 'system' | 'about';

interface SettingsProps {
  launcher: LauncherSettings;
  onLauncherChange: (settings: LauncherSettings) => void;
  background: string;
  onBackgroundChange: (backgroundId: string) => void;
  update: Update | null;
  isUpdating: boolean;
  onInstallUpdate: () => void;
  onClose: () => void;
}

const TITLES: Record<Page, string> = {
  root: 'Paramètres',
  apps: 'Applications',
  wallpaper: "Fonds d'écran",
  photos: 'Mes photos',
  look: 'Personnalisation',
  weather: 'Météo',
  system: 'Réglages Android',
  about: 'À propos',
};

const ICONS: Partial<Record<Page, string>> = {
  apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  wallpaper: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9v.01',
  photos: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v5h16v-5',
  look: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
  weather: 'M17 19H7a4 4 0 1 1 1-7.9A5.5 5.5 0 0 1 18.5 12 3.5 3.5 0 0 1 17 19z',
  system: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  about: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01',
};

const TILE_SIZES: { id: LauncherSettings['tileSize']; name: string }[] = [
  { id: 'small', name: 'Petite' },
  { id: 'medium', name: 'Normale' },
  { id: 'large', name: 'Grande' },
];

/** Minutes d'inactivité avant l'écran de veille ; 0 : celui de la télé. */
const SCREENSAVER_DELAYS = [0, 5, 10, 30];

const SYSTEM_SCREENS = [
  { action: 'WIFI_SETTINGS', name: 'Réseau et Wi-Fi' },
  { action: 'MANAGE_ALL_APPLICATIONS_SETTINGS', name: 'Toutes les applications' },
  { action: 'INPUT_METHOD_SETTINGS', name: 'Clavier' },
  { action: 'DATE_SETTINGS', name: 'Date et heure' },
  { action: 'ACCESSIBILITY_SETTINGS', name: 'Accessibilité' },
  { action: 'HOME_SETTINGS', name: "Écran d'accueil par défaut" },
  { action: 'DEVICE_INFO_SETTINGS', name: "Informations sur l'appareil" },
  { action: 'SETTINGS', name: 'Tous les réglages' },
];

interface RowProps {
  label: string;
  summary?: string;
  page?: Page;
  checked?: boolean;
  onClick: () => void;
}

const Row: React.FC<RowProps> = ({ label, summary, page, checked, onClick }) => (
  <div className="tvs-row">
    <button
      className="tvs-item"
      data-page={page}
      onClick={onClick}
      {...(checked === undefined ? {} : { role: 'switch', 'aria-checked': checked })}
    >
      {page && (
        <svg className="tvs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={ICONS[page]} />
        </svg>
      )}
      <span className="tvs-text">
        <span>{label}</span>
        {summary && <small>{summary}</small>}
      </span>
      {checked !== undefined && <span className="tvs-switch" aria-hidden="true" />}
    </button>
  </div>
);

/** Haut/bas change de ligne en gardant la colonne, gauche/droite reste dans la ligne. */
const handleArrows = (e: React.KeyboardEvent<HTMLElement>) => {
  const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
  const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
  if (!vertical && !horizontal) return;
  if (horizontal && e.target instanceof HTMLInputElement) return; // déplace le curseur du texte

  const items = (row: Element) => [...row.querySelectorAll<HTMLElement>('button, input')];
  const rows = [...e.currentTarget.querySelectorAll('.tvs-row')];
  const row = (e.target as Element).closest('.tvs-row');
  if (!row) return;
  const step = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1;
  const column = items(row).indexOf(e.target as HTMLElement);

  e.preventDefault();
  if (horizontal) {
    items(row)[column + step]?.focus();
  } else {
    const next = rows[rows.indexOf(row) + step];
    if (next) items(next)[Math.min(column, items(next).length - 1)].focus();
  }
};

export const Settings: React.FC<SettingsProps> = ({ launcher, onLauncherChange, background, onBackgroundChange, update, isUpdating, onInstallUpdate, onClose }) => {
  const [page, setPage] = useState<Page>('root');
  const [name, setName] = useState(getUserName);
  const [weather, setWeather] = useState<WeatherSettings>(getWeatherSettings);
  const [screensaver, setScreensaver] = useState<number>(() => tv?.getScreensaver() ?? -1);
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<City[] | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const previousPage = useRef<Page>('root');

  const goTo = (next: Page) => {
    previousPage.current = page;
    setPage(next);
  };

  // En remontant, on retrouve la ligne d'où l'on vient.
  useEffect(() => {
    const target = panel.current?.querySelector<HTMLElement>(`[data-page="${previousPage.current}"]`)
      ?? panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?? panel.current?.querySelector<HTMLElement>('.tvs-row button');
    target?.focus();
  }, [page]);

  // Envoyées par MainActivity : Retour = Escape, Accueil = BrowserHome.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'BrowserHome' || (e.key === 'Escape' && page === 'root')) onClose();
      else if (e.key === 'Escape') goTo(page === 'photos' ? 'wallpaper' : 'root');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [page, onClose]);

  useEffect(() => {
    setCities(null);
    setSearchFailed(false);
    if (query.trim().length < 2) return;
    let stale = false;
    const timeout = setTimeout(() => {
      searchCities(query.trim())
        .then(found => { if (!stale) setCities(found); })
        .catch(() => { if (!stale) setSearchFailed(true); });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timeout);
    };
  }, [query]);

  const change = (updates: Partial<LauncherSettings>) => onLauncherChange({ ...launcher, ...updates });
  const changeWeather = (updates: Partial<WeatherSettings>) => setWeather(updateWeatherSettings(updates));

  const changeBackground = (id: string) => {
    saveBackground(id);
    onBackgroundChange(id);
  };

  const deletePhoto = (id: string) => {
    tv?.deletePhoto(id);
    if (id === background) changeBackground(getDefaultBackground());
  };

  const changeScreensaver = () => {
    const next = SCREENSAVER_DELAYS[(SCREENSAVER_DELAYS.indexOf(screensaver) + 1) % SCREENSAVER_DELAYS.length];
    tv?.setScreensaver(next);
    setScreensaver(tv?.getScreensaver() ?? -1);
  };

  const apps = sortApps(getApps(), launcher.order);
  const hiddenCount = apps.filter(app => launcher.hidden.includes(app.id)).length;
  const tileSize = TILE_SIZES.findIndex(size => size.id === launcher.tileSize);

  return (
    <div className="tvs-overlay" onClick={onClose}>
      <aside
        className="tvs-panel glass--dark"
        ref={panel}
        role="dialog"
        aria-label={TITLES[page]}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleArrows}
      >
        <h2 className="tvs-title">{TITLES[page]}</h2>
        <div className="tvs-list" key={page}>
          {page === 'root' && (
            <>
              {update && (
                <Row label={isUpdating ? 'Téléchargement…' : `Installer Nova ${update.version}`} summary="Mise à jour disponible" onClick={onInstallUpdate} />
              )}
              <Row page="apps" label={TITLES.apps} onClick={() => goTo('apps')}
                summary={`${apps.length} applis${hiddenCount ? `, ${hiddenCount} masquée${hiddenCount > 1 ? 's' : ''}` : ''}`} />
              <Row page="wallpaper" label={TITLES.wallpaper} onClick={() => goTo('wallpaper')}
                summary={getBackgrounds().find(option => option.id === background)?.name} />
              <Row page="look" label={TITLES.look} onClick={() => goTo('look')} summary="Affichage, écran de veille, nom" />
              <Row page="weather" label={TITLES.weather} onClick={() => goTo('weather')}
                summary={weather.enableWeather ? weather.locationName : 'Désactivée'} />
              <Row page="system" label={TITLES.system} onClick={() => goTo('system')} summary="Wi-Fi, clavier, applications…" />
              <Row page="about" label={TITLES.about} onClick={() => goTo('about')} summary={`Nova ${tv?.version()}`} />
            </>
          )}

          {page === 'apps' && (
            <p className="tvs-note">Depuis l'accueil, appui long sur une appli pour la déplacer ou la masquer.</p>
          )}
          {page === 'apps' && apps.map(app => {
            const hidden = launcher.hidden.includes(app.id);
            return (
              <div className="tvs-row" key={app.id}>
                <button
                  className="tvs-item"
                  role="switch"
                  aria-checked={!hidden}
                  onClick={() => change({
                    hidden: hidden ? launcher.hidden.filter(id => id !== app.id) : [...launcher.hidden, app.id],
                  })}
                >
                  <img className="tvs-banner" src={`/banner/${app.id}`} alt="" />
                  <span className="tvs-text">
                    <span>{app.name}</span>
                    {hidden && <small>Masquée</small>}
                  </span>
                  <span className="tvs-switch" aria-hidden="true" />
                </button>
              </div>
            );
          })}

          {page === 'photos' && <PhotoUpload onDelete={deletePhoto} onDone={() => goTo('wallpaper')} />}
          {page === 'wallpaper' && (
            <Row page="photos" label="Ajouter mes photos" summary="Depuis ton téléphone, avec un QR code" onClick={() => goTo('photos')} />
          )}
          {page === 'wallpaper' && inRows(getBackgrounds()).map(options => (
            <div className="tvs-row tvs-wallpapers" key={options[0].id}>
              {options.map(option => (
                <button
                  key={option.id}
                  className="tvs-wallpaper"
                  style={{ backgroundImage: `url(${getThumbnailUrl(option.id)})` }}
                  aria-label={option.name}
                  aria-pressed={option.id === background}
                  onClick={() => changeBackground(option.id)}
                />
              ))}
            </div>
          ))}

          {page === 'look' && (
            <>
              <Row label="Assombrir le fond" summary="Rend le texte plus lisible" checked={launcher.dimBackground}
                onClick={() => change({ dimBackground: !launcher.dimBackground })} />
              <Row label="Taille des applis" summary={TILE_SIZES[tileSize]?.name}
                onClick={() => change({ tileSize: TILE_SIZES[(tileSize + 1) % TILE_SIZES.length].id })} />
              <Row label="Lecteur de musique" summary="Affiche ce qui joue sur la télé" checked={launcher.showPlayer}
                onClick={() => change({ showPlayer: !launcher.showPlayer })} />
              <Row label="Continuer à regarder" summary="Films et séries commencés" checked={launcher.showWatchNext}
                onClick={() => change({ showWatchNext: !launcher.showWatchNext })} />
              <Row label="Écran de veille Nova" onClick={changeScreensaver}
                summary={screensaver < 0 ? 'Autorisation à donner avec adb, voir le README'
                  : screensaver === 0 ? 'Désactivé' : `Après ${screensaver} minutes`} />
              <label className="tvs-row tvs-field">
                <span>Votre nom</span>
                <input
                  value={name}
                  placeholder="Affiché à côté de Bonjour"
                  onChange={(e) => {
                    setName(e.target.value);
                    saveUserName(e.target.value);
                  }}
                />
              </label>
            </>
          )}

          {page === 'weather' && (
            <>
              <Row label="Afficher la météo" checked={weather.enableWeather}
                onClick={() => changeWeather({ enableWeather: !weather.enableWeather })} />
              <Row label="Unité" summary={weather.temperatureUnit === 'celsius' ? 'Celsius' : 'Fahrenheit'}
                onClick={() => changeWeather({ temperatureUnit: weather.temperatureUnit === 'celsius' ? 'fahrenheit' : 'celsius' })} />
              <label className="tvs-row tvs-field">
                <span>Ville : {weather.locationName || 'aucune'}</span>
                <input value={query} placeholder="Rechercher une ville" onChange={(e) => setQuery(e.target.value)} />
              </label>
              {cities?.map(city => (
                <Row key={`${city.latitude},${city.longitude}`} label={city.name} summary={city.region}
                  onClick={() => {
                    changeWeather({ latitude: city.latitude, longitude: city.longitude, locationName: city.name });
                    setQuery('');
                    panel.current?.querySelector<HTMLElement>('.tvs-row button')?.focus();
                  }} />
              ))}
              {cities?.length === 0 && <p className="tvs-note">Aucune ville trouvée.</p>}
              {searchFailed && <p className="tvs-note">Recherche impossible. Vérifiez la connexion.</p>}
            </>
          )}

          {page === 'system' && SYSTEM_SCREENS.map(({ action, name: label }) => (
            <Row key={action} label={label} onClick={() => tv?.openSettings(action)} />
          ))}

          {page === 'about' && (
            <>
              <img className="tvs-logo" src="/Logo.png" alt="Nova" />
              <p className="tvs-note">
                Version {tv?.version()}
                <br />Design et interface : RaphTHLN
                <br />Météo : Open-Meteo
                <br />Images : Pixabay, RaphTHLN
                <br />github.com/RaphTHLN/Nova
              </p>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
