import { useState, useEffect } from 'react';
import '../styles/Settings.css';
import { BACKGROUND_OPTIONS, getSavedBackground, saveBackground, type BackgroundOption } from '../utils/backgrounds';
import { getApiKeys, saveApiKeys, type ApiKeys } from '../utils/apiKeys';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
  onBackgroundChange?: (backgroundId: string) => void;
}

type SettingsSection = 'general' | 'api' | 'weather' | 'about';

export const Settings: React.FC<SettingsProps> = ({ isOpen, onClose, onBackgroundChange }) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');
  const [selectedBackground, setSelectedBackground] = useState<string>(getSavedBackground());
  const [apiKeys, setApiKeys] = useState<ApiKeys>(getApiKeys());
  const [showKeys, setShowKeys] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    if (isOpen) {
      setSelectedBackground(getSavedBackground());
    }
  }, [isOpen]);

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
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="3"/>
                      <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"/>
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
            </ul>
          </nav>

          <div className="settings-content">
            {activeSection === 'general' && (
              <div className="settings-section">
                <h3>Options Générales</h3>
                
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
                  Configurez vos clés API pour les différents services. Les clés sont stockées localement dans votre navigateur.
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
                        aria-label={showKeys.spotifyClientId ? 'Masquer' : 'Afficher'}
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
                        aria-label={showKeys.spotifyClientSecret ? 'Masquer' : 'Afficher'}
                      >
                        {showKeys.spotifyClientSecret ? '👁️' : '👁️‍🗨️'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="settings-option-group">
                  <label className="settings-label">Météo API</label>
                  <div className="api-key-input-group">
                    <label className="api-key-label">Clé API Météo</label>
                    <div className="api-key-input-wrapper">
                      <input
                        type={showKeys.weatherApiKey ? 'text' : 'password'}
                        className="api-key-input"
                        value={apiKeys.weatherApiKey || ''}
                        onChange={(e) => handleApiKeyChange('weatherApiKey', e.target.value)}
                        placeholder="Votre clé API météo (OpenWeatherMap, etc.)"
                      />
                      <button
                        type="button"
                        className="api-key-toggle"
                        onClick={() => toggleKeyVisibility('weatherApiKey')}
                        aria-label={showKeys.weatherApiKey ? 'Masquer' : 'Afficher'}
                      >
                        {showKeys.weatherApiKey ? '👁️' : '👁️‍🗨️'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="api-keys-note">
                  <p>ℹ️ Note : Les clés sont stockées localement dans votre navigateur. Pour que les changements prennent effet, vous devrez peut-être recharger la page.</p>
                </div>
              </div>
            )}
            {activeSection === 'weather' && (
              <div className="settings-section">
                <h3>Météo</h3>
                <p>Gestion de la météo.</p>
                {/* TODO: Ajouter la gestion de la météo */}
              </div>
            )}
            {activeSection === 'about' && (
              <div className="settings-section">
                <h3>À propos</h3>
                <p>À propos de Nova.</p>
                {/* TODO: Ajouter la gestion de l'à propos */}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

