import { useState, useEffect } from 'react';
import '../styles/Greeting.css';

interface GreetingProps {
  userName: string;
}

export const Greeting: React.FC<GreetingProps> = ({ userName }) => {
  const [greeting, setGreeting] = useState<string>('');

  useEffect(() => {
    const getGreeting = () => {
      const hour = new Date().getHours();
      if (hour >= 5 && hour < 12) {
        return 'Bonjour';
      } else if (hour >= 12 && hour < 18) {
        return 'Bon après-midi';
      } else if (hour >= 18 && hour < 22) {
        return 'Bonsoir';
      } else {
        return 'Bonne nuit';
      }
    };

    setGreeting(getGreeting());
    const interval = setInterval(() => setGreeting(getGreeting()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="greeting">
      <p className="greeting-text">
        {greeting} {userName} <span className="greeting-emoji">👋🏻</span>
      </p>
    </div>
  );
};

