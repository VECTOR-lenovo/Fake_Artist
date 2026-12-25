import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Crown,
  Home,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  VenetianMask,
} from 'lucide-react';
import { soundEngine } from '../../lib/sound';
import type { PlayerState, RoomState } from '../../types/game';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface FinalScoreboardScreenProps {
  room: RoomState;
  players: PlayerState[];
  currentPlayerId: string;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
}

export function FinalScoreboardScreen({
  room,
  players,
  currentPlayerId,
  onPlayAgain,
  onReturnToLobby,
}: FinalScoreboardScreenProps) {
  const me = players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(me?.isHost);
  const connectedCount = players.filter((p) => p.isConnected).length;

  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.correctVotes - a.correctVotes;
  });

  const topScore = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === topScore);

  useEffect(() => {
    soundEngine.playWinnerFanfare();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Champion Spotlight */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="glass-card relative overflow-hidden rounded-3xl border-amber-400/40 p-7 text-center shadow-glow-lg sm:p-10"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-200">
          <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          Match Complete • {room.totalRounds} Rounds Played
        </span>

        <div className="mt-6 flex flex-wrap justify-center gap-5">
          {winners.map((w) => (
            <motion.div
              key={w.id}
              initial={{ y: 10 }}
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              className="flex flex-col items-center"
            >
              <div className="relative">
                <Crown
                  className="mx-auto -mb-2 h-8 w-8 text-amber-300 drop-shadow"
                  aria-hidden="true"
                />
                <ArtistAvatarBadge avatarId={w.avatarId} size="xl" ringColor="#FACC15" />
              </div>
              <span
                data-testid="final-winner-name"
                className="mt-3 font-display text-2xl font-bold text-white"
              >
                {w.nickname}
              </span>
            </motion.div>
          ))}
        </div>

        <h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">
          {winners.length > 1 ? 'Co-Champions of the Studio!' : 'Master of the Studio!'}
        </h1>
        <p className="mt-1 font-mono text-lg font-bold text-amber-300">
          {topScore} Total Points
        </p>
      </motion.div>

      {/* Full Rankings & Player Statistics */}
      <div className="glass-card mt-6 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2 border-b border-white/10 pb-4">
          <Sparkles className="h-5 w-5 text-violet-400" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-white">
            Final Rankings &amp; Match Statistics
          </h2>
        </div>

        <div className="mt-5 space-y-3">
          {sorted.map((p, idx) => {
            const isWinner = p.score === topScore;
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                data-testid={`final-rank-row-${p.nickname}`}
                className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  isWinner
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : 'border-slate-800 bg-obsidian-900/80'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl font-mono text-sm font-extrabold ${
                      idx === 0
                        ? 'bg-amber-400 text-slate-950'
                        : idx === 1
                          ? 'bg-slate-300 text-slate-950'
                          : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-obsidian-800 text-slate-400'
                    }`}
                  >
                    #{idx + 1}
                  </span>

                  <ArtistAvatarBadge avatarId={p.avatarId} size="md" ringColor={p.color} />

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-bold text-white">
                        {p.nickname}
                      </span>
                      {p.id === currentPlayerId ? (
                        <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
                          YOU
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        {p.correctVotes} Correct {p.correctVotes === 1 ? 'Vote' : 'Votes'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <VenetianMask className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                        Fake {p.roundsAsFake}x ({p.escapedCount} Escaped)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-baseline justify-end gap-1 border-t border-white/5 pt-2 sm:border-0 sm:pt-0">
                  <span
                    data-testid={`final-score-${p.nickname}`}
                    className="font-mono text-2xl font-extrabold text-white"
                  >
                    {p.score}
                  </span>
                  <span className="text-xs font-semibold uppercase text-slate-400">pts</span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Post-Game Actions */}
        <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:justify-end">
          {isHost ? (
            <>
              <button
                type="button"
                data-testid="return-to-lobby-btn"
                onClick={onReturnToLobby}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-obsidian-850 px-6 py-3.5 text-sm font-bold text-slate-200 hover:border-violet-400 hover:text-white"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Return to Lobby</span>
              </button>

              <button
                type="button"
                data-testid="play-again-btn"
                disabled={connectedCount < 3}
                onClick={onPlayAgain}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500 disabled:opacity-45"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Play Again</span>
              </button>
            </>
          ) : (
            <p className="w-full text-center text-sm font-medium text-slate-400">
              Waiting for the host to start a rematch or return everyone to the lobby...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
