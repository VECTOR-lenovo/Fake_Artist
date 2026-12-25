export type WordCategory =
  | 'Animals'
  | 'Food'
  | 'Objects'
  | 'Places'
  | 'Movies'
  | 'Sports'
  | 'Random';

export type RoomPhase =
  | 'lobby'
  | 'role_reveal'
  | 'drawing'
  | 'voting'
  | 'fake_guess'
  | 'results'
  | 'game_over';

export type DrawingTool = 'pencil' | 'eraser';

export interface StrokePoint {
  x: number; // Normalized 0..1 relative to canvas width
  y: number; // Normalized 0..1 relative to canvas height
}

export interface DrawingStroke {
  id: string;
  roomId: string;
  roundNumber: number;
  playerId: string;
  turnIndex: number;
  tool: DrawingTool;
  color: string;
  size: number; // Base brush size on an 800px reference width
  points: StrokePoint[];
  createdAt: string;
}

export interface LiveStrokeBroadcast {
  strokeTempId: string;
  playerId: string;
  roundNumber: number;
  tool: DrawingTool;
  color: string;
  size: number;
  points: StrokePoint[];
  isComplete?: boolean;
}

export interface RoomSettings {
  maxPlayers: number;
  turnDurationSec: number;
  votingDurationSec: number;
  totalRounds: number;
  category: WordCategory;
}

export interface VoteRevealEntry {
  voterId: string;
  accusedId: string;
}

export interface RoundScoreDelta {
  points: number;
  reason: string;
}

export interface RoomState {
  id: string;
  code: string;
  hostPlayerId: string | null;
  phase: RoomPhase;
  maxPlayers: number;
  turnDurationSec: number;
  votingDurationSec: number;
  totalRounds: number;
  category: WordCategory;
  activeCategory: Exclude<WordCategory, 'Random'> | null;
  currentRound: number;
  turnOrder: string[];
  currentTurnIndex: number;
  readyForDrawIds: string[];
  votedPlayerIds: string[];
  phaseStartedAt: string;
  phaseEndsAt: string | null;
  caughtFakeArtist: boolean | null;
  accusedPlayerId: string | null;
  fakeArtistGuess: string | null;
  fakeArtistGuessedCorrectly: boolean | null;
  revealedFakeArtistId: string | null;
  revealedWord: string | null;
  roundVotesReveal: VoteRevealEntry[] | null;
  roundScoreDeltas: Record<string, RoundScoreDelta> | null;
}

export interface PlayerState {
  id: string;
  roomId: string;
  nickname: string;
  avatarId: string;
  color: string;
  score: number;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  roundsAsFake: number;
  correctVotes: number;
  escapedCount: number;
  joinedAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  roundNumber: number;
  playerId: string;
  nickname: string;
  text: string;
  createdAt: string;
}

export interface PlayerSecretRole {
  roundNumber: number;
  category: string | null;
  isFakeArtist: boolean;
  secretWord: string | null;
}

export interface PlayerSession {
  roomId: string;
  roomCode: string;
  playerId: string;
  playerToken: string;
}

export type ConnectionState = 'connected' | 'connecting' | 'reconnecting' | 'offline';

export interface RoomSnapshot {
  room: RoomState;
  players: PlayerState[];
  strokes: DrawingStroke[];
  messages: ChatMessage[];
  serverNow?: string;
}
