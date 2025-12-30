import { useEffect, useState } from 'react';
import { formatTime } from '../api';
import { TrackData } from '../types';
import { useOptionalDebug } from '../contexts/DebugContext';
import '../styles/Player.css';

interface PlayerProps {
  trackData: TrackData;
  onAlbumImageChange: (imageUrl: string) => void;
}

export const Player: React.FC<PlayerProps> = ({ trackData, onAlbumImageChange }) => {
  const [displayTime, setDisplayTime] = useState<number>(trackData.progress_ms || 0);
  const [isPlaying, setIsPlaying] = useState<boolean>(trackData.playing || false);
  const debug = useOptionalDebug();

  useEffect(() => {
    if (trackData.playing && trackData.artist_image) {
      onAlbumImageChange(trackData.artist_image);
    } else if (trackData.playing && trackData.album_image) {
      onAlbumImageChange(trackData.album_image);
    }
  }, [trackData.album_image, trackData.artist_image, trackData.playing, onAlbumImageChange]);

  useEffect(() => {
    if (trackData.error && debug?.debugMode && debug?.notificationsEnabled) {
      debug.showPopUp({
        type: 'error',
        title: 'Erreur Player',
        message: trackData.error,
        duration: 4000,
        sound: true,
      });
    }
  }, [trackData.error, debug]);

  useEffect(() => {
    if (trackData.playing) {
      setDisplayTime(trackData.progress_ms || 0);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [trackData.progress_ms, trackData.playing]);

  // Update progress bar in real-time between API calls
  useEffect(() => {
    if (!isPlaying || !trackData.duration_ms) {
      return;
    }

    const interval = setInterval(() => {
      setDisplayTime((prev) => {
        const nextTime = prev + 100; // Update every 100ms
        // Don't exceed duration
        if (nextTime >= trackData.duration_ms!) {
          return trackData.duration_ms!;
        }
        return nextTime;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isPlaying, trackData.duration_ms]);

  if (!trackData.playing) {
    return null;
  }

  const progressPercentage = trackData.duration_ms && displayTime
    ? (displayTime / trackData.duration_ms) * 100
    : 0;

  return (
    <article className="player">
      <div 
        className="player__image"
        style={{
          backgroundImage: `url(${trackData.album_image})`
        }}
        aria-label="Album cover"
      />
      <section className="player__content">
        <div className="player__info">
          <h2 className="player__title">{trackData.title || 'Loading...'}</h2>
          <p className="player__artist">{trackData.artist || 'Loading...'}</p>
        </div>
        <div className="player__controls">
          <div className="player__times">
            <time className="player__time-current">{formatTime(displayTime)}</time>
            <time className="player__time-end">{formatTime(trackData.duration_ms)}</time>
          </div>
          <div className="player__progress-container">
            <div 
              className="player__progress-track"
              style={{ width: `${progressPercentage}%` }}
            >
              <div className="player__progress-thumb" />
            </div>
          </div>
        </div>
      </section>
    </article>
  );
};
