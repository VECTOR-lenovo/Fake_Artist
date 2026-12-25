import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Brush,
  Check,
  CheckCircle,
  Clock,
  Eraser,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  Trash2,
  VenetianMask,
} from 'lucide-react';
import { BRUSH_SIZES, CANVAS_PALETTE } from '../../data/avatars';
import { useCountdown } from '../../hooks/useCountdown';
import { soundEngine } from '../../lib/sound';
import type {
  DrawingStroke,
  DrawingTool,
  LiveStrokeBroadcast,
  PlayerSecretRole,
  PlayerState,
  RoomState,
  StrokePoint,
} from '../../types/game';
import { SharedCanvas } from '../canvas/SharedCanvas';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface DrawingScreenProps {
  room: RoomState;
  players: PlayerState[];
  strokes: DrawingStroke[];
  livePeers: Map<string, LiveStrokeBroadcast>;
  currentPlayerId: string;
  secretRole: PlayerSecretRole | null;
  onCommitStroke: (stroke: {
    tool: DrawingTool;
    color: string;
    size: number;
    points: StrokePoint[];
  }) => void;
  onBroadcastLiveStroke: (stroke: LiveStrokeBroadcast) => void;
  onUndoStroke: () => void;
  onClearTurnStrokes: () => void;
  onFinishTurn: () => void;
  onTimerExpire: () => void;
}

