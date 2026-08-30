import { useState, useEffect, useRef } from 'react';
import '../styles/Clock.css';
import { getUserSettings, type AlarmSound } from '../utils/userSettings';

const formatHourMinute = (value: number) => String(value).padStart(2, '0');

const playAlarmTone = (sound: AlarmSound) => {
  const AudioCtor = window.AudioContext || (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtor) {
    return;
  }

  const audioContext = new AudioCtor();
  const sequence = sound === 'gentle'
    ? [392, 523.25, 392]
    : sound === 'sharp'
      ? [880, 660, 880, 660]
      : [659.25, 783.99, 659.25];

  sequence.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = sound === 'sharp' ? 'square' : 'sine';
    oscillator.frequency.value = frequency;

    const delay = index * 0.42;
    gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime + delay);
    gainNode.gain.exponentialRampToValueAtTime(0.12, audioContext.currentTime + delay + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + delay + 0.45);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.start(audioContext.currentTime + delay);
    oscillator.stop(audioContext.currentTime + delay + 0.5);
  });

  void audioContext.resume();
};

export const Clock: React.FC = () => {
  const [time, setTime] = useState<string>('');
  const [alarmText, setAlarmText] = useState<string>('Réveil désactivé');
  const [alarmSchedule, setAlarmSchedule] = useState<string>('07:00');
  const lastTriggeredRef = useRef<string>('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = formatHourMinute(now.getHours());
      const minutes = formatHourMinute(now.getMinutes());
      setTime(`${hours}:${minutes}`);
    };

    updateClock();

    const now = new Date();
    const delayToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();

    const timeout = setTimeout(() => {
      updateClock();
      const interval = setInterval(updateClock, 60000);
      return () => clearInterval(interval);
    }, delayToNextMinute);

    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const updateAlarmStatus = () => {
      const settings = getUserSettings().alarm;
      const alarmTime = `${formatHourMinute(settings.hour)}:${formatHourMinute(settings.minute)}`;
      setAlarmSchedule(alarmTime);

      if (!settings.enabled) {
        setAlarmText('Réveil désactivé');
        return;
      }

      const now = new Date();
      const target = new Date(now);
      target.setHours(settings.hour, settings.minute, 0, 0);

      if (target.getTime() <= now.getTime()) {
        target.setDate(target.getDate() + 1);
      }

      const remainingMs = target.getTime() - now.getTime();
      const totalMinutes = Math.max(0, Math.ceil(remainingMs / 60000));
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;

      const triggerKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${settings.hour}-${settings.minute}`;

      if (now.getHours() === settings.hour && now.getMinutes() === settings.minute) {
        if (lastTriggeredRef.current !== triggerKey) {
          lastTriggeredRef.current = triggerKey;
          playAlarmTone(settings.sound);
          setAlarmText('Réveil en cours !');
        }
        return;
      }

      if (hours > 0) {
        setAlarmText(`Réveil dans ${hours}h ${String(minutes).padStart(2, '0')}`);
      } else {
        setAlarmText(`Réveil dans ${minutes} min`);
      }
    };

    updateAlarmStatus();
    const interval = setInterval(updateAlarmStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <h1 className="clock">{time}</h1>
      <div className="alarm-status" aria-live="polite">
        <div className="alarm-status-header">
          <svg viewBox="0 0 24 24" className="alarm-status-icon" aria-hidden="true">
            <circle cx="12" cy="13" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 2v2M12 24v-2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            <path d="M12 8v5l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span>Réveil</span>
        </div>
        <div className="alarm-status-time">{alarmText}</div>
        <div className="alarm-status-schedule">{alarmSchedule}</div>
      </div>
    </>
  );
};
