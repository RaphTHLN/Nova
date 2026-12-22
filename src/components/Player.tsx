import { tv, type Track } from '../tv';
import '../styles/Player.css';

const formatTime = (ms = 0) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export const Player: React.FC<{ track: Track }> = ({ track }) => {
  if (!track.playing) return null;

  const progress = track.duration_ms ? Math.min(100, ((track.progress_ms ?? 0) / track.duration_ms) * 100) : 0;

  return (
    <article className="player glass" aria-label="Lecteur de musique">
      <div className="player__cover" style={{ backgroundImage: track.album_image && `url(${track.album_image})` }} />
      <div className="player__body">
        <h2 className="player__title">{track.title}</h2>
        <p className="player__artist">{track.artist}</p>
        <div className="player__controls">
          <button className="player__button" onClick={() => tv?.media('previous')} aria-label="Morceau précédent">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
          </button>
          <button className="player__button player__button--main" onClick={() => tv?.media('toggle')} aria-label={track.paused ? 'Lecture' : 'Pause'}>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d={track.paused ? 'M8 5v14l11-7z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'} />
            </svg>
          </button>
          <button className="player__button" onClick={() => tv?.media('next')} aria-label="Morceau suivant">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>
          </button>
        </div>
      </div>
      <div className="player__progress">
        <time>{formatTime(track.progress_ms)}</time>
        <div className="player__bar"><div style={{ width: `${progress}%` }} /></div>
        <time>{formatTime(track.duration_ms)}</time>
      </div>
    </article>
  );
};
