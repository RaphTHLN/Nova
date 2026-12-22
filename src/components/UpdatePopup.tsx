import { useEffect, useRef } from 'react';
import '../styles/UpdatePopup.css';

interface UpdatePopupProps {
  version: string;
  isUpdating: boolean;
  onInstall: () => void;
  onClose: () => void;
}

export const UpdatePopup: React.FC<UpdatePopupProps> = ({ version, isUpdating, onInstall, onClose }) => {
  const dialog = useRef<HTMLDialogElement>(null);

  // showModal bloque l'accueil derrière, et close rend le focus à l'appli où l'on était.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'BrowserHome') dialog.current?.close();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleArrows = (e: React.KeyboardEvent) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const current = document.activeElement;
    const target = e.key === 'ArrowRight' ? current?.nextElementSibling : e.key === 'ArrowLeft' ? current?.previousElementSibling : null;
    if (target instanceof HTMLButtonElement) target.focus();
  };

  return (
    <dialog ref={dialog} className="update-popup glass--dark" aria-labelledby="update-title" onClose={onClose} onKeyDown={handleArrows}>
      <h2 id="update-title">Nova {version} est disponible</h2>
      <p>Tes applis et tes réglages seront conservés.</p>
      <div className="update-popup__actions">
        <button onClick={onInstall}>{isUpdating ? 'Téléchargement…' : 'Installer'}</button>
        <button onClick={() => dialog.current?.close()}>Plus tard</button>
      </div>
    </dialog>
  );
};
