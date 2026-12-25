import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Brush,
  EyeOff,
  HelpCircle,
  Plus,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import { ARTIST_AVATARS } from '../../data/avatars';
import { getBackendMode } from '../../services/multiplayerClient';
import { ArtistAvatarBadge } from '../ui/ArtistAvatarBadge';

interface LandingScreenProps {
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}

const HOW_TO_PLAY_STEPS = [
  {
    icon: EyeOff,
    step: '01',
    title: 'Receive Your Secret Role',
    description:
      'Every Real Artist receives the same secret word. One random player becomes the FAKE ARTIST and sees only the category.',
    accent: 'from-violet-500/20 to-indigo-500/10 border-violet-500/30 text-violet-300',
  },
  {
    icon: Brush,
    step: '02',
    title: 'Draw Together, One Turn Each',
    description:
      'Take timed turns adding strokes to one shared live canvas. Contribute enough to prove your innocence—without giving the word away!',
    accent: 'from-fuchsia-500/20 to-violet-500/10 border-fuchsia-500/30 text-fuchsia-300',
  },
  {
    icon: Vote,
    step: '03',
    title: 'Debate & Cast Secret Votes',
    description:
      'Inspect the finished masterpiece, question suspicious strokes in live discussion, and lock in your vote on who faked it.',
    accent: 'from-cyan-500/20 to-blue-500/10 border-cyan-500/30 text-cyan-300',
  },
  {
    icon: Trophy,
    step: '04',
    title: 'The Final Guess Twist',
    description:
      'If caught, the Fake Artist gets ONE last shot to guess the secret word and steal points. Play across rounds to crown the master!',
    accent: 'from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-300',
  },
];

