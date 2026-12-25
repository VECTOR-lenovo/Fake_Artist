import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Trophy,
  VenetianMask,
  XCircle,
} from 'lucide-react';
import { soundEngine } from '../../lib/sound';
import type { DrawingStroke, PlayerState, RoomState } from '../../types/game';
import { SharedCanvas } from '../canvas/SharedCanvas';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface RoundResultsScreenProps {
  room: RoomState;
  players: PlayerState[];
  strokes: DrawingStroke[];
  currentPlayerId: string;
  onNextRound: () => void;
}

export function RoundResultsScreen({
  room,
  players,
  strokes,
  currentPlayerId,
  onNextRound,
}: RoundResultsScreenProps) {
  const me = players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(me?.isHost);
  const fakePlayer = players.find((p) => p.id === room.revealedFakeArtistId);
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  const isFinalRound = room.currentRound >= room.totalRounds;

  const realArtistsWon =
    Boolean(room.caughtFakeArtist) && !room.fakeArtistGuessedCorrectly;

  useEffect(() => {
    if (realArtistsWon) {
      soundEngine.playCaughtAccusation();
    } else {
      soundEngine.playFakeArtistWin();
    }
  }, [realArtistsWon]);

  let headline = 'The Fake Artist Escaped!';
  let subline = `${fakePlayer?.nickname ?? 'The Fake Artist'} blended right in and fooled the room.`;
  if (room.caughtFakeArtist && room.fakeArtistGuessedCorrectly) {
    headline = 'Caught—But Guessed the Secret Word!';
    subline = `${fakePlayer?.nickname ?? 'The Fake Artist'} deduced "${room.revealedWord}" to steal +3 points!`;
  } else if (room.caughtFakeArtist && !room.fakeArtistGuessedCorrectly) {
    headline = 'Real Artists Win the Round!';
    subline = `${fakePlayer?.nickname ?? 'The Fake Artist'} was exposed and missed the final word guess.`;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      {/* Outcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className={`glass-card rounded-3xl p-6 sm:p-8 ${
          realArtistsWon
            ? 'border-emerald-500/40 shadow-glow-emerald'
            : 'border-rose-500/40 shadow-glow-rose'
        }`}
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              Round {room.currentRound} of {room.totalRounds} Complete
            </span>
            <h1
              data-testid="results-headline"
              className="mt-2.5 font-display text-2xl font-bold text-white sm:text-4xl"
            >
              {headline}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 sm:text-base">{subline}</p>
          </div>

          {/* Revealed Word & Fake Artist Card */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-obsidian-950/85 p-4">
            <div className="pr-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Secret Word ({room.activeCategory})
              </span>
              <span
                data-testid="revealed-secret-word"
                className="font-display text-2xl font-extrabold text-emerald-300"
              >
                {room.revealedWord}
              </span>
              {room.caughtFakeArtist ? (
                <div className="mt-1 flex items-center gap-1 text-xs">
                  {room.fakeArtistGuessedCorrectly ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  )}
                  <span className="text-slate-300">
                    Guess:{' '}
                    <strong className="text-white">
                      {room.fakeArtistGuess || '(Time Expired)'}
                    </strong>
                  </span>
                </div>
              ) : null}
            </div>

            {fakePlayer ? (
              <div className="flex items-center gap-3 border-l border-white/10 pl-4">
                <ArtistAvatarBadge
                  avatarId={fakePlayer.avatarId}
                  size="md"
                  ringColor="#F43F5E"
                />
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-rose-400">
                    <VenetianMask className="h-3.5 w-3.5" aria-hidden="true" />
                    Fake Artist
                  </span>
                  <p
                    data-testid="revealed-fake-artist"
                    className="font-display text-lg font-bold text-white"
                  >
                    {fakePlayer.nickname}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </motion.div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Completed Artwork & Voting Breakdown */}
        <div className="space-y-6 lg:col-span-6">
          <div className="glass-card rounded-3xl p-4">
            <h2 className="mb-2.5 px-1 font-display text-sm font-bold uppercase tracking-wider text-slate-300">
              Round Masterpiece
            </h2>
            <SharedCanvas strokes={strokes} canDraw={false} />
          </div>

          <div className="glass-card rounded-3xl p-5">
            <h2 className="font-display text-base font-bold text-white">
              Voting Breakdown
            </h2>
            <div className="mt-3 space-y-2">
              {(room.roundVotesReveal ?? []).length === 0 ? (
                <p className="text-sm text-slate-400">No votes were cast this round.</p>
              ) : (
                (room.roundVotesReveal ?? []).map((v) => {
                  const voter = players.find((p) => p.id === v.voterId);
                  const accused = players.find((p) => p.id === v.accusedId);
                  const correct = v.accusedId === room.revealedFakeArtistId;
                  return (
                    <div
                      key={`${v.voterId}-${v.accusedId}`}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-900/75 px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">
                          {voter?.nickname ?? 'Artist'}
                        </span>
                        <span className="text-slate-400">voted for</span>
                        <span
                          className={`font-bold ${
                            correct ? 'text-rose-300' : 'text-slate-200'
                          }`}
                        >
                          {accused?.nickname ?? 'Unknown'}
                        </span>
                      </div>
                      {correct ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          +2 pts
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Missed</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Updated Scoreboard */}
        <div className="glass-card flex flex-col justify-between rounded-3xl p-6 lg:col-span-6">
          <div>
            <div className="flex items-center gap-2 border-b border-white/10 pb-4">
              <Award className="h-5 w-5 text-violet-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-white">
                Standings After Round {room.currentRound}
              </h2>
            </div>

            <div className="mt-4 space-y-3">
              {sortedPlayers.map((p, idx) => {
                const delta = room.roundScoreDeltas?.[p.id];
                const isFake = p.id === room.revealedFakeArtistId;
                return (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    data-testid={`scoreboard-row-${p.nickname}`}
                    className={`flex items-center gap-3.5 rounded-2xl border p-3.5 ${
                      idx === 0
                        ? 'border-violet-400/50 bg-violet-500/10'
                        : 'border-slate-800 bg-obsidian-900/75'
                    }`}
                  >
                    <span className="w-6 text-center font-mono text-sm font-bold text-slate-400">
                      #{idx + 1}
                    </span>

                    <ArtistAvatarBadge
                      avatarId={p.avatarId}
                      size="sm"
                      ringColor={isFake ? '#F43F5E' : p.color}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold text-white">{p.nickname}</span>
                        {isFake ? (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                            Fake
                          </span>
                        ) : null}
                      </div>
                      {delta ? (
                        <p className="text-xs text-slate-400">{delta.reason}</p>
                      ) : (
                        <p className="text-xs text-slate-500">+0 this round</p>
                      )}
                    </div>

                    <div className="text-right">
                      {delta && delta.points > 0 ? (
                        <span className="mr-2 inline-block rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                          +{delta.points}
                        </span>
                      ) : null}
                      <span
                        data-testid={`player-score-${p.nickname}`}
                        className="font-mono text-lg font-extrabold text-white"
                      >
                        {p.score}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">pts</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-5">
            {isHost ? (
              <button
                type="button"
                data-testid="next-round-btn"
                onClick={onNextRound}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-4 text-base font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500"
              >
                {isFinalRound ? (
                  <>
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                    <span>View Final Scoreboard</span>
                  </>
                ) : (
                  <>
                    <span>Start Round {room.currentRound + 1}</span>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </>
                )}
              </button>
            ) : (
              <p className="text-center text-sm font-medium text-slate-400">
                Waiting for host to {isFinalRound ? 'open final standings' : 'start next round'}...
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
