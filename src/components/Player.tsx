import { tv, type Track } from '../tv';
import '../styles/Player.css';

export const Player: React.FC<{ track: Track }> = ({ track }) => {
  if (!track.playing) return null;

  return (
    <article className="player glass" aria-label="Lecteur de musique">
      <div className="player__cover" style={{ backgroundImage: track.album_image && `url(${track.album_image})` }} />
      <p className="player__track">
        <strong>{track.title}</strong>
        <span>{track.artist}</span>
      </p>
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
    </article>
  );
};
