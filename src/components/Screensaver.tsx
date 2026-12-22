import { useEffect, useState } from 'react';
import { getTrack, type Track } from '../tv';
import { getBackgrounds, getSavedBackground } from '../utils/backgrounds';
import { Clock } from './Clock';
import { Weather } from './Weather';
import '../styles/index.css';
import '../styles/Screensaver.css';

const SLIDE_DURATION = 45_000;

/** Page affichée par NovaDream, l'écran de veille. */
export const Screensaver: React.FC = () => {
  const [backgrounds] = useState(getBackgrounds);
  const [slide, setSlide] = useState<number>(() => backgrounds.findIndex(option => option.id === getSavedBackground()));
  const [track, setTrack] = useState<Track>(getTrack);

  useEffect(() => {
    const slides = setInterval(() => setSlide(current => current + 1), SLIDE_DURATION);
    const music = setInterval(() => setTrack(getTrack()), 2000);
    return () => {
      clearInterval(slides);
      clearInterval(music);
    };
  }, []);

  return (
    // Le texte change de côté à chaque fond, pour ne pas marquer l'écran.
    <main className={`screensaver ${slide % 2 ? 'screensaver--reverse' : ''}`}>
      {/* Le fond précédent reste dessous le temps du fondu ; les autres ne sont pas chargés, pour la mémoire. */}
      {[slide - 1, slide].map(index => (
        <div
          key={index}
          className="screensaver__slide"
          style={{ backgroundImage: `url(${backgrounds[(index + backgrounds.length) % backgrounds.length].url})` }}
        />
      ))}
      <div className="screensaver__time">
        <Clock />
        <Weather settingsOpen={false} />
      </div>
      {track.playing && !track.paused && (
        <div className="screensaver__track">
          {track.album_image && <img src={track.album_image} alt="" />}
          <div>
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </div>
        </div>
      )}
    </main>
  );
};
