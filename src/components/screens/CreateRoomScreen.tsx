import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Loader2, Sparkles, Sliders } from 'lucide-react';
import { ARTIST_AVATARS } from '../../data/avatars';
import { WORD_CATEGORIES } from '../../data/words';
import type { RoomSettings, WordCategory } from '../../types/game';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface CreateRoomScreenProps {
  initialNickname: string;
  initialAvatarId: string;
  isSubmitting: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (params: {
    nickname: string;
    avatarId: string;
    settings: RoomSettings;
  }) => void;
}

const TURN_DURATIONS = [10, 15, 20, 30, 45, 60];
const VOTING_DURATIONS = [15, 30, 45, 60, 90];
const ROUND_OPTIONS = [2, 3, 4, 5, 6];

export function CreateRoomScreen({
  initialNickname,
  initialAvatarId,
  isSubmitting,
  error,
  onBack,
  onSubmit,
}: CreateRoomScreenProps) {
  const [nickname, setNickname] = useState(initialNickname);
  const [avatarId, setAvatarId] = useState(initialAvatarId || 'beret');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [turnDurationSec, setTurnDurationSec] = useState(30);
  const [votingDurationSec, setVotingDurationSec] = useState(45);
  const [totalRounds, setTotalRounds] = useState(3);
  const [category, setCategory] = useState<WordCategory>('Random');
  const [touchedName, setTouchedName] = useState(false);

  const trimmedName = nickname.trim();
  const isNameInvalid = touchedName && trimmedName.length < 2;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouchedName(true);
    if (trimmedName.length < 2 || isSubmitting) return;

    onSubmit({
      nickname: trimmedName,
      avatarId,
      settings: {
        maxPlayers,
        turnDurationSec,
        votingDurationSec,
        totalRounds,
        category,
      },
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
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
            Host New Match
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Create Private Studio Room
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Pick your artist persona and customize your match rules. You&apos;ll receive a 6-letter
            room code to invite friends.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            data-testid="create-room-error"
            className="mt-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-medium text-rose-200"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Left Column: Identity & Avatar */}
          <div className="space-y-6 lg:col-span-6">
            <div>
              <label
                htmlFor="host-nickname"
                className="block text-sm font-semibold text-slate-200"
              >
                Your Artist Nickname
              </label>
              <span id="host-nickname-hint" className="mt-0.5 block text-xs text-slate-400">
                2–18 characters, visible to everyone in the room
              </span>
              <input
                id="host-nickname"
                data-testid="create-nickname-input"
                type="text"
                required
                minLength={2}
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onBlur={() => setTouchedName(true)}
                placeholder="e.g. Picasso"
                aria-invalid={isNameInvalid ? 'true' : 'false'}
                aria-describedby={
                  isNameInvalid
                    ? 'host-nickname-hint host-nickname-err'
                    : 'host-nickname-hint'
                }
                className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-obsidian-900/90 px-4 py-3 text-base font-medium text-white placeholder-slate-500 focus:border-violet-400"
              />
              {isNameInvalid ? (
                <p id="host-nickname-err" className="mt-1.5 text-xs font-medium text-rose-400">
                  Please enter a nickname with at least 2 characters.
                </p>
              ) : null}
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-200">
                Select Your Avatar
              </span>
              <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-4">
                {ARTIST_AVATARS.map((av) => {
                  const selected = avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      data-testid={`avatar-option-${av.id}`}
                      onClick={() => setAvatarId(av.id)}
                      aria-pressed={selected}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition ${
                        selected
                          ? 'border-violet-400 bg-violet-500/20 shadow-glow'
                          : 'border-slate-800 bg-obsidian-900/60 hover:border-slate-600'
                      }`}
                    >
                      <ArtistAvatarBadge avatarId={av.id} size="sm" />
                      <span className="text-xs font-semibold text-slate-200">{av.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Room Settings */}
          <div className="space-y-5 rounded-2xl border border-white/10 bg-obsidian-900/60 p-5 lg:col-span-6">
            <div className="flex items-center gap-2 text-sm font-bold text-violet-300">
              <Sliders className="h-4 w-4" aria-hidden="true" />
              <span>Room Settings</span>
            </div>

            {/* Max Players */}
            <div>
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="max-players-range" className="font-semibold text-slate-200">
                  Maximum Players
                </label>
                <span
                  data-testid="max-players-value"
                  className="rounded-lg bg-violet-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-violet-200"
                >
                  {maxPlayers} Players
                </span>
              </div>
              <input
                id="max-players-range"
                data-testid="create-max-players-input"
                type="range"
                min={3}
                max={10}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="mt-2 w-full cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>3 min</span>
                <span>10 max</span>
              </div>
            </div>

            {/* Word Category */}
            <div>
              <label htmlFor="word-category-select" className="block text-sm font-semibold text-slate-200">
                Word Category
              </label>
              <select
                id="word-category-select"
                data-testid="create-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as WordCategory)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-obsidian-850 px-3.5 py-2.5 text-sm font-semibold text-white"
              >
                {WORD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'Random' ? 'Random (All Categories)' : cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Drawing Time per Player */}
            <div>
              <span className="block text-sm font-semibold text-slate-200">
                Drawing Time per Player
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {TURN_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    data-testid={`turn-duration-${sec}`}
                    onClick={() => setTurnDurationSec(sec)}
                    aria-pressed={turnDurationSec === sec}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold ${
                      turnDurationSec === sec
                        ? 'border-violet-400 bg-violet-600 text-white'
                        : 'border-slate-700/80 bg-obsidian-850 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Voting Time */}
            <div>
              <span className="block text-sm font-semibold text-slate-200">
                Discussion &amp; Voting Time
              </span>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {VOTING_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    data-testid={`voting-duration-${sec}`}
                    onClick={() => setVotingDurationSec(sec)}
                    aria-pressed={votingDurationSec === sec}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold ${
                      votingDurationSec === sec
                        ? 'border-violet-400 bg-violet-600 text-white'
                        : 'border-slate-700/80 bg-obsidian-850 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Number of Rounds */}
            <div>
              <span className="block text-sm font-semibold text-slate-200">
                Number of Rounds
              </span>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {ROUND_OPTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    data-testid={`rounds-option-${r}`}
                    onClick={() => setTotalRounds(r)}
                    aria-pressed={totalRounds === r}
                    className={`rounded-xl border py-2 font-mono text-xs font-bold ${
                      totalRounds === r
                        ? 'border-violet-400 bg-violet-600 text-white'
                        : 'border-slate-700/80 bg-obsidian-850 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end border-t border-white/10 pt-6">
          <button
            type="submit"
            data-testid="submit-create-room-btn"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-8 py-4 text-base font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500 disabled:opacity-60 sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Creating Studio...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>Create Private Room</span>
              </>
            )}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
