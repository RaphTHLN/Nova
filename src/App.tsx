import { useState, useEffect, useCallback } from 'react';
import { Clock } from './components/Clock';
import { Player } from './components/Player';
import { LoadingScreen } from './components/LoadingScreen';
import { Greeting } from './components/Greeting';
import { Weather } from './components/Weather';
import { Settings } from './components/Settings';
import { PopUp, usePopUp } from './components/PopUp';
import { DebugProvider } from './contexts/DebugContext';
import { fetchTrackData } from './api';
import { TrackData } from './types';
import { getSavedBackground, getBackgroundUrl } from './utils/backgrounds';
import { getUserName } from './utils/userSettings';
import { useKonamiCode } from './hooks/useKonamiCode';
import './styles/index.css';

const REFRESH_INTERVAL = 5000; 
const ERROR_RETRY_DELAY = 10000;

function App() {
  const [trackData, setTrackData] = useState<TrackData>({ playing: false });
  const [backgroundImage, setBackgroundImage] = useState<string>('');
  const [defaultBackgroundId, setDefaultBackgroundId] = useState<string>(getSavedBackground());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [debugMode, setDebugMode] = useState<boolean>(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(true);
  const { popups, showPopUp } = usePopUp();

  useKonamiCode(() => {
    setDebugMode(true);
    console.log('🐛 Debug Mode activé !');
    if (notificationsEnabled) {
      showPopUp({
        type: 'info',
        title: 'Mode Debug Activé',
        message: 'Les fonctionnalités de débogage sont maintenant disponibles',
        duration: 4000,
        sound: true,
      });
    }
  });

  const handleAlbumImageChange = useCallback((imageUrl: string) => {
    setBackgroundImage(imageUrl);
  }, []);

  useEffect(() => {
    let intervalId: number | null = null;
    let timeoutId: number | null = null;

    const loadTrackData = async () => {
      try {
        setIsLoading(false);
        setError(null);
        const data = await fetchTrackData();
        setTrackData(data);
        
        // Gestion des erreurs d'authentification
        if (data.error === 'No token found') {
          setError('Authentification requise. Redirection en cours...');
          // Rediriger vers la page d'accueil pour déclencher l'OAuth
          window.location.href = '/';
          return;
        }
        
        if (data.playing && data.artist_image) {
          // Prioritize artist image for background
          setBackgroundImage(data.artist_image);
        } else if (data.playing && data.album_image) {
          // Fallback to album image if artist image is not available
          setBackgroundImage(data.album_image);
        } else {
          // Pas de musique, utiliser le fond par défaut sélectionné
          setBackgroundImage('');
        }
        
        // Réinitialiser l'intervalle normal en cas de succès
        if (intervalId) {
          clearInterval(intervalId);
        }
        intervalId = setInterval(loadTrackData, REFRESH_INTERVAL);
      } catch (error) {
        console.error('Failed to fetch data:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to fetch track data';
        setError(errorMessage);
        setTrackData({ playing: false, error: errorMessage });
        setBackgroundImage('');
        
        // Si c'est une erreur de connexion, ne pas réessayer automatiquement
        const isConnectionError = errorMessage.includes('serveur backend') || errorMessage.includes('ECONNREFUSED');
        
        // Afficher une popup d'erreur en debug mode
        if (debugMode && notificationsEnabled) {
          showPopUp({
            type: 'error',
            title: 'Erreur Spotify',
            message: errorMessage,
            duration: 5000,
            sound: true,
          });
        }
        
        if (!isConnectionError) {
          // En cas d'erreur autre que connexion, réessayer après un délai plus long
          if (intervalId) {
            clearInterval(intervalId);
          }
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
          timeoutId = setTimeout(() => {
            loadTrackData();
          }, ERROR_RETRY_DELAY);
        } else {
          // Arrêter les tentatives si le serveur n'est pas disponible
          if (intervalId) {
            clearInterval(intervalId);
          }
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
        }
      }
    };

    setIsLoading(true);
    loadTrackData();

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const handleBackgroundChange = useCallback((backgroundId: string) => {
    setDefaultBackgroundId(backgroundId);
  }, []);

  if (isLoading) {
    return <LoadingScreen />;
  }

  const defaultBackgroundUrl = getBackgroundUrl(defaultBackgroundId);
  const backgroundUrl = backgroundImage || defaultBackgroundUrl;

  return (
    <>
      <div 
        className="background-image"
        style={{
          backgroundImage: backgroundUrl ? `url(${backgroundUrl})` : 'none'
        }}
      />
      <DebugProvider value={{ debugMode, showPopUp, notificationsEnabled }}>
        <main className="content-container">
          <Greeting userName={getUserName()} />
          <Weather />
          <Clock />
        {error && (
          <div className="error-message" role="alert">
            <p>{error}</p>
            {trackData.error && trackData.error !== error && (
              <p className="error-details">{trackData.error}</p>
            )}
            <button 
              onClick={() => window.location.reload()} 
              className="retry-button"
              aria-label="Réessayer"
            >
              Réessayer
            </button>
          </div>
        )}
        <Player 
          trackData={trackData} 
          onAlbumImageChange={handleAlbumImageChange}
        />
        <button 
          className="settings-button"
          onClick={() => setIsSettingsOpen(true)}
          aria-label="Ouvrir les paramètres"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="800px" height="800px" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="3" stroke="rgba(234, 234, 255, 0.75)" stroke-width="1.5"/>
            <path d="M3.66122 10.6392C4.13377 10.9361 4.43782 11.4419 4.43782 11.9999C4.43781 12.558 4.13376 13.0638 3.66122 13.3607C3.33966 13.5627 3.13248 13.7242 2.98508 13.9163C2.66217 14.3372 2.51966 14.869 2.5889 15.3949C2.64082 15.7893 2.87379 16.1928 3.33973 16.9999C3.80568 17.8069 4.03865 18.2104 4.35426 18.4526C4.77508 18.7755 5.30694 18.918 5.83284 18.8488C6.07287 18.8172 6.31628 18.7185 6.65196 18.5411C7.14544 18.2803 7.73558 18.2699 8.21895 18.549C8.70227 18.8281 8.98827 19.3443 9.00912 19.902C9.02332 20.2815 9.05958 20.5417 9.15224 20.7654C9.35523 21.2554 9.74458 21.6448 10.2346 21.8478C10.6022 22 11.0681 22 12 22C12.9319 22 13.3978 22 13.7654 21.8478C14.2554 21.6448 14.6448 21.2554 14.8478 20.7654C14.9404 20.5417 14.9767 20.2815 14.9909 19.9021C15.0117 19.3443 15.2977 18.8281 15.7811 18.549C16.2644 18.27 16.8545 18.2804 17.3479 18.5412C17.6837 18.7186 17.9271 18.8173 18.1671 18.8489C18.693 18.9182 19.2249 18.7756 19.6457 18.4527C19.9613 18.2106 20.1943 17.807 20.6603 17C20.8677 16.6407 21.029 16.3614 21.1486 16.1272M20.3387 13.3608C19.8662 13.0639 19.5622 12.5581 19.5621 12.0001C19.5621 11.442 19.8662 10.9361 20.3387 10.6392C20.6603 10.4372 20.8674 10.2757 21.0148 10.0836C21.3377 9.66278 21.4802 9.13092 21.411 8.60502C21.3591 8.2106 21.1261 7.80708 20.6601 7.00005C20.1942 6.19301 19.9612 5.7895 19.6456 5.54732C19.2248 5.22441 18.6929 5.0819 18.167 5.15113C17.927 5.18274 17.6836 5.2814 17.3479 5.45883C16.8544 5.71964 16.2643 5.73004 15.781 5.45096C15.2977 5.1719 15.0117 4.6557 14.9909 4.09803C14.9767 3.71852 14.9404 3.45835 14.8478 3.23463C14.6448 2.74458 14.2554 2.35523 13.7654 2.15224C13.3978 2 12.9319 2 12 2C11.0681 2 10.6022 2 10.2346 2.15224C9.74458 2.35523 9.35523 2.74458 9.15224 3.23463C9.05958 3.45833 9.02332 3.71848 9.00912 4.09794C8.98826 4.65566 8.70225 5.17191 8.21891 5.45096C7.73557 5.73002 7.14548 5.71959 6.65205 5.4588C6.31633 5.28136 6.0729 5.18269 5.83285 5.15108C5.30695 5.08185 4.77509 5.22436 4.35427 5.54727C4.03866 5.78945 3.80569 6.19297 3.33974 7C3.13231 7.35929 2.97105 7.63859 2.85138 7.87273" stroke="rgba(234, 234, 255, 0.75)" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </main>
      <Settings 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        onBackgroundChange={handleBackgroundChange}
        debugMode={debugMode}
        onNotificationsToggle={setNotificationsEnabled}
        notificationsEnabled={notificationsEnabled}
      />
    </DebugProvider>
      {popups.map(popup => (
        <PopUp
          key={popup.id}
          type={popup.type}
          title={popup.title}
          message={popup.message}
          duration={popup.duration}
          sound={popup.sound}
          onClose={() => {
            popup.onClose?.();
          }}
        />
      ))}
    </>
  );
}

export default App;
