import { useState } from 'react';
import {
  Brush,
  Check,
  Copy,
  LogOut,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { soundEngine } from '../../lib/sound';
import { getBackendMode } from '../../services/multiplayerClient';
import type { ConnectionState } from '../../types/game';

interface TopBarProps {
  roomCode?: string | null;
  connectionState?: ConnectionState;
  onLeaveClick?: () => void;
  onLogoClick?: () => void;
}

export function TopBar({
  roomCode,
  connectionState = 'connected',
  onLeaveClick,
  onLogoClick,
}: TopBarProps) {
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [copiedCode, setCopiedCode] = useState(false);
  const backendMode = getBackendMode();

  const handleToggleSound = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-violet-500/15 bg-obsidian-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1 text-left"
          aria-label="FAKE ARTIST Home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-glow">
            <Brush className="h-5 w-5 transition-transform group-hover:-rotate-12" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            FAKE <span className="text-violet-400">ARTIST</span>
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {backendMode === 'local-dev-server' ? (
            <span
              title="Running on local authoritative WebSocket server. Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY for cloud multiplayer."
              className="hidden rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 md:inline-flex"
            >
              Local Dev Server
            </span>
          ) : null}

          {roomCode ? (
            <>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy Room Code"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-violet-200 hover:border-violet-400 hover:bg-violet-500/20 sm:text-sm"
              >
                <span>CODE: {roomCode}</span>
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                )}
              </button>

              <span
                data-testid="connection-indicator"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                  connectionState === 'connected'
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                    : connectionState === 'offline'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
              >
                {connectionState === 'connected' ? (
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {connectionState === 'connected'
                    ? 'Live'
                    : connectionState === 'offline'
                      ? 'Offline'
                      : 'Syncing...'}
                </span>
              </span>
            </>
          ) : null}

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-obsidian-800/90 text-slate-300 hover:border-violet-500/40 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
            )}
          </button>

          {roomCode && onLeaveClick ? (
            <button
              type="button"
              onClick={onLeaveClick}
              aria-label="Leave room"
              title="Leave room"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:border-rose-400 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
