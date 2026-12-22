import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { tv, getPhotos } from '../tv';
import { getThumbnailUrl, inRows } from '../utils/backgrounds';

interface PhotoUploadProps {
  onDelete: (id: string) => void;
  onDone: () => void;
}

const QUIET_ZONE = 4; // marge blanche exigée par la norme

const QrCode: React.FC<{ text: string }> = ({ text }) => {
  const { path, size } = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    const count = code.getModuleCount();
    let path = '';
    for (let row = 0; row < count; row++) {
      for (let column = 0; column < count; column++) {
        if (code.isDark(row, column)) path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
      }
    }
    return { path, size: count + 2 * QUIET_ZONE };
  }, [text]);

  return (
    <svg className="tvs-qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={`QR code vers ${text}`}>
      <rect width={size} height={size} fill="#FFF" />
      <path d={path} fill="#000" />
    </svg>
  );
};

/** Le serveur d'envoi de la télé n'est ouvert que tant que cette page est affichée. */
export const PhotoUpload: React.FC<PhotoUploadProps> = ({ onDelete, onDone }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>(getPhotos);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const done = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setUrl(tv?.startPhotoServer() ?? '');
    const interval = setInterval(() => {
      const next = getPhotos();
      setPhotos(current => (current.join() === next.join() ? current : next));
    }, 1000);
    return () => {
      clearInterval(interval);
      tv?.stopPhotoServer();
    };
  }, []);

  // Le bouton de la dernière photo disparaît avec elle : sans focus, la télécommande ne répondrait plus.
  useEffect(() => {
    if (document.activeElement === document.body) done.current?.focus();
  }, [photos]);

  const handlePhoto = (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setConfirmId(null);
    onDelete(id);
    setPhotos(getPhotos());
  };

  return (
    <>
      {url && (
        <div className="tvs-upload">
          <QrCode text={url} />
          <p>Scanne ce code avec ton téléphone, connecté au même réseau que la télé.<small>{url}</small></p>
        </div>
      )}
      {url === '' && <p className="tvs-note">Connecte la télé au Wi-Fi ou en Ethernet pour recevoir des photos.</p>}
      <div className="tvs-row">
        <button className="tvs-item" ref={done} onClick={onDone}>
          <span className="tvs-text">
            <span>Terminé</span>
            <small>{photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''}. OK sur une photo pour la supprimer` : 'Aucune photo pour le moment'}</small>
          </span>
        </button>
      </div>
      {/* Clés par position : après une suppression, le focus reste à la même place. */}
      {inRows(photos).map((ids, row) => (
        <div className="tvs-row tvs-wallpapers" key={row}>
          {ids.map((id, column) => (
            <button
              key={column}
              className="tvs-wallpaper"
              style={{ backgroundImage: `url(${getThumbnailUrl(id)})` }}
              aria-label={confirmId === id ? 'Confirmer la suppression' : 'Supprimer cette photo'}
              onClick={() => handlePhoto(id)}
              onBlur={() => setConfirmId(null)}
            >
              {confirmId === id && <span className="tvs-confirm">Supprimer ?</span>}
            </button>
          ))}
        </div>
      ))}
    </>
  );
};
