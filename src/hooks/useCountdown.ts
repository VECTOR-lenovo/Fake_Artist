import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/sound';
import { multiplayerService } from '../services/multiplayerClient';

interface UseCountdownOptions {
  phaseEndsAt: string | null;
  playAudioTicks?: boolean;
  onExpire?: () => void;
}

export function useCountdown({
  phaseEndsAt,
  playAudioTicks = false,
  onExpire,
}: UseCountdownOptions): number {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!phaseEndsAt) return 0;
    const diff = new Date(phaseEndsAt).getTime() - multiplayerService.getSyncedNowMs();
    return Math.max(0, Math.ceil(diff / 1000));
  });

  const lastTickedSecondRef = useRef<number | null>(null);
  const expiredFiredRef = useRef<string | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    lastTickedSecondRef.current = null;
    if (!phaseEndsAt) {
      setSecondsLeft(0);
      return;
    }

    const update = () => {
      const endsMs = new Date(phaseEndsAt).getTime();
      const remainingMs = endsMs - multiplayerService.getSyncedNowMs();
      const sec = Math.max(0, Math.ceil(remainingMs / 1000));
      setSecondsLeft(sec);

      if (
        playAudioTicks &&
        sec > 0 &&
        sec <= 5 &&
        lastTickedSecondRef.current !== sec
      ) {
        lastTickedSecondRef.current = sec;
        soundEngine.playCountdownTick(sec <= 2);
      }

      if (remainingMs <= 0 && expiredFiredRef.current !== phaseEndsAt) {
        expiredFiredRef.current = phaseEndsAt;
        onExpireRef.current?.();
      }
    };

    update();
    const interval = setInterval(update, 200);
    return () => clearInterval(interval);
  }, [phaseEndsAt, playAudioTicks]);

  return secondsLeft;
}