export function LandingScreen({ onCreateRoom, onJoinRoom }: LandingScreenProps) {
  const backendMode = getBackendMode();

  return (
    <div className="relative overflow-hidden pb-20 pt-6 sm:pt-12">
      {/* Ambient Animated Background Accents */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{
            x: [0, 24, -12, 0],
            y: [0, -18, 14, 0],
          }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-24 top-8 h-80 w-80 rounded-full bg-violet-600/20 blur-[110px]"
        />
        <motion.div
          animate={{
            x: [0, -28, 16, 0],
            y: [0, 22, -16, 0],
          }}
          transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -right-24 top-36 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]"
        />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {backendMode === 'unconfigured' ? (
          <div className="mb-8 flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-200">
                Supabase Environment Variables Required
              </p>
              <p className="mt-1 text-amber-100/85">
                Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in
                your environment and run <code>supabase/migrations/001_fake_artist_schema.sql</code>{' '}
                to enable live internet multiplayer.
              </p>
            </div>
          </div>
        ) : null}

        {/* Hero Section */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="text-center lg:col-span-7 lg:text-left"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
              <span>3–10 PLAYERS • LIVE CANVAS • SOCIAL DEDUCTION</span>
            </div>

            <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-white sm:text-6xl lg:leading-[1.08]">
              One Canvas.{' '}
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-indigo-300 bg-clip-text text-transparent">
                One Imposter.
              </span>{' '}
              Zero Second Chances.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg lg:mx-0">
              Welcome to <strong className="font-semibold text-white">FAKE ARTIST</strong>—the
              online party game of clever sketches and high-stakes bluffing. Blend in with every
              brushstroke or expose the fraud hiding among your friends.
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3.5 sm:flex-row lg:justify-start">
              <button
                type="button"
                data-testid="landing-create-btn"
                onClick={onCreateRoom}
                className="group inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-7 py-4 text-base font-bold text-white shadow-glow hover:from-violet-500 hover:to-indigo-500 hover:shadow-glow-lg"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
                <span>Create Room</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                data-testid="landing-join-btn"
                onClick={onJoinRoom}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-violet-500/35 bg-obsidian-850/90 px-7 py-4 text-base font-bold text-slate-100 hover:border-violet-400 hover:bg-obsidian-800"
              >
                <Users className="h-5 w-5 text-violet-400" aria-hidden="true" />
                <span>Join with Code</span>
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400 lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Instant Private Rooms
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-400" />
                Desktop, Tablet & Mobile Touch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-fuchsia-400" />
                240+ Curated Prompts
              </span>
            </div>
          </motion.div>

          {/* Studio Showcase Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-400">
                    Round 2 • Animals
                  </span>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                    Who doesn&apos;t know the word?
                  </h2>
                </div>
                <span className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
                  1 FAKE
                </span>
              </div>

              {/* Stylized Mini Masterpiece Preview */}
              <div className="mt-4 rounded-2xl border border-slate-800 bg-obsidian-950/90 p-4">
                <svg
                  viewBox="0 0 320 165"
                  className="h-40 w-full"
                  role="img"
                  aria-label="Collaborative sketch illustration of an octopus with one suspicious stroke"
                >
                  {/* Octopus head by Artist 1 */}
                  <path
                    d="M125 78 C122 36, 198 36, 195 78 C194 94, 126 94, 125 78 Z"
                    stroke="#8B5CF6"
                    strokeWidth="5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Eyes by Artist 2 */}
                  <circle cx="148" cy="68" r="4.5" fill="#06B6D4" />
                  <circle cx="172" cy="68" r="4.5" fill="#06B6D4" />
                  {/* Tentacles by Artist 3 */}
                  <path
                    d="M132 90 C110 112, 92 108, 86 128 M148 93 C138 122, 125 135, 118 145 M172 93 C182 122, 196 136, 205 144"
                    stroke="#10B981"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Suspicious Fake Artist Cat Ears?! */}
                  <path
                    d="M134 48 L126 24 L148 39 M186 48 L194 24 L172 39"
                    stroke="#F43F5E"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                    strokeDasharray="1 0"
                  />
                  <text
                    x="208"
                    y="32"
                    fill="#FDA4AF"
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    Wait... ears?!
                  </text>
                </svg>
              </div>

              {/* Illustrated Avatar Roster Strip */}
              <div className="mt-5">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Choose Your Artist Persona
                </p>
                <div className="grid grid-cols-6 gap-2.5">
                  {ARTIST_AVATARS.slice(0, 6).map((av, i) => (
                    <motion.div
                      key={av.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 + i * 0.05 }}
                      className="flex flex-col items-center gap-1"
                    >
                      <ArtistAvatarBadge avatarId={av.id} size="sm" />
                      <span className="text-[11px] font-medium text-slate-300">{av.name}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* How to Play Section */}
        <section aria-labelledby="how-to-play-heading" className="mt-20">
          <div className="flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-violet-400">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              Game Rules
            </span>
            <h2
              id="how-to-play-heading"
              className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl"
            >
              How to Play FAKE ARTIST
            </h2>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_TO_PLAY_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.06 }}
                  className="glass-card flex flex-col rounded-3xl p-6"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border bg-gradient-to-br ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-sm font-bold text-slate-500">{item.step}</span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.description}</p>
                </motion.div>
              );
            })}
          </div>

          {/* Scoring Breakdown */}
          <div className="glass-card mt-8 rounded-3xl p-6 sm:p-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-white sm:text-lg">
                    Competitive Scoring Rules
                  </h3>
                  <p className="text-xs text-slate-400 sm:text-sm">
                    Every vote and bluff counts toward the final crown.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs">
                  <span className="font-mono font-bold text-emerald-300">+2 PTS</span>
                  <span className="ml-1.5 text-slate-200">Correct Voter</span>
                </div>
                <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs">
                  <span className="font-mono font-bold text-rose-300">+5 PTS</span>
                  <span className="ml-1.5 text-slate-200">Flawless Escape</span>
                </div>
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs">
                  <span className="font-mono font-bold text-amber-300">+3 PTS</span>
                  <span className="ml-1.5 text-slate-200">Wrong Accusation</span>
                </div>
                <div className="rounded-2xl border border-violet-500/25 bg-violet-500/10 px-3.5 py-2 text-xs">
                  <span className="font-mono font-bold text-violet-300">+3 PTS</span>
                  <span className="ml-1.5 text-slate-200">Secret Word Guess</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
