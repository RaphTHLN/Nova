import { useEffect, useState } from 'react';
import '../styles/PopUp.css';

export type PopUpType = 'success' | 'info' | 'warning' | 'error';

export interface PopUpProps {
  type: PopUpType;
  title: string;
  message?: string;
  duration?: number;
  onClose?: () => void;
  sound?: boolean;
}

export const PopUp: React.FC<PopUpProps> = ({
  type,
  title,
  message,
  duration = 3000,
  onClose,
  sound = true,
}) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (sound) {
      playNotificationSound();
    }
  }, [sound]);

  useEffect(() => {
    if (duration === 0 || !isVisible) return;

    const timer = setTimeout(() => {
      handleClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, isVisible]);

  const playNotificationSound = () => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    const soundConfig = {
      success: { frequency: 800, duration: 0.1 },
      info: { frequency: 600, duration: 0.15 },
      warning: { frequency: 400, duration: 0.2 },
      error: { frequency: 300, duration: 0.25 },
    };

    const config = soundConfig[type];
    oscillator.frequency.value = config.frequency;

    // adsr envelope
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + config.duration);

    oscillator.start(now);
    oscillator.stop(now + config.duration);
  };

  const handleClose = () => {
    setIsVisible(false);
    onClose?.();
  };

  if (!isVisible) return null;

  return (
    <div className={`popup popup-${type}`}>
      <div className="popup-content">
        <div className="popup-icon">
          {type === 'success' && '✓'}
          {type === 'info' && 'ℹ'}
          {type === 'warning' && '⚠'}
          {type === 'error' && '✕'}
        </div>
        <div className="popup-text">
          <div className="popup-title">{title}</div>
          {message && <div className="popup-message">{message}</div>}
        </div>
        <button className="popup-close" onClick={handleClose}>
          ×
        </button>
      </div>
    </div>
  );
};

export const usePopUp = () => {
  const [popups, setPopups] = useState<(PopUpProps & { id: string })[]>([]);

  const showPopUp = (props: PopUpProps) => {
    const id = Date.now().toString();
    const popupWithId = { ...props, id };
    setPopups(prev => [...prev, popupWithId]);

    if ((props.duration || 3000) > 0) {
      setTimeout(() => {
        removePopUp(id);
      }, props.duration || 3000);
    }

    return id;
  };

  const removePopUp = (id: string) => {
    setPopups(prev => prev.filter(p => p.id !== id));
  };

  return { popups, showPopUp, removePopUp };
};
