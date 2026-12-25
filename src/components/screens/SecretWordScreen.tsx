import { motion } from 'framer-motion';
import { CheckCircle2, Eye, EyeOff, Palette, VenetianMask } from 'lucide-react';
import { useState } from 'react';
import { useCountdown } from '../../hooks/useCountdown';
import type { PlayerSecretRole, PlayerState, RoomState } from '../../types/game';

interface SecretWordScreenProps {
  room: RoomState;
  players: PlayerState[];
  currentPlayerId: string;
  secretRole: PlayerSecretRole | null;
  onAckReady: () => void;
  onTimerExpire: () => void;
}

export function SecretWordScreen({
  room,
  players,
  currentPlayerId,
  secretRole,
  onAckReady,
  onTimerExpire,
}: SecretWordScreenProps) {
  const [wordHidden, setWordHidden] = useState(false);
  const secondsLeft = useCountdown({
    phaseEndsAt: room.phaseEndsAt,
    playAudioTicks: false,
    onExpire: onTimerExpire,
  });

  const hasAcked = room.readyForDrawIds.includes(currentPlayerId);
  const connectedCount = players.filter((p) => p.isConnected).length;
  const isFake = Boolean(secretRole?.isFakeArtist);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-2xl flex-col items-center justify-center px-4 py-8 sm:px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        data-testid="secret-role-card"
        data-is-fake={isFake ? 'true' : 'false'}
        className={`glass-card relative w-full overflow-hidden rounded-3xl p-7 text-center sm:p-10 ${
          isFake
            ? 'border-rose-500/45 shadow-glow-rose'
            : 'border-violet-400/45 shadow-glow'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-slate-400">
          <span>
            Round {room.currentRound} of {room.totalRounds}
          </span>
          <span className="rounded-full border border-white/10 bg-obsidian-900/80 px-3 py-1 font-mono text-slate-200">
            Starts in {secondsLeft}s
          </span>
        </div>

        {!secretRole ? (
          <div className="py-14">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
            <p className="mt-4 text-sm font-medium text-slate-300">
              Decrypting your secret assignment...
            </p>
          </div>
        ) : isFake ? (
          <div className="mt-6">
            <motion.div
              initial={{ rotate: -10, scale: 0.85 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-rose-400/40 bg-rose-500/20 text-rose-300 shadow-glow-rose"
            >
              <VenetianMask className="h-10 w-10" aria-hidden="true" />
            </motion.div>

            <span className="mt-5 inline-block rounded-full bg-rose-500/20 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-rose-300">
              Secret Role Assigned
            </span>

            <h1
              data-testid="role-heading"
              className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl"
            >
              You Are the <span className="text-rose-400">FAKE ARTIST</span>
            </h1>

            <div className="mx-auto mt-5 max-w-md rounded-2xl border border-rose-500/25 bg-obsidian-950/80 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Round Category Hint
              </p>
              <p
                data-testid="role-category"
                className="mt-1 font-display text-2xl font-bold text-violet-300"
              >
                {secretRole.category ?? room.activeCategory ?? 'Mystery'}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                You do <strong className="text-rose-300">not</strong> have the secret word. Study
                everyone else&apos;s strokes carefully, add plausible lines to blend in, and figure
                out what they are drawing!
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-6">
            <motion.div
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-glow-emerald"
            >
              <Palette className="h-10 w-10" aria-hidden="true" />
            </motion.div>

            <span className="mt-5 inline-block rounded-full bg-emerald-500/15 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-emerald-300">
              Real Artist • Category: {secretRole.category ?? room.activeCategory}
            </span>

            <h1
              data-testid="role-heading"
              className="mt-3 font-display text-2xl font-bold text-slate-200 sm:text-3xl"
            >
              Your Secret Drawing Word
            </h1>

            <div className="mx-auto mt-5 max-w-md rounded-2xl border border-violet-400/35 bg-obsidian-950/90 p-6">
              <p
                data-testid="secret-word-display"
                className={`font-display text-3xl font-extrabold tracking-wide text-white transition sm:text-4xl ${
                  wordHidden ? 'select-none blur-md' : ''
                }`}
              >
                {secretRole.secretWord}
              </p>

              <button
                type="button"
                onClick={() => setWordHidden((v) => !v)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-obsidian-850 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                {wordHidden ? (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Show Word</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide From Nearby Eyes</span>
                  </>
                )}
              </button>
            </div>

            <p className="mx-auto mt-4 max-w-md text-sm text-slate-300">
              Draw subtle details so fellow Real Artists recognize you, without making the word too
              obvious for the Fake Artist!
            </p>
          </div>
        )}

        <div className="mt-8 flex flex-col items-center gap-3 border-t border-white/10 pt-6">
          <button
            type="button"
            data-testid="ack-role-btn"
            disabled={hasAcked}
            onClick={onAckReady}
            className={`inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-bold transition ${
              hasAcked
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-glow hover:from-violet-500 hover:to-indigo-500'
            }`}
          >
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>
              {hasAcked
                ? `Waiting for others (${room.readyForDrawIds.length}/${connectedCount})`
                : 'Got It — Ready to Draw!'}
            </span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
