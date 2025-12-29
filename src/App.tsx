import { useState, useEffect, useCallback } from 'react';
import { Clock } from './components/Clock';
import { Player } from './components/Player';
import { LoadingScreen } from './components/LoadingScreen';
import { Greeting } from './components/Greeting';
import { Weather } from './components/Weather';
import { Settings } from './components/Settings';
import { JellyfishBackground } from './components/JellyfishBackground';
import { fetchTrackData } from './api';
import { TrackData } from './types';
import { getSavedBackground, getBackgroundUrl } from './utils/backgrounds';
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

    // Chargement initial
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

  // Afficher l'écran de chargement pendant le chargement initial
  if (isLoading) {
    return <LoadingScreen />;
  }

  // Déterminer quel fond afficher
  const showDefaultBackground = !trackData.playing && !backgroundImage;
  const defaultBackgroundUrl = getBackgroundUrl(defaultBackgroundId);

  return (
    <>
      {showDefaultBackground ? (
        <JellyfishBackground imageUrl={defaultBackgroundUrl} />
      ) : (
        <div 
          className="background-image"
          style={{
            backgroundImage: backgroundImage ? `url(${backgroundImage})` : 'none'
          }}
        />
      )}
      <main className="content-container">
        <Greeting />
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"/>
          </svg>
        </button>
      </main>
      <Settings 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        onBackgroundChange={handleBackgroundChange}
      />
    </>
  );
}

export default App;
