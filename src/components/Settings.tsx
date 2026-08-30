import { useState, useEffect } from 'react';
import '../styles/Settings.css';
import { BACKGROUND_OPTIONS, getSavedBackground, saveBackground, type BackgroundOption } from '../utils/backgrounds';
import { getApiKeys, saveApiKeys, type ApiKeys } from '../utils/apiKeys';
import { getWeatherSettings, updateWeatherSettings, detectUserLocation } from '../utils/weatherSettings';
import { getUserSettings, updateUserSettings, type UserSettings } from '../utils/userSettings';
import { useOptionalDebug } from '../contexts/DebugContext';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  onBackgroundChange?: (backgroundId: string) => void;
  debugMode?: boolean;
  onNotificationsToggle?: (enabled: boolean) => void;
  notificationsEnabled?: boolean;
}

type SettingsSection = 'general' | 'api' | 'weather' | 'about' | 'debug';

interface Contributor {
  login: string;
  avatar_url: string;
  html_url: string;
}

export const Settings: React.FC<SettingsProps> = ({ isOpen, onClose, onBackgroundChange, debugMode = false, onNotificationsToggle, notificationsEnabled = true }) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');
  const [selectedBackground, setSelectedBackground] = useState<string>(getSavedBackground());
  const [apiKeys, setApiKeys] = useState<ApiKeys>(getApiKeys());
  const [showKeys, setShowKeys] = useState<{ [key: string]: boolean }>({});
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [version, setVersion] = useState<string>('1.0.0');
  const [weatherSettings, setWeatherSettings] = useState(getWeatherSettings());
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [userSettings, setUserSettings] = useState<UserSettings>(getUserSettings());
  const debug = useOptionalDebug();

  useEffect(() => {
    if (isOpen) {
      setSelectedBackground(getSavedBackground());
    }
  }, [isOpen]);

  useEffect(() => {
    if (activeSection === 'about' && contributors.length === 0) {
      fetch('https://api.github.com/repos/RaphTHLN/Nova/contributors')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setContributors(data);
          }
        })
        .catch(err => {
          console.error("Erreur lors de la récupération des contributeurs:", err);
          if (debug?.debugMode && debug?.notificationsEnabled) {
            debug.showPopUp({
              type: 'warning',
              title: 'Erreur Contributors',
              message: 'Impossible de charger la liste des contributeurs',
              duration: 4000,
              sound: true,
            });
          }
        });
    } 
      fetch('https://api.github.com/repos/RaphTHLN/Nova/releases/latest')
        .then(res => res.json())
        .then(data => {
          if (data.tag_name) {
            setVersion(data.tag_name);
          }
        })
        .catch(err => {
          console.error("Erreur lors de la récupération de la version :", err);
          if (debug?.debugMode && debug?.notificationsEnabled) {
            debug.showPopUp({
              type: 'warning',
              title: 'Erreur Version',
              message: 'Impossible de charger la version',
              duration: 4000,
              sound: true,
            });
          }
        })

  }, [activeSection, contributors.length, debug]);

  const handleBackgroundSelect = (backgroundId: string) => {
    setSelectedBackground(backgroundId);
    saveBackground(backgroundId);
    if (onBackgroundChange) {
      onBackgroundChange(backgroundId);
    }
  };

  const handleApiKeyChange = (key: keyof ApiKeys, value: string) => {
    const updated = { ...apiKeys, [key]: value };
    setApiKeys(updated);
    saveApiKeys(updated);
  };

  const toggleKeyVisibility = (key: string) => {
    setShowKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleWeatherSettingsChange = (updates: Partial<typeof weatherSettings>) => {
    const updated = { ...weatherSettings, ...updates };
    setWeatherSettings(updated);
    updateWeatherSettings(updated);
  };

  const handleDetectLocation = async () => {
    setDetectingLocation(true);
    try {
      const location = await detectUserLocation();
      if (location) {
        handleWeatherSettingsChange({
          latitude: location.latitude,
          longitude: location.longitude,
          locationName: `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`,
        });
      } else {
        alert('Impossible de détecter votre localisation. Veuillez vérifier vos permissions.');
        if (debug?.debugMode && debug?.notificationsEnabled) {
          debug.showPopUp({
            type: 'error',
            title: 'Erreur Localisation',
            message: 'Impossible de détecter votre localisation',
            duration: 4000,
            sound: true,
          });
        }
      }
    } catch (error) {
      console.error('Erreur lors de la détection de localisation:', error);
      if (debug?.debugMode && debug?.notificationsEnabled) {
        const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
        debug.showPopUp({
          type: 'error',
          title: 'Erreur Localisation',
          message: errorMessage,
          duration: 4000,
          sound: true,
        });
      }
    } finally {
      setDetectingLocation(false);
    }
  };

  const handleUserNameChange = (name: string) => {
    const updated = { ...userSettings, name };
    setUserSettings(updated);
    updateUserSettings(updated);
  };

  const handleAlarmChange = (updates: Partial<UserSettings['alarm']>) => {
    const updated = {
      ...userSettings,
      alarm: {
        ...userSettings.alarm,
        ...updates,
      },
    };
    setUserSettings(updated);
    updateUserSettings(updated);
  };

  const formatAlarmTime = (hour: number, minute: number) => {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  };

  const playAlarmPreview = () => {
    const AudioCtor = window.AudioContext || (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtor) {
      return;
    }

    const audioContext = new AudioCtor();
    const sound = userSettings.alarm.sound;
    const sequence = sound === 'gentle'
      ? [392, 523.25, 392]
      : sound === 'sharp'
        ? [880, 660, 880, 660]
        : [659.25, 783.99, 659.25];

    sequence.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = sound === 'sharp' ? 'square' : 'sine';
      oscillator.frequency.value = frequency;

      const delay = index * 0.42;
      gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime + delay);
      gainNode.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + delay + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + delay + 0.45);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(audioContext.currentTime + delay);
      oscillator.stop(audioContext.currentTime + delay + 0.5);
    });

    void audioContext.resume();
  };

  if (!isOpen) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-window" onClick={(e) => e.stopPropagation()}>
        <button 
          className="settings-close" 
          onClick={onClose}
          aria-label="Fermer les paramètres"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>

        <div className="settings-container">
          <nav className="settings-nav">
            <div className="settings-logo-container">
              <img src="/Logo.png" alt="Nova" className="settings-logo" />
            </div>
            <ul className="settings-menu">
              <li>
                <button
                  className={`settings-menu-item ${activeSection === 'general' ? 'active' : ''}`}
                  onClick={() => setActiveSection('general')}
                >
                  <span className="settings-menu-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="800px" height="800px" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="3" stroke="rgba(234, 234, 255, 0.75)" strokeWidth="1.5"/>
                      <path d="M3.66122 10.6392C4.13377 10.9361 4.43782 11.4419 4.43782 11.9999C4.43781 12.558 4.13376 13.0638 3.66122 13.3607C3.33966 13.5627 3.13248 13.7242 2.98508 13.9163C2.66217 14.3372 2.51966 14.869 2.5889 15.3949C2.64082 15.7893 2.87379 16.1928 3.33973 16.9999C3.80568 17.8069 4.03865 18.2104 4.35426 18.4526C4.77508 18.7755 5.30694 18.918 5.83284 18.8488C6.07287 18.8172 6.31628 18.7185 6.65196 18.5411C7.14544 18.2803 7.73558 18.2699 8.21895 18.549C8.70227 18.8281 8.98827 19.3443 9.00912 19.902C9.02332 20.2815 9.05958 20.5417 9.15224 20.7654C9.35523 21.2554 9.74458 21.6448 10.2346 21.8478C10.6022 22 11.0681 22 12 22C12.9319 22 13.3978 22 13.7654 21.8478C14.2554 21.6448 14.6448 21.2554 14.8478 20.7654C14.9404 20.5417 14.9767 20.2815 14.9909 19.9021C15.0117 19.3443 15.2977 18.8281 15.7811 18.549C16.2644 18.27 16.8545 18.2804 17.3479 18.5412C17.6837 18.7186 17.9271 18.8173 18.1671 18.8489C18.693 18.9182 19.2249 18.7756 19.6457 18.4527C19.9613 18.2106 20.1943 17.807 20.6603 17C20.8677 16.6407 21.029 16.3614 21.1486 16.1272M20.3387 13.3608C19.8662 13.0639 19.5622 12.5581 19.5621 12.0001C19.5621 11.442 19.8662 10.9361 20.3387 10.6392C20.6603 10.4372 20.8674 10.2757 21.0148 10.0836C21.3377 9.66278 21.4802 9.13092 21.411 8.60502C21.3591 8.2106 21.1261 7.80708 20.6601 7.00005C20.1942 6.19301 19.9612 5.7895 19.6456 5.54732C19.2248 5.22441 18.6929 5.0819 18.167 5.15113C17.927 5.18274 17.6836 5.2814 17.3479 5.45883C16.8544 5.71964 16.2643 5.73004 15.781 5.45096C15.2977 5.1719 15.0117 4.6557 14.9909 4.09803C14.9767 3.71852 14.9404 3.45835 14.8478 3.23463C14.6448 2.74458 14.2554 2.35523 13.7654 2.15224C13.3978 2 12.9319 2 12 2C11.0681 2 10.6022 2 10.2346 2.15224C9.74458 2.35523 9.35523 2.74458 9.15224 3.23463C9.05958 3.45833 9.02332 3.71848 9.00912 4.09794C8.98826 4.65566 8.70225 5.17191 8.21891 5.45096C7.73557 5.73002 7.14548 5.71959 6.65205 5.4588C6.31633 5.28136 6.0729 5.18269 5.83285 5.15108C5.30695 5.08185 4.77509 5.22436 4.35427 5.54727C4.03866 5.78945 3.80569 6.19297 3.33974 7C3.13231 7.35929 2.97105 7.63859 2.85138 7.87273" stroke="rgba(234, 234, 255, 0.75)" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </span>
                  Options Générales
                </button>
              </li>
              <li>
                <button
                  className={`settings-menu-item ${activeSection === 'api' ? 'active' : ''}`}
                  onClick={() => setActiveSection('api')}
                >
                  <span className="settings-menu-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                  </span>
                  Clés & Api
                </button>
              </li>
              <li>
                <button
                  className={`settings-menu-item ${activeSection === 'weather' ? 'active' : ''}`}
                  onClick={() => setActiveSection('weather')}
                >
                  <span className="settings-menu-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M19 17H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2z"/>
                      <path d="M12 1v2M4.22 4.22l1.41 1.41M1 12h2M4.22 19.78l1.41-1.41M12 21v2M19.78 19.78l-1.41-1.41M21 12h-2M19.78 4.22l-1.41 1.41"/>
                    </svg>
                  </span>
                  Météo
                </button>
              </li>
              <li>
                <button
                  className={`settings-menu-item ${activeSection === 'about' ? 'active' : ''}`}
                  onClick={() => setActiveSection('about')}
                >
                  <span className="settings-menu-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="12" y1="16" x2="12" y2="12"/>
                      <circle cx="12" cy="8" r="0.25" fill="currentColor"/>
                    </svg>
                  </span>
                  À propos
                </button>
              </li>
              {debugMode && (
                <li>
                  <button
                    className={`settings-menu-item ${activeSection === 'debug' ? 'active' : ''}`}
                    onClick={() => setActiveSection('debug')}
                  >
                    <span className="settings-menu-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2L2 7l10 5 10-5-10-5z"/>
                        <path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>
                      </svg>
                    </span>
                    Debug Mode
                  </button>
                </li>
              )}
            </ul>
          </nav>

          <div className="settings-content">
            {activeSection === 'general' && (
              <div className="settings-section">
                <h3>Options Générales</h3>
                <div className="settings-option-group">
                  <label className="settings-label">Nom d'utilisateur</label>
                  <p className="settings-description">
                    Entrez votre nom pour personnaliser vos salutations.
                  </p>
                  <input
                    type="text"
                    className="api-key-input"
                    value={userSettings.name}
                    onChange={(e) => handleUserNameChange(e.target.value)}
                    placeholder="Votre nom"
                  />
                </div>
                <div className="settings-option-group">
                  <label className="settings-label">Réveil</label>
                  <p className="settings-description">
                    Réglez une heure de réveil et choisissez une sonnerie. La sonnerie par défaut est conservée si vous ne changez rien.
                  </p>

                  <div className="toggle-switch">
                    <input
                      type="checkbox"
                      id="alarm-toggle"
                      className="toggle-input"
                      checked={userSettings.alarm.enabled}
                      onChange={(e) => handleAlarmChange({ enabled: e.target.checked })}
                    />
                    <label htmlFor="alarm-toggle" className="toggle-label">
                      {userSettings.alarm.enabled ? 'Réveil activé' : 'Réveil désactivé'}
                    </label>
                  </div>

                  <div className="alarm-config-grid">
                    <div>
                      <label className="api-key-label">Heure du réveil</label>
                      <input
                        type="time"
                        className="api-key-input"
                        value={formatAlarmTime(userSettings.alarm.hour, userSettings.alarm.minute)}
                        onChange={(e) => {
                          const [hours, minutes] = e.target.value.split(':').map(Number);
                          handleAlarmChange({ hour: hours, minute: minutes });
                        }}
                      />
                    </div>

                    <div>
                      <label className="api-key-label">Sonnerie</label>
                      <select
                        className="api-key-input alarm-select"
                        value={userSettings.alarm.sound}
                        onChange={(e) => handleAlarmChange({ sound: e.target.value as UserSettings['alarm']['sound'] })}
                      >
                        <option value="default">Par défaut</option>
                        <option value="gentle">Doux</option>
                        <option value="sharp">Aigüe</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="alarm-preview-button"
                    onClick={playAlarmPreview}
                  >
                    ▶ Prévisualiser la sonnerie
                  </button>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Fond d'écran</label>
                  <p className="settings-description">
                    Choisissez le fond d'écran affiché lorsqu'aucune musique n'est en cours de lecture.
                  </p>
                  <div className="background-selector">
                    {BACKGROUND_OPTIONS.map((background: BackgroundOption) => (
                      <button
                        key={background.id}
                        className={`background-option ${selectedBackground === background.id ? 'selected' : ''}`}
                        onClick={() => handleBackgroundSelect(background.id)}
                        aria-label={`Sélectionner ${background.name}`}
                      >
                        <div 
                          className="background-thumbnail"
                          style={{
                            backgroundImage: `url(${background.thumbnail || background.url})`
                          }}
                        />
                        <span className="background-name">{background.name}</span>
                        {selectedBackground === background.id && (
                          <div className="background-check">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'api' && (
              <div className="settings-section">
                <h3>Clés & Api</h3>
                <p className="settings-description">
                  Configurez vos clés API autrement que dans le ".env". Les clés sont stockées localement dans votre navigateur.
                </p>
                
                <div className="settings-option-group">
                  <label className="settings-label">Spotify API</label>
                  <div className="api-key-input-group">
                    <label className="api-key-label">Client ID</label>
                    <div className="api-key-input-wrapper">
                      <input
                        type={showKeys.spotifyClientId ? 'text' : 'password'}
                        className="api-key-input"
                        value={apiKeys.spotifyClientId || ''}
                        onChange={(e) => handleApiKeyChange('spotifyClientId', e.target.value)}
                        placeholder="Votre Spotify Client ID"
                      />
                      <button
                        type="button"
                        className="api-key-toggle"
                        onClick={() => toggleKeyVisibility('spotifyClientId')}
                      >
                        {showKeys.spotifyClientId ? '👁️' : '👁️‍🗨️'}
                      </button>
                    </div>
                  </div>
                  
                  <div className="api-key-input-group">
                    <label className="api-key-label">Client Secret</label>
                    <div className="api-key-input-wrapper">
                      <input
                        type={showKeys.spotifyClientSecret ? 'text' : 'password'}
                        className="api-key-input"
                        value={apiKeys.spotifyClientSecret || ''}
                        onChange={(e) => handleApiKeyChange('spotifyClientSecret', e.target.value)}
                        placeholder="Votre Spotify Client Secret"
                      />
                      <button
                        type="button"
                        className="api-key-toggle"
                        onClick={() => toggleKeyVisibility('spotifyClientSecret')}
                      >
                        {showKeys.spotifyClientSecret ? '👁️' : '👁️‍🗨️'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'weather' && (
              <div className="settings-section">
                <h3>Paramètres Météo</h3>
                <p className="settings-description">
                  Configurez votre localisation et vos préférences pour les données météo.
                  <br />
                  <small>API: Open-Meteo (gratuite, aucune clé requise)</small>
                </p>

                <div className="settings-option-group">
                  <label className="settings-label">Localisation</label>
                  
                  <div className="weather-location-input-group">
                    <div className="weather-preset-buttons">
                      <button
                        className="weather-preset-button"
                        onClick={handleDetectLocation}
                        disabled={detectingLocation}
                      >
                        {detectingLocation ? '🔍 Détection...' : '📍 Détecter ma position'}
                      </button>
                    </div>

                    <div className="weather-location-manual">
                      <label className="api-key-label">Latitude</label>
                      <input
                        type="number"
                        className="api-key-input"
                        min="-90"
                        max="90"
                        step="0.0001"
                        value={weatherSettings.latitude || ''}
                        onChange={(e) =>
                          handleWeatherSettingsChange({
                            latitude: e.target.value ? parseFloat(e.target.value) : null,
                          })
                        }
                        placeholder="ex: 48.8566"
                      />

                      <label className="api-key-label">Longitude</label>
                      <input
                        type="number"
                        className="api-key-input"
                        min="-180"
                        max="180"
                        step="0.0001"
                        value={weatherSettings.longitude || ''}
                        onChange={(e) =>
                          handleWeatherSettingsChange({
                            longitude: e.target.value ? parseFloat(e.target.value) : null,
                          })
                        }
                        placeholder="ex: 2.3522"
                      />

                      <label className="api-key-label">Nom du lieu (optionnel)</label>
                      <input
                        type="text"
                        className="api-key-input"
                        value={weatherSettings.locationName || ''}
                        onChange={(e) =>
                          handleWeatherSettingsChange({ locationName: e.target.value })
                        }
                        placeholder="ex: Paris, France"
                      />
                    </div>
                  </div>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Unité de température</label>
                  <div className="weather-unit-selector">
                    <button
                      className={`weather-unit-button ${
                        weatherSettings.temperatureUnit === 'celsius' ? 'active' : ''
                      }`}
                      onClick={() =>
                        handleWeatherSettingsChange({ temperatureUnit: 'celsius' })
                      }
                    >
                      °C Celsius
                    </button>
                    <button
                      className={`weather-unit-button ${
                        weatherSettings.temperatureUnit === 'fahrenheit' ? 'active' : ''
                      }`}
                      onClick={() =>
                        handleWeatherSettingsChange({ temperatureUnit: 'fahrenheit' })
                      }
                    >
                      °F Fahrenheit
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'about' && (
              <div className="settings-section about-section">
                <div className="about-header">
                  <img src="/Logo.png" alt="Nova" className="about-logo" />
                  <p className="version-tag">Version {version}</p>
                  <a 
                    href="https://github.com/RaphTHLN/Nova" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="github-link"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v 3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                    </svg>
                    Voir sur GitHub
                  </a>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Contributeurs</label>
                  <p className="settings-description">Les passionnés qui font vivre le projet.</p>
                  <div className="contributors-list">
                    {contributors.map(user => (
                      <a 
                        key={user.login} 
                        href={user.html_url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="contributor-card"
                        title={user.login}
                      >
                        <img src={user.avatar_url} alt={user.login} />
                        <span>{user.login}</span>
                      </a>
                    ))}
                    {contributors.length === 0 && <p className="loading-text">Chargement des contributeurs...</p>}
                  </div>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Crédits</label>
                  <div className="credits-grid">
                    <div className="credit-item">
                      <strong>Design & UI</strong>
                      <span>RaphTHLN</span>
                    </div>
                    <div className="credit-item">
                      <strong>Framework</strong>
                      <span>React + TypeScript</span>
                    </div>
                    <div className="credit-item">
                      <strong>Services</strong>
                      <span>Spotify API</span>
                    </div>
                    <div className="credit-item">
                      <strong>Météo</strong>
                      <span>
                        <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                          Open-Meteo API
                        </a>
                      </span>
                    </div>
                    <div className="credit-item">
                      <strong>Crédits Images</strong>
                      <span>Spotify API, Pixabay, RaphTHLN</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'debug' && debugMode && (
              <div className="settings-section">
                <h3>🐛 Debug Mode</h3>
                <p className="settings-description">
                  Mode de débogage activé. Cette section contient des informations techniques et des outils de développement.
                </p>

                <div className="settings-option-group">
                  <label className="settings-label">Notifications de debug</label>
                  <p className="settings-description">
                    Afficher les popups de notification lors d'erreurs détectées.
                  </p>
                  <div className="toggle-switch">
                    <input
                      type="checkbox"
                      id="notifications-toggle"
                      className="toggle-input"
                      checked={notificationsEnabled}
                      onChange={(e) => onNotificationsToggle?.(e.target.checked)}
                    />
                    <label htmlFor="notifications-toggle" className="toggle-label">
                      {notificationsEnabled ? 'Notifications activées' : 'Notifications désactivées'}
                    </label>
                  </div>
                </div>
                
                <div className="settings-option-group">
                  <label className="settings-label">Informations système</label>
                  <div className="debug-info">
                    <div className="debug-info-item">
                      <span className="debug-info-label">User Agent:</span>
                      <span className="debug-info-value">{navigator.userAgent}</span>
                    </div>
                    <div className="debug-info-item">
                      <span className="debug-info-label">Langue:</span>
                      <span className="debug-info-value">{navigator.language}</span>
                    </div>
                    <div className="debug-info-item">
                      <span className="debug-info-label">Résolution:</span>
                      <span className="debug-info-value">{window.screen.width}x{window.screen.height}</span>
                    </div>
                    <div className="debug-info-item">
                      <span className="debug-info-label">Résolution viewport:</span>
                      <span className="debug-info-value">{window.innerWidth}x{window.innerHeight}</span>
                    </div>
                    <div className="debug-info-item">
                      <span className="debug-info-label">Cookies activés:</span>
                      <span className="debug-info-value">{navigator.cookieEnabled ? 'Oui' : 'Non'}</span>
                    </div>
                    <div className="debug-info-item">
                      <span className="debug-info-label">LocalStorage:</span>
                      <span className="debug-info-value">
                        {typeof Storage !== 'undefined' ? 'Disponible' : 'Non disponible'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Actions de débogage</label>
                  <div className="debug-actions">
                    <button
                      className="debug-action-button"
                      onClick={() => {
                        console.log('📊 État de l\'application:', {
                          selectedBackground,
                          apiKeys,
                          contributors: contributors.length,
                          version
                        });
                        alert('Informations affichées dans la console');
                      }}
                    >
                      Afficher l'état dans la console
                    </button>
                    <button
                      className="debug-action-button"
                      onClick={() => {
                        localStorage.clear();
                        alert('LocalStorage vidé');
                        window.location.reload();
                      }}
                    >
                      Vider le LocalStorage
                    </button>
                    <button
                      className="debug-action-button"
                      onClick={() => {
                        const cache = document.querySelector('link[rel="preload"]');
                        console.log('Cache:', cache);
                        alert('Vérifiez la console pour les informations de cache');
                      }}
                    >
                      Vérifier le cache
                    </button>
                  </div>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Logs réseau</label>
                  <div className="debug-logs">
                    <p className="settings-description">
                      Ouvrez la console du navigateur (F12) pour voir les logs détaillés des requêtes réseau.
                    </p>
                    <button
                      className="debug-action-button"
                      onClick={() => {
                        fetch('/data')
                          .then(res => res.json())
                          .then(data => {
                            console.log('📡 Réponse API /data:', data);
                            alert('Réponse API affichée dans la console');
                          })
                          .catch(err => {
                            console.error('❌ Erreur API:', err);
                            alert('Erreur API - voir la console');
                          });
                      }}
                    >
                      Tester l'endpoint /data
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};