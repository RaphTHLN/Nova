import { useEffect, useState, useRef } from 'react';

/**
 * @param callback Fonction appelée lorsque le code est détecté
 * @returns true si le code a été détecté
 */
export function useKonamiCode(callback?: () => void): boolean {
  const [isActivated, setIsActivated] = useState(false);
  const currentSequenceRef = useRef<string[]>([]);
  const isActivatedRef = useRef(false);

  useEffect(() => {
    const konamiCode = [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'KeyB',
      'KeyA'
    ];

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isActivatedRef.current) {
        return;
      }

      currentSequenceRef.current.push(event.code);

      if (currentSequenceRef.current.length > konamiCode.length) {
        currentSequenceRef.current = currentSequenceRef.current.slice(-konamiCode.length);
      }

      if (currentSequenceRef.current.length === konamiCode.length) {
        const matches = currentSequenceRef.current.every(
          (key, index) => key === konamiCode[index]
        );

        if (matches) {
          isActivatedRef.current = true;
          setIsActivated(true);
          if (callback) {
            callback();
          }
          currentSequenceRef.current = [];
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [callback]);

  return isActivated;
}

