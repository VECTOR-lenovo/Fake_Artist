import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Loader2, LogIn } from 'lucide-react';
import { ARTIST_AVATARS } from '../../data/avatars';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface JoinRoomScreenProps {
  initialNickname: string;
  initialAvatarId: string;
  initialRoomCode: string;
  isSubmitting: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (params: {
    roomCode: string;
    nickname: string;
    avatarId: string;
  }) => void;
}

export function JoinRoomScreen({
  initialNickname,
  initialAvatarId,
  initialRoomCode,
  isSubmitting,
  error,
  onBack,
  onSubmit,
}: JoinRoomScreenProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [avatarId, setAvatarId] = useState(initialAvatarId || 'mask');
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [touchedName, setTouchedName] = useState(false);
  const [touchedCode, setTouchedCode] = useState(false);

  const trimmedName = nickname.trim();
  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const isNameInvalid = touchedName && trimmedName.length < 2;
  const isCodeInvalid = touchedCode && cleanCode.length !== 6;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouchedName(true);
    setTouchedCode(true);
    if (trimmedName.length < 2 || cleanCode.length !== 6 || isSubmitting) return;

    onSubmit({
      roomCode: cleanCode,
      nickname: trimmedName,
      avatarId,
    });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-obsidian-850 px-3.5 py-2 text-sm font-semibold text-slate-300 hover:border-violet-500/40 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back</span>
      </button>

      <motion.form
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSubmit}
        className="glass-card rounded-3xl p-6 sm:p-8"
      >
        <div className="border-b border-white/10 pb-5">
          <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
            Enter Studio
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Join Multiplayer Room
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Enter the 6-character code shared by your host and choose your artist persona.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            data-testid="join-room-error"
            className="mt-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-medium text-rose-200"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-6 space-y-6">
          <div>
            <label htmlFor="join-room-code" className="block text-sm font-semibold text-slate-200">
              6-Character Room Code
            </label>
            <span id="join-code-hint" className="mt-0.5 block text-xs text-slate-400">
              Letters &amp; numbers (e.g. K7P4M9)
            </span>
            <div className="relative mt-2">
              <KeyRound
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-violet-400"
                aria-hidden="true"
              />
              <input
                id="join-room-code"
                data-testid="join-code-input"
                type="text"
                required
                maxLength={6}
                value={cleanCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                onBlur={() => setTouchedCode(true)}
                placeholder="ABCDEF"
                aria-invalid={isCodeInvalid ? 'true' : 'false'}
                className="w-full rounded-2xl border border-slate-700/80 bg-obsidian-900/90 py-3.5 pl-12 pr-4 font-mono text-xl font-bold uppercase tracking-[0.28em] text-white placeholder-slate-600 focus:border-violet-400"
              />
            </div>
            {isCodeInvalid ? (
              <p className="mt-1.5 text-xs font-medium text-rose-400">
                Room code must be exactly 6 characters.
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="join-nickname" className="block text-sm font-semibold text-slate-200">
              Your Artist Nickname
            </label>
            <span id="join-name-hint" className="mt-0.5 block text-xs text-slate-400">
              2–18 characters
            </span>
            <input
              id="join-nickname"
              data-testid="join-nickname-input"
              type="text"
              required
              minLength={2}
              maxLength={18}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              onBlur={() => setTouchedName(true)}
              placeholder="e.g. Dali"
              aria-invalid={isNameInvalid ? 'true' : 'false'}
              className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-obsidian-900/90 px-4 py-3 text-base font-medium text-white placeholder-slate-500 focus:border-violet-400"
            />
            {isNameInvalid ? (
              <p className="mt-1.5 text-xs font-medium text-rose-400">
                Please enter a nickname with at least 2 characters.
              </p>
            ) : null}
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-200">
              Select Your Avatar
            </span>
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
              {ARTIST_AVATARS.map((av) => {
                const selected = avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    data-testid={`join-avatar-${av.id}`}
                    onClick={() => setAvatarId(av.id)}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-center transition ${
                      selected
                        ? 'border-violet-400 bg-violet-500/20 shadow-glow'
                        : 'border-slate-800 bg-obsidian-900/60 hover:border-slate-600'
                    }`}
                  >
                    <ArtistAvatarBadge avatarId={av.id} size="sm" />
                    <span className="text-[11px] font-semibold text-slate-200">{av.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-6">
          <button
            type="submit"
            data-testid="submit-join-room-btn"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-8 py-4 text-base font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Joining Studio...</span>
              </>
            ) : (
              <>
                <LogIn className="h-5 w-5" aria-hidden="true" />
                <span>Join Room</span>
              </>
            )}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
