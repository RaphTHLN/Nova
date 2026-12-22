import { useEffect, useState } from 'react';
import { tv, getWatchNext, type Program } from '../tv';
import '../styles/WatchNext.css';

/** Rangée « Continuer à regarder », absente tant qu'aucune appli n'y met rien. */
export const WatchNext: React.FC = () => {
  const [programs, setPrograms] = useState<Program[]>(getWatchNext);

  // La liste change quand on revient d'une vidéo, ou de la demande d'autorisation.
  useEffect(() => {
    tv?.askWatchNext();
    const refresh = () => {
      if (!document.hidden) setPrograms(getWatchNext());
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  if (programs.length === 0) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const card = e.currentTarget;
    const tiles = document.querySelectorAll('.apps__tile');
    const targets: Record<string, Element | null | undefined> = {
      ArrowLeft: card.previousElementSibling,
      ArrowRight: card.nextElementSibling,
      ArrowUp: document.querySelector('.player__button--main'),
      ArrowDown: tiles[Math.min(index, 3, tiles.length - 1)],
    };
    if (!(e.key in targets)) return;
    e.preventDefault();
    (targets[e.key] as HTMLElement | null | undefined)?.focus();
  };

  return (
    <section className="watch-next" aria-label="Continuer à regarder">
      <h2 className="watch-next__heading">Continuer à regarder</h2>
      <div className="watch-next__row">
        {programs.map((program, index) => (
          <button
            key={program.id}
            className="watch-next__card"
            style={program.image ? { backgroundImage: `url(${JSON.stringify(program.image)})` } : undefined}
            onClick={() => tv?.openWatchNext(program.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            <span className="watch-next__text">
              <span>{program.title}</span>
              {program.episode && <small>{program.episode}</small>}
            </span>
            {program.progress > 0 && (
              <span className="watch-next__progress"><span style={{ width: `${program.progress * 100}%` }} /></span>
            )}
          </button>
        ))}
      </div>
    </section>
  );
};
