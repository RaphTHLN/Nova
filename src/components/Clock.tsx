import { useEffect, useState } from 'react';
import '../styles/Clock.css';

const now = () => {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

export const Clock: React.FC = () => {
  const [time, setTime] = useState<string>(now);

  // Chaque seconde : reste à l'heure après une mise en veille.
  useEffect(() => {
    const interval = setInterval(() => setTime(now()), 1000);
    return () => clearInterval(interval);
  }, []);

  return <h1 className="clock">{time}</h1>;
};
