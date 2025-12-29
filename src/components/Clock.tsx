import { useState, useEffect } from 'react';
import '../styles/Clock.css';

export const Clock: React.FC = () => {
  const [time, setTime] = useState<string>('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      setTime(`${hours}:${minutes}`);
    };

    updateClock();
    
    const now = new Date();
    const delayToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    
    const timeout = setTimeout(() => {
      updateClock();
      const interval = setInterval(updateClock, 60000); // Update every minute
      return () => clearInterval(interval);
    }, delayToNextMinute);

    return () => clearTimeout(timeout);
  }, []);

  return <h1 className="clock">{time}</h1>;
};