export function DrawingScreen({
  room,
  players,
  strokes,
  livePeers,
  currentPlayerId,
  secretRole,
  onCommitStroke,
  onBroadcastLiveStroke,
  onUndoStroke,
  onClearTurnStrokes,
  onFinishTurn,
  onTimerExpire,
}: DrawingScreenProps) {
  const me = players.find((p) => p.id === currentPlayerId);
  const [tool, setTool] = useState<DrawingTool>('pencil');
  const [color, setColor] = useState<string>(() => me?.color || CANVAS_PALETTE[0].hex);
  const [size, setSize] = useState<number>(BRUSH_SIZES[1].size);
  const [peekSecret, setPeekSecret] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const activePlayerId = room.turnOrder[room.currentTurnIndex] ?? null;
  const activePlayer = players.find((p) => p.id === activePlayerId);
  const isMyTurn = activePlayerId === currentPlayerId;

  const secondsLeft = useCountdown({
    phaseEndsAt: room.phaseEndsAt,
    playAudioTicks: isMyTurn,
    onExpire: onTimerExpire,
  });

  useEffect(() => {
    if (isMyTurn) {
      soundEngine.playTurnStart();
    }
  }, [isMyTurn, room.currentTurnIndex]);

  const myTurnStrokesCount = strokes.filter(
    (s) =>
      s.roundNumber === room.currentRound &&
      s.playerId === currentPlayerId &&
      s.turnIndex === room.currentTurnIndex
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Top Status Strip */}
      <div className="glass-card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            data-testid="round-indicator"
            className="rounded-xl bg-violet-500/20 px-3 py-1 font-mono text-xs font-bold text-violet-200"
          >
            ROUND {room.currentRound}/{room.totalRounds}
          </span>
          <span className="rounded-xl border border-slate-700/80 bg-obsidian-900 px-3 py-1 text-xs font-semibold text-slate-300">
            Category: <strong className="text-white">{room.activeCategory}</strong>
          </span>

          {/* Private Role / Secret Word Pill */}
          {secretRole?.isFakeArtist ? (
            <span
              data-testid="hud-fake-badge"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-200"
            >
              <VenetianMask className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              <span>FAKE ARTIST — Blend In!</span>
            </span>
          ) : (
            <button
              type="button"
              data-testid="hud-word-pill"
              onClick={() => setPeekSecret((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20"
            >
              {peekSecret ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Word: {secretRole?.secretWord ?? '...'}</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Word Hidden (Tap to Peek)</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Turn & Timer Indicator */}
        <div className="flex items-center gap-3">
          <div
            data-testid="turn-indicator"
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold sm:text-sm ${
              isMyTurn
                ? 'border-violet-400 bg-violet-600/25 text-white shadow-glow'
                : 'border-slate-700 bg-obsidian-900 text-slate-200'
            }`}
          >
            {isMyTurn ? (
              <>
                <Brush className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span>YOUR TURN TO DRAW!</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{activePlayer?.nickname ?? 'Artist'} is drawing...</span>
              </>
            )}
          </div>

          <div
            data-testid="turn-timer"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold ${
              secondsLeft <= 5
                ? 'animate-pulse border-rose-500/60 bg-rose-500/20 text-rose-200'
                : 'border-slate-700 bg-obsidian-900 text-white'
            }`}
          >
            <Clock className="h-4 w-4 text-violet-400" aria-hidden="true" />
            <span>{secondsLeft}s</span>
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left / Center: Canvas + Drawing Toolbar */}
        <div className="space-y-3.5 lg:col-span-9">
          <div className="glass-card relative rounded-3xl p-3 sm:p-4">
            <SharedCanvas
              strokes={strokes}
              livePeers={livePeers}
              canDraw={isMyTurn}
              activeTool={tool}
              activeColor={color}
              activeSize={size}
              currentPlayerId={currentPlayerId}
              roundNumber={room.currentRound}
              turnIndex={room.currentTurnIndex}
              onCommitStroke={onCommitStroke}
              onBroadcastLiveStroke={onBroadcastLiveStroke}
            />

            {!isMyTurn ? (
              <div className="mt-2.5 flex items-center justify-between px-1 text-xs text-slate-400">
                <span>
                  Canvas locked — watching{' '}
                  <strong className="text-slate-200">{activePlayer?.nickname}</strong>&apos;s live
                  strokes
                </span>
                <span>
                  Turn {room.currentTurnIndex + 1} of {room.turnOrder.length}
                </span>
              </div>
            ) : null}
          </div>

          {/* Drawing Controls Toolbar */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`glass-card rounded-3xl p-4 transition ${
              isMyTurn ? 'opacity-100' : 'pointer-events-none opacity-50'
            }`}
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              {/* Tools & Brush Sizes */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="tool-pencil-btn"
                  disabled={!isMyTurn}
                  onClick={() => setTool('pencil')}
                  aria-pressed={tool === 'pencil'}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    tool === 'pencil'
                      ? 'border-violet-400 bg-violet-600 text-white'
                      : 'border-slate-700 bg-obsidian-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <Brush className="h-4 w-4" aria-hidden="true" />
                  <span>Pencil</span>
                </button>

                <button
                  type="button"
                  data-testid="tool-eraser-btn"
                  disabled={!isMyTurn}
                  onClick={() => setTool('eraser')}
                  aria-pressed={tool === 'eraser'}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    tool === 'eraser'
                      ? 'border-violet-400 bg-violet-600 text-white'
                      : 'border-slate-700 bg-obsidian-900 text-slate-300 hover:text-white'
                  }`}
                >
                  <Eraser className="h-4 w-4" aria-hidden="true" />
                  <span>Eraser</span>
                </button>

                <div className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />

                {/* Brush Size Picker */}
                <div className="flex items-center gap-1.5" role="group" aria-label="Brush size">
                  {BRUSH_SIZES.map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      disabled={!isMyTurn}
                      onClick={() => setSize(b.size)}
                      aria-label={`${b.label} brush size`}
                      title={b.label}
                      aria-pressed={size === b.size}
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                        size === b.size
                          ? 'border-violet-400 bg-violet-500/25'
                          : 'border-slate-800 bg-obsidian-900 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="rounded-full bg-white"
                        style={{
                          width: Math.min(18, Math.max(4, b.size)),
                          height: Math.min(18, Math.max(4, b.size)),
                        }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Swatches */}
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Color palette"
              >
                {CANVAS_PALETTE.map((swatch) => {
                  const selected = tool === 'pencil' && color === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      disabled={!isMyTurn}
                      onClick={() => {
                        setTool('pencil');
                        setColor(swatch.hex);
                      }}
                      aria-label={`Select color ${swatch.name}`}
                      title={swatch.name}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${
                        selected
                          ? 'scale-110 border-white shadow-glow'
                          : 'border-slate-700/80 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {selected ? (
                        <Check
                          className={`h-3.5 w-3.5 ${
                            swatch.hex === '#F8FAFC' || swatch.hex === '#FACC15'
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Undo / Clear My Turn / Finish Turn */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="undo-stroke-btn"
                  disabled={!isMyTurn || myTurnStrokesCount === 0}
                  onClick={onUndoStroke}
                  title="Undo your last stroke"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>

                <button
                  type="button"
                  data-testid="clear-turn-btn"
                  disabled={!isMyTurn || myTurnStrokesCount === 0}
                  onClick={() => setConfirmClearOpen(true)}
                  title="Clear strokes from your current turn only"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear My Turn</span>
                </button>

                <button
                  type="button"
                  data-testid="finish-turn-btn"
                  disabled={!isMyTurn}
                  onClick={onFinishTurn}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 sm:flex-none"
                >
                  <CheckCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Done Turn</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right Sidebar: Turn Order & Player Scores */}
        <aside className="glass-card rounded-3xl p-4 sm:p-5 lg:col-span-3">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-300">
            Turn Queue
          </h2>
          <div className="mt-3 space-y-2.5">
            {room.turnOrder.map((pid, idx) => {
              const p = players.find((pl) => pl.id === pid);
              if (!p) return null;
              const isCurrent = idx === room.currentTurnIndex;
              const isDone = idx < room.currentTurnIndex;
              const isMe = p.id === currentPlayerId;

              return (
                <div
                  key={p.id}
                  data-testid={`turn-queue-player-${p.nickname}`}
                  className={`flex items-center gap-3 rounded-2xl border p-2.5 transition ${
                    isCurrent
                      ? 'border-violet-400 bg-violet-500/15 shadow-glow'
                      : isDone
                        ? 'border-slate-800/80 bg-obsidian-900/40 opacity-75'
                        : 'border-slate-800 bg-obsidian-900/80'
                  }`}
                >
                  <ArtistAvatarBadge
                    avatarId={p.avatarId}
                    size="xs"
                    ringColor={p.color}
                    isOnline={p.isConnected}
                    showStatusDot
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs font-bold text-white">
                        {p.nickname}
                      </span>
                      {isMe ? (
                        <span className="text-[10px] font-bold text-violet-300">(You)</span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {isCurrent
                        ? 'Drawing now...'
                        : isDone
                          ? 'Finished turn'
                          : `Up #${idx + 1}`}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-300">
                    {p.score}pt
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Your Current Turn Strokes?"
        description="This removes only the strokes you drew during this turn. Earlier artists' drawings remain untouched."
        confirmLabel="Clear My Strokes"
        onConfirm={() => {
          setConfirmClearOpen(false);
          onClearTurnStrokes();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
