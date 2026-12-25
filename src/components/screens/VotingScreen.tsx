import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Send,
  ShieldQuestion,
  Vote,
} from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import { soundEngine } from '../../lib/sound';
import type {
  ChatMessage,
  DrawingStroke,
  PlayerState,
  RoomState,
} from '../../types/game';
import { SharedCanvas } from '../canvas/SharedCanvas';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface VotingScreenProps {
  room: RoomState;
  players: PlayerState[];
  strokes: DrawingStroke[];
  messages: ChatMessage[];
  currentPlayerId: string;
  onCastVote: (accusedId: string) => Promise<void>;
  onSendChat: (text: string) => Promise<void>;
  onTimerExpire: () => void;
}

export function VotingScreen({
  room,
  players,
  strokes,
  messages,
  currentPlayerId,
  onCastVote,
  onSendChat,
  onTimerExpire,
}: VotingScreenProps) {
  const [selectedSuspectId, setSelectedSuspectId] = useState<string | null>(null);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const secondsLeft = useCountdown({
    phaseEndsAt: room.phaseEndsAt,
    playAudioTicks: true,
    onExpire: onTimerExpire,
  });

  const hasVoted = room.votedPlayerIds.includes(currentPlayerId);
  const connectedPlayers = players.filter((p) => p.isConnected);
  const roundMessages = messages.filter((m) => m.roundNumber === room.currentRound);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [roundMessages.length]);

  const handleConfirmVote = async () => {
    if (!selectedSuspectId || hasVoted || submittingVote) return;
    if (selectedSuspectId === currentPlayerId) return;

    setSubmittingVote(true);
    try {
      await onCastVote(selectedSuspectId);
      soundEngine.playVoteLock();
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    setChatText('');
    await onSendChat(trimmed);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">
      {/* Header Banner */}
      <div className="glass-card mb-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300">
            <ShieldQuestion className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
              Round {room.currentRound} • Discussion &amp; Secret Vote
            </span>
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
              Who Is the Fake Artist?
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            data-testid="vote-progress-pill"
            className="rounded-xl border border-slate-700 bg-obsidian-900 px-3.5 py-2 text-xs font-bold text-slate-200"
          >
            {room.votedPlayerIds.length} / {connectedPlayers.length} Votes Locked
          </span>

          <span
            data-testid="voting-timer"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-mono text-sm font-bold ${
              secondsLeft <= 5
                ? 'animate-pulse border-rose-500/60 bg-rose-500/20 text-rose-200'
                : 'border-violet-500/35 bg-violet-500/15 text-white'
            }`}
          >
            <Clock className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <span>{secondsLeft}s</span>
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Completed Canvas + Live Discussion Chat */}
        <div className="space-y-5 lg:col-span-6">
          <div className="glass-card rounded-3xl p-3.5 sm:p-4">
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Completed Canvas • {room.activeCategory}
              </span>
              <span className="text-xs text-slate-400">{strokes.length} strokes</span>
            </div>
            <SharedCanvas strokes={strokes} canDraw={false} />
          </div>

          {/* Live Discussion Box */}
          <div className="glass-card flex flex-col rounded-3xl p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <MessageSquare className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-white">
                Live Discussion
              </h2>
            </div>

            <div
              data-testid="discussion-messages"
              className="mt-3 max-h-44 min-h-[7rem] flex-1 space-y-2 overflow-y-auto pr-1 text-sm"
            >
              {roundMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Question suspicious lines or defend your artwork here!
                </p>
              ) : (
                roundMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-white/5 bg-obsidian-900/75 px-3 py-2"
                  >
                    <span className="font-bold text-violet-300">{msg.nickname}: </span>
                    <span className="text-slate-200">{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleChatSubmit} className="mt-3 flex gap-2">
              <input
                type="text"
                data-testid="discussion-chat-input"
                maxLength={160}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Share your suspicion..."
                aria-label="Discussion message"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-obsidian-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-400"
              />
              <button
                type="submit"
                data-testid="discussion-chat-send"
                aria-label="Send message"
                className="inline-flex items-center justify-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-500"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        {/* Right: Suspect Voting Cards */}
        <div className="glass-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-6">
          <div>
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Cast Your Secret Vote
                </h2>
                <p className="text-xs text-slate-400">
                  Votes stay hidden until everyone locks in or time runs out.
                </p>
              </div>
              {hasVoted ? (
                <span
                  data-testid="vote-locked-badge"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Vote Locked
                </span>
              ) : null}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {players.map((p) => {
                const isMe = p.id === currentPlayerId;
                const isSelected = selectedSuspectId === p.id;
                const playerHasVoted = room.votedPlayerIds.includes(p.id);

                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    whileHover={!isMe && !hasVoted ? { y: -2 } : undefined}
                    data-testid={`vote-card-${p.nickname}`}
                    disabled={isMe || hasVoted}
                    onClick={() => {
                      if (!isMe && !hasVoted) {
                        setSelectedSuspectId(p.id);
                      }
                    }}
                    aria-pressed={isSelected}
                    className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition ${
                      isMe
                        ? 'cursor-not-allowed border-slate-800/70 bg-obsidian-950/50 opacity-60'
                        : isSelected
                          ? 'border-rose-400 bg-rose-500/15 shadow-glow-rose'
                          : hasVoted
                            ? 'cursor-default border-slate-800 bg-obsidian-900/60 opacity-80'
                            : 'border-slate-800 bg-obsidian-900/80 hover:border-violet-400/60'
                    }`}
                  >
                    <ArtistAvatarBadge
                      avatarId={p.avatarId}
                      size="md"
                      ringColor={p.color}
                      isOnline={p.isConnected}
                      showStatusDot
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-white">{p.nickname}</span>
                        {isMe ? (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            YOU
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 text-xs">
                        {playerHasVoted ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Voted
                          </span>
                        ) : (
                          <span className="text-slate-400">Thinking...</span>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-5">
            {hasVoted ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-sm font-semibold text-emerald-200">
                Your vote is sealed! Waiting for remaining artists to finish voting...
              </div>
            ) : (
              <button
                type="button"
                data-testid="confirm-vote-btn"
                disabled={!selectedSuspectId || submittingVote}
                onClick={handleConfirmVote}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-rose-600 to-violet-600 px-6 py-4 text-base font-bold text-white shadow-glow-rose hover:from-rose-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Vote className="h-5 w-5" aria-hidden="true" />
                <span>
                  {selectedSuspectId
                    ? `Accuse ${
                        players.find((p) => p.id === selectedSuspectId)?.nickname ?? 'Suspect'
                      } (Lock Vote)`
                    : 'Select a Suspect Above'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
