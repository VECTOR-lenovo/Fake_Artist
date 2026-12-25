import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Clock, Send, Siren, VenetianMask } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import { soundEngine } from '../../lib/sound';
import type { DrawingStroke, PlayerState, RoomState } from '../../types/game';
import { SharedCanvas } from '../canvas/SharedCanvas';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface FakeGuessScreenProps {
  room: RoomState;
  players: PlayerState[];
  strokes: DrawingStroke[];
  currentPlayerId: string;
  onSubmitGuess: (guess: string) => Promise<void>;
  onTimerExpire: () => void;
}

export function FakeGuessScreen({
  room,
  players,
  strokes,
  currentPlayerId,
  onSubmitGuess,
  onTimerExpire,
}: FakeGuessScreenProps) {
  const [guess, setGuess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fakePlayer = players.find((p) => p.id === room.revealedFakeArtistId);
  const isMeFake = room.revealedFakeArtistId === currentPlayerId;

  const secondsLeft = useCountdown({
    phaseEndsAt: room.phaseEndsAt,
    playAudioTicks: isMeFake,
    onExpire: onTimerExpire,
  });

  useEffect(() => {
    soundEngine.playCaughtAccusation();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!guess.trim() || !isMeFake || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitGuess(guess.trim());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-card overflow-hidden rounded-3xl border-rose-500/40 p-6 shadow-glow-rose sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
              <Siren className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-widest text-rose-400">
                Fake Artist Exposed!
              </span>
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                {fakePlayer?.nickname ?? 'The Fake Artist'} Was Caught!
              </h1>
            </div>
          </div>

          <span
            data-testid="fake-guess-timer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 font-mono text-base font-bold text-rose-200"
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{secondsLeft}s</span>
          </span>
        </div>

        <div className="mt-6 grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SharedCanvas strokes={strokes} canDraw={false} />
          </div>

          <div className="lg:col-span-6">
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-obsidian-950/80 p-6 text-center">
              {fakePlayer ? (
                <ArtistAvatarBadge
                  avatarId={fakePlayer.avatarId}
                  size="lg"
                  ringColor="#F43F5E"
                />
              ) : null}

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-300">
                <VenetianMask className="h-3.5 w-3.5" aria-hidden="true" />
                Category: {room.activeCategory}
              </span>

              {isMeFake ? (
                <form onSubmit={handleSubmit} className="mt-5 w-full space-y-4">
                  <h2 className="font-display text-xl font-bold text-white">
                    One Last Shot to Steal +3 Points!
                  </h2>
                  <p className="text-sm text-slate-300">
                    Study the completed drawing and guess the exact secret word before the timer
                    runs out.
                  </p>

                  <input
                    type="text"
                    data-testid="fake-guess-input"
                    required
                    autoFocus
                    maxLength={50}
                    value={guess}
                    onChange={(e) => setGuess(e.target.value)}
                    placeholder={`Enter ${room.activeCategory ?? 'secret'} word...`}
                    aria-label="Guess the secret word"
                    className="w-full rounded-2xl border border-rose-400/50 bg-obsidian-900 px-4 py-3.5 text-center text-lg font-bold text-white placeholder-slate-500 focus:border-rose-400"
                  />

                  <button
                    type="submit"
                    data-testid="submit-fake-guess-btn"
                    disabled={!guess.trim() || submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-violet-600 px-6 py-3.5 text-base font-bold text-white shadow-glow-rose hover:from-rose-500 hover:to-violet-500 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>{submitting ? 'Checking...' : 'Submit Final Guess'}</span>
                  </button>
                </form>
              ) : (
                <div className="mt-5 space-y-3">
                  <h2 className="font-display text-xl font-bold text-white">
                    Final Redemption Chance
                  </h2>
                  <p
                    data-testid="waiting-fake-guess-msg"
                    className="text-sm leading-relaxed text-slate-300"
                  >
                    Keep quiet! <strong className="text-rose-300">{fakePlayer?.nickname}</strong>{' '}
                    has one chance to guess the secret word for <strong>+3 points</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
