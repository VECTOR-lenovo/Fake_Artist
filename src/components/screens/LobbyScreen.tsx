import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Settings,
  UserMinus,
  Users,
} from 'lucide-react';
import { WORD_CATEGORIES } from '../../data/words';
import type { PlayerState, RoomSettings, RoomState, WordCategory } from '../../types/game';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface LobbyScreenProps {
  room: RoomState;
  players: PlayerState[];
  currentPlayerId: string;
  onUpdateSettings: (settings: RoomSettings) => void;
  onToggleReady: () => void;
  onKickPlayer: (targetId: string) => void;
  onLeaveRoom: () => void;
  onStartGame: () => void;
  onNotify: (message: string, type?: 'info' | 'success' | 'error') => void;
}

export function LobbyScreen({
  room,
  players,
  currentPlayerId,
  onUpdateSettings,
  onToggleReady,
  onKickPlayer,
  onLeaveRoom,
  onStartGame,
  onNotify,
}: LobbyScreenProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [kickCandidate, setKickCandidate] = useState<PlayerState | null>(null);

  const me = players.find((p) => p.id === currentPlayerId);
  const isHost = Boolean(me?.isHost);
  const connectedPlayers = players.filter((p) => p.isConnected);
  const canStart = isHost && connectedPlayers.length >= 3;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      onNotify(`Room code ${room.code} copied!`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify(`Room code: ${room.code}`, 'info');
    }
  };

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      onNotify('Invitation link copied to clipboard!', 'success');
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      onNotify(url, 'info');
    }
  };

  const emitSettingPatch = (patch: Partial<RoomSettings>) => {
    onUpdateSettings({
      maxPlayers: patch.maxPlayers ?? room.maxPlayers,
      turnDurationSec: patch.turnDurationSec ?? room.turnDurationSec,
      votingDurationSec: patch.votingDurationSec ?? room.votingDurationSec,
      totalRounds: patch.totalRounds ?? room.totalRounds,
      category: patch.category ?? room.category,
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Top Invite Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-3xl p-6 sm:p-7"
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
              Private Studio Lobby
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <span
                data-testid="lobby-room-code"
                className="font-mono text-3xl font-bold tracking-[0.22em] text-white sm:text-4xl"
              >
                {room.code}
              </span>
              <span
                data-testid="lobby-player-count"
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-200"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {players.length} / {room.maxPlayers} Artists
                </span>
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-300">
              Share this code or invite link with friends on any device. Minimum 3 players required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="copy-room-code-btn"
              onClick={handleCopyCode}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-obsidian-850 px-4 py-3 text-sm font-semibold text-slate-100 hover:border-violet-400 hover:bg-obsidian-800 sm:flex-none"
            >
              {copiedCode ? (
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-violet-400" aria-hidden="true" />
              )}
              <span>{copiedCode ? 'Copied Code' : 'Copy Code'}</span>
            </button>

            <button
              type="button"
              data-testid="copy-invite-link-btn"
              onClick={handleCopyInviteLink}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-600/20 border border-violet-400/40 px-4 py-3 text-sm font-semibold text-violet-100 hover:bg-violet-600/30 sm:flex-none"
            >
              {copiedInvite ? (
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Link2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
              )}
              <span>{copiedInvite ? 'Link Copied!' : 'Copy Invite Link'}</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Main Lobby Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Players Roster */}
        <div className="glass-card flex flex-col justify-between rounded-3xl p-6 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="font-display text-lg font-bold text-white">
                Connected Artists
              </h2>
              <span className="text-xs font-medium text-slate-400">
                {connectedPlayers.length < 3
                  ? `Waiting for ${3 - connectedPlayers.length} more player${
                      3 - connectedPlayers.length === 1 ? '' : 's'
                    }...`
                  : 'Ready to launch!'}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <AnimatePresence initial={false}>
                {players.map((p) => {
                  const isMe = p.id === currentPlayerId;
                  return (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                      data-testid={`lobby-player-card-${p.nickname}`}
                      className={`relative flex items-center gap-3.5 rounded-2xl border p-3.5 ${
                        isMe
                          ? 'border-violet-400/50 bg-violet-500/10'
                          : 'border-slate-800 bg-obsidian-900/75'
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
                          <span className="truncate font-semibold text-white">
                            {p.nickname}
                          </span>
                          {isMe ? (
                            <span className="rounded-md bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-200">
                              You
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {p.isHost ? (
                            <span
                              data-testid={`host-badge-${p.nickname}`}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300"
                            >
                              <Crown className="h-3 w-3" aria-hidden="true" />
                              Host
                            </span>
                          ) : p.isReady ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-700/60 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              Not Ready
                            </span>
                          )}

                          {!p.isConnected ? (
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              Offline
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {isHost && !isMe ? (
                        <button
                          type="button"
                          onClick={() => setKickCandidate(p)}
                          aria-label={`Remove ${p.nickname} from room`}
                          title={`Remove ${p.nickname}`}
                          className="rounded-xl p-2 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <UserMinus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {/* Empty Slot Placeholders */}
              {Array.from({ length: Math.max(0, Math.min(3, room.maxPlayers) - players.length) }).map(
                (_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    className="flex items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-obsidian-950/40 p-5 text-xs font-medium text-slate-500"
                  >
                    Waiting for artist...
                  </div>
                )
              )}
            </div>
          </div>

          {/* Bottom Lobby Actions */}
          <div className="mt-8 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              data-testid="lobby-leave-btn"
              onClick={onLeaveRoom}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-3 text-sm font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Leave Room</span>
            </button>

            {isHost ? (
              <button
                type="button"
                data-testid="start-game-btn"
                disabled={!canStart}
                onClick={onStartGame}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-3.5 text-base font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>
                  {canStart
                    ? 'Start Game'
                    : `Need ${3 - connectedPlayers.length} More Player${
                        3 - connectedPlayers.length === 1 ? '' : 's'
                      }`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="toggle-ready-btn"
                onClick={onToggleReady}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-7 py-3.5 text-base font-bold shadow-md ${
                  me?.isReady
                    ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-glow hover:from-violet-500 hover:to-indigo-500'
                }`}
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>{me?.isReady ? 'Ready! (Click to Unready)' : "I'm Ready!"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Game Settings Panel */}
        <div className="glass-card rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-violet-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-white">Match Settings</h2>
            </div>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
              {isHost ? 'Host Editable' : 'Host Controlled'}
            </span>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="lobby-category"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
              >
                Word Category
              </label>
              {isHost ? (
                <select
                  id="lobby-category"
                  data-testid="lobby-category-select"
                  value={room.category}
                  onChange={(e) => emitSettingPatch({ category: e.target.value as WordCategory })}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-900 px-3.5 py-2.5 text-sm font-semibold text-white"
                >
                  {WORD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c === 'Random' ? 'Random (All Categories)' : c}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="mt-1.5 rounded-xl border border-slate-800 bg-obsidian-900/70 px-3.5 py-2.5 text-sm font-semibold text-white">
                  {room.category === 'Random' ? 'Random (All Categories)' : room.category}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="lobby-max-players"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Max Players
                </label>
                {isHost ? (
                  <select
                    id="lobby-max-players"
                    data-testid="lobby-max-players-select"
                    value={room.maxPlayers}
                    onChange={(e) => emitSettingPatch({ maxPlayers: Number(e.target.value) })}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-900 px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                      <option key={n} value={n} disabled={n < players.length}>
                        {n} Players
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1.5 rounded-xl border border-slate-800 bg-obsidian-900/70 px-3.5 py-2.5 text-sm font-semibold text-white">
                    {room.maxPlayers} Players
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="lobby-rounds"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Rounds
                </label>
                {isHost ? (
                  <select
                    id="lobby-rounds"
                    data-testid="lobby-rounds-select"
                    value={room.totalRounds}
                    onChange={(e) => emitSettingPatch({ totalRounds: Number(e.target.value) })}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-900 px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((r) => (
                      <option key={r} value={r}>
                        {r} {r === 1 ? 'Round' : 'Rounds'}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1.5 rounded-xl border border-slate-800 bg-obsidian-900/70 px-3.5 py-2.5 text-sm font-semibold text-white">
                    {room.totalRounds} {room.totalRounds === 1 ? 'Round' : 'Rounds'}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="lobby-turn-sec"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Draw Time / Turn
                </label>
                {isHost ? (
                  <select
                    id="lobby-turn-sec"
                    data-testid="lobby-turn-sec-select"
                    value={room.turnDurationSec}
                    onChange={(e) => emitSettingPatch({ turnDurationSec: Number(e.target.value) })}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-900 px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    {[10, 15, 20, 30, 45, 60].map((s) => (
                      <option key={s} value={s}>
                        {s} seconds
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1.5 rounded-xl border border-slate-800 bg-obsidian-900/70 px-3.5 py-2.5 text-sm font-semibold text-white">
                    {room.turnDurationSec} seconds
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="lobby-vote-sec"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Voting Time
                </label>
                {isHost ? (
                  <select
                    id="lobby-vote-sec"
                    data-testid="lobby-vote-sec-select"
                    value={room.votingDurationSec}
                    onChange={(e) =>
                      emitSettingPatch({ votingDurationSec: Number(e.target.value) })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-900 px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    {[15, 30, 45, 60, 90].map((s) => (
                      <option key={s} value={s}>
                        {s} seconds
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1.5 rounded-xl border border-slate-800 bg-obsidian-900/70 px-3.5 py-2.5 text-sm font-semibold text-white">
                    {room.votingDurationSec} seconds
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(kickCandidate)}
        title={`Remove ${kickCandidate?.nickname ?? 'Player'}?`}
        description={`Are you sure you want to remove ${kickCandidate?.nickname ?? 'this player'} from the lobby?`}
        confirmLabel="Remove Player"
        onConfirm={() => {
          if (kickCandidate) onKickPlayer(kickCandidate.id);
          setKickCandidate(null);
        }}
        onCancel={() => setKickCandidate(null)}
      />
    </div>
  );
}
