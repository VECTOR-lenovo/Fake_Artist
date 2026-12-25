# FAKE ARTIST — Multiplayer Social Deduction Drawing Game

**FAKE ARTIST** is a real-time online multiplayer drawing and social deduction party game for **3–10 players**, built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, and Supabase (PostgreSQL + Row Level Security + Realtime).

Every round, all Real Artists privately receive the same secret drawing word while one randomly selected player becomes the **Fake Artist**—seeing only the category. Players take timed turns adding strokes to a single shared canvas. After everyone draws, players debate, cast secret votes on who they suspect, and—if caught—the Fake Artist gets one dramatic final shot to guess the secret word and steal points.

---

## Features

- **Private 6-Character Room Codes & Invite Links**: Host private studios with one-click shareable `?room=ABCDEF` invitation URLs.
- **Customizable Match Rules**: Configure max players (3–10), drawing time per turn, discussion & voting time, total rounds, and word categories (`Animals`, `Food`, `Objects`, `Places`, `Movies`, `Sports`, `Random` — 500 built-in prompts).
- **Zero-Trust Secret Word & Role Security**:
  - Secret words, Fake Artist assignments, unrevealed votes, and player session tokens live in private PostgreSQL tables with **Row Level Security enabled** and all direct client privileges revoked.
  - All mutations and role lookups execute through server-authoritative `SECURITY DEFINER` PostgreSQL RPC functions (`supabase/migrations/001_fake_artist_schema.sql`).
  - The secret word is never exposed in public room snapshots, Fake Artist network payloads, or browser storage.
- **Real-Time Shared Canvas**:
  - High-DPI HTML5 canvas with smooth quadratic Bezier interpolation, mouse & mobile finger touch (`PointerEvent` + adaptive `touch-action`), 12-color palette, 4 brush sizes, eraser, and turn-scoped Undo / Clear controls.
  - Live brush previews stream over Supabase Realtime Broadcast while committed strokes persist in PostgreSQL.
  - Server-enforced turn order prevents anyone from drawing out of turn.
- **Social Deduction, Secret Voting & Final Guess**:
  - Built-in live discussion chat, hidden votes until lock-in or timer expiration, self-vote & duplicate-vote protection, anti-repeat Fake Artist rotation, and caught Fake Artist final word guess.
- **Resilience & Reconnection**:
  - Automatic session restoration on browser refresh, live connection status indicators, automatic turn advancement if an active artist disconnects, and automatic host migration if the host disconnects.
- **Synthesized Web Audio Sound Effects**:
  - Optional procedural Web Audio API sound effects (join chime, countdown ticks, turn chime, vote lock, accusation reveal, winner fanfare) with persistent mute/unmute toggle.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, TypeScript 5, Tailwind CSS 3, Framer Motion, Lucide React
- **Backend & Multiplayer**: Supabase PostgreSQL, Supabase Row Level Security (RLS), `SECURITY DEFINER` PL/pgSQL RPCs, Supabase Realtime (Postgres Changes, Broadcast, Presence)
- **Local Dev & E2E Testing**: Vitest, Testing Library, Playwright (multi-browser-context WebSocket + RPC verification)
- **Deployment**: Vercel (`vercel.json` SPA routing + security headers) & GitHub

---

## Local Installation & Development

### 1. Clone and install dependencies

```bash
git clone https://github.com/VECTOR-lenovo/Fake_Artist.git
cd Fake_Artist
npm install
```

### 2. Environment variable setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your Supabase project URL and public anon/publishable key:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

> **Note for Local Development & Testing**: When running `npm run dev` without `.env` configured yet, Vite automatically starts an authoritative local Node HTTP + WebSocket multiplayer server so you can test multi-tab / LAN gameplay immediately. Production internet multiplayer across devices requires Supabase configuration below.

---

## Supabase Setup Instructions

1. Create a new project at [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** -> **New Query** in your Supabase Dashboard.
3. Paste the contents of [`supabase/migrations/001_fake_artist_schema.sql`](./supabase/migrations/001_fake_artist_schema.sql) and [`supabase/migrations/002_expand_word_bank_500.sql`](./supabase/migrations/002_expand_word_bank_500.sql) and click **Run**.
   - This creates all public & private tables, seeds 500 unique secret words, configures Row Level Security policies, enables `supabase_realtime` publication on `rooms`, `players`, `strokes`, and `chat_messages`, and installs all 17 server-authoritative game RPCs.
4. *(Optional)* Under **Authentication -> Providers**, you may enable **Anonymous Sign-Ins**; the schema works seamlessly both with and without Anonymous Auth enabled thanks to server-verified `player_credentials` tokens.
5. Navigate to **Project Settings -> API** and copy:
   - **Project URL** -> `VITE_SUPABASE_URL`
   - **Project API Key (`anon` / `publishable`)** -> `VITE_SUPABASE_ANON_KEY` (never put the `service_role` key in frontend code).

---

## Scripts & Testing

```bash
# Start local development server
npm run dev

# Run TypeScript strict type checks
npm run typecheck

# Run ESLint
npm run lint

# Build production bundle
npm run build

# Run unit & integration tests (Vitest)
npm test

# Run multi-browser end-to-end gameplay tests (Playwright)
npm run test:e2e
```

---

## Deploying to Vercel

1. Push the repository to GitHub (`Fake_Artist`).
2. Import the `Fake_Artist` repository in the [Vercel Dashboard](https://vercel.com/new) (or run `npx vercel --prod`).
3. Verify build settings (auto-detected via `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. `vercel.json` automatically configures SPA client routing and security headers.
