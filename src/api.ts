import { TrackData } from './types';

export async function fetchTrackData(): Promise<TrackData> {
  try {
    const response = await fetch('/data');
    
    if (response.status === 401) {
      return { playing: false, error: 'No token found' };
    }
    
    if (!response.ok) {
      // Essayer de récupérer les détails de l'erreur depuis la réponse
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.json();
        if (errorData.error) {
          errorMessage = errorData.error;
          if (errorData.details) {
            errorMessage += ` - ${errorData.details}`;
          }
        }
      } catch {
      }
      throw new Error(errorMessage);
    }
    
    return response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
      throw new Error('Le serveur backend n\'est pas démarré. Veuillez lancer "python app.py" dans un terminal séparé.');
    }
    throw error;
  }
}

export function formatTime(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) {
    return '0:00';
  }
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
