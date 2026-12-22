import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tv, getApps, type TvApp } from '../tv';
import { COLUMNS, moveApp, sortApps, type LauncherSettings } from '../utils/launcherSettings';
import '../styles/Apps.css';

interface AppsProps {
  launcher: LauncherSettings;
  onLauncherChange: (settings: LauncherSettings) => void;
  /** De combien l'écran doit monter pour montrer l'appli ciblée (0 : elle est dans le dock). */
  onScroll: (offset: number) => void;
  /** Bouton paramètres, au bout du dock. */
  children: React.ReactNode;
}

interface Menu {
  app: TvApp;
  style: React.CSSProperties;
}

const MENU_WIDTH = 260;
const MENU_HEIGHT = 220;

export const Apps: React.FC<AppsProps> = ({ launcher, onLauncherChange, onScroll, children }) => {
  const [apps, setApps] = useState<TvApp[]>(getApps);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const dock = useRef<HTMLDivElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);
  // Tuile sur laquelle OK a été enfoncé : relâcher OK ailleurs ne doit rien lancer.
  const pressedId = useRef<string | null>(null);

  const columns = COLUMNS[launcher.tileSize];
  const sortedApps = sortApps(apps, launcher.order);
  const visibleApps = sortedApps.filter(app => !launcher.hidden.includes(app.id));
  const activeId = menu?.app.id ?? movingId;

  const tileOf = (id?: string) => dock.current?.querySelector<HTMLElement>(`[data-app="${id}"]`);

  // Positions offset* : elles ignorent les transformations en cours, donc pas de saut pendant l'animation.
  const scrollToTile = (tile: HTMLElement) => {
    if (!dock.current) return;
    const dockTop = dock.current.offsetTop;
    const tileTop = tile.offsetTop + (tile.offsetParent as HTMLElement).offsetTop;
    const inDock = tileTop < dock.current.offsetHeight;
    const tileBottom = dockTop + tileTop + tile.offsetHeight;
    onScroll(inDock ? 0 : Math.max(dockTop - 24, tileBottom + 70 - window.innerHeight));
  };

  // Une appli a pu être installée ou supprimée pendant que Nova était caché.
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setApps(getApps());
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  useEffect(() => {
    if (menu) firstItem.current?.focus();
  }, [menu]);

  // Garde à l'écran l'appli qu'on déplace.
  useEffect(() => {
    const tile = movingId && tileOf(movingId);
    if (tile) scrollToTile(tile);
  }, [movingId, launcher.order]);

  const closeMenu = () => {
    if (menu) tileOf(menu.app.id)?.focus();
    setMenu(null);
  };

  // Retour ou Accueil ferme le menu ou pose l'appli déplacée, sinon remonte au dock.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'BrowserHome') return;
      if (activeId) {
        closeMenu();
        setMovingId(null);
      } else if (document.activeElement?.closest('.home')) {
        tileOf(visibleApps[0]?.id)?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  // Appui long sur OK, signalé par MainActivity.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'ContextMenu') return;
      const app = apps.find(({ id }) => id === pressedId.current);
      const tile = tileOf(app?.id);
      pressedId.current = null;
      if (!app || !tile) return;
      const { left, top, bottom, width } = tile.getBoundingClientRect();
      const centered = left + width / 2 - MENU_WIDTH / 2;
      setMenu({
        app,
        style: {
          width: MENU_WIDTH,
          left: Math.max(24, Math.min(centered, window.innerWidth - MENU_WIDTH - 24)),
          ...(top > MENU_HEIGHT ? { bottom: window.innerHeight - top + 14 } : { top: bottom + 14 }),
        },
      });
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [apps]);

  const startMoving = (app: TvApp) => {
    closeMenu();
    setMovingId(app.id);
  };

  const hide = (app: TvApp) => {
    const index = visibleApps.indexOf(app);
    const next = tileOf((visibleApps[index + 1] ?? visibleApps[index - 1])?.id)
      ?? document.querySelector<HTMLElement>('.settings-button');
    setMenu(null);
    onLauncherChange({ ...launcher, hidden: [...launcher.hidden, app.id] });
    next?.focus();
  };

  const move = (id: string, steps: number) => {
    let order = launcher.order;
    for (let i = 0; i < Math.abs(steps); i++) {
      order = moveApp(sortApps(apps, order), launcher.hidden, id, steps > 0 ? 1 : -1);
    }
    onLauncherChange({ ...launcher, order });
  };

  const handleTileKeyDown = (e: React.KeyboardEvent, app: TvApp, index: number) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const step = steps[e.key];
    if (!step && e.key !== 'Enter') return;
    e.preventDefault();

    if (movingId) {
      if (step) move(movingId, step);
      else setMovingId(null);
      return;
    }
    if (!step) {
      // Le lancement attend le relâchement, pour laisser le temps à un appui long.
      pressedId.current = app.id;
      return;
    }

    const last = visibleApps.length - 1;
    const row = (i: number) => Math.floor(i / columns);
    let target: HTMLElement | null | undefined;
    if (Math.abs(step) === 1) {
      const next = index + step;
      if (next >= 0 && next <= last && row(next) === row(index)) target = tileOf(visibleApps[next].id);
      else if (step === 1 && row(index) === 0) target = document.querySelector<HTMLElement>('.settings-button');
    } else if (index + step < 0) {
      const cards = document.querySelectorAll<HTMLElement>('.watch-next__card');
      target = cards[Math.min(index, cards.length - 1)] ?? document.querySelector<HTMLElement>('.player__button--main');
    } else if (row(index + step) <= row(last)) {
      target = tileOf(visibleApps[Math.min(index + step, last)].id);
    }
    target?.focus();
  };

  const handleTileKeyUp = (e: React.KeyboardEvent, app: TvApp) => {
    if (e.key !== 'Enter') return;
    if (pressedId.current === app.id) tv?.launch(app.id);
    pressedId.current = null;
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key.startsWith('Arrow')) e.preventDefault();
    const current = document.activeElement;
    const target = e.key === 'ArrowDown' ? current?.nextElementSibling : e.key === 'ArrowUp' ? current?.previousElementSibling : null;
    if (target instanceof HTMLButtonElement) target.focus();
  };

  return (
    <div className="dock glass" ref={dock} style={{ '--columns': columns } as React.CSSProperties}>
      <nav className={`apps ${activeId ? 'apps--editing' : ''}`} aria-label="Applications">
        {visibleApps.map((app, index) => (
          <button
            key={app.id}
            data-app={app.id}
            className={`apps__tile ${app.id === activeId ? 'apps__tile--active' : ''} ${app.id === movingId ? 'apps__tile--moving' : ''}`}
            aria-haspopup="menu"
            autoFocus={index === 0}
            onClick={() => tv?.launch(app.id)}
            onKeyDown={(e) => handleTileKeyDown(e, app, index)}
            onKeyUp={(e) => handleTileKeyUp(e, app)}
            onFocus={(e) => scrollToTile(e.currentTarget)}
          >
            <span className="apps__banner" style={{ backgroundImage: `url(/banner/${app.id})` }} />
            <span className="apps__name">{app.name}</span>
          </button>
        ))}
      </nav>
      {children}
      {/* Hors de l'écran qui glisse, sinon position: fixed serait décalé. */}
      {menu && createPortal(
        <div className="apps__menu glass--dark" role="menu" aria-label={menu.app.name} style={menu.style} onKeyDown={handleMenuKeyDown}>
          <p className="apps__menu-title">{menu.app.name}</p>
          <button ref={firstItem} className="tvs-item" role="menuitem" onClick={() => startMoving(menu.app)}>Déplacer</button>
          <button className="tvs-item" role="menuitem" onClick={() => hide(menu.app)}>Masquer</button>
          <button className="tvs-item" role="menuitem" onClick={() => { closeMenu(); tv?.appInfo(menu.app.id); }}>Infos et désinstallation</button>
        </div>,
        document.body,
      )}
    </div>
  );
};
