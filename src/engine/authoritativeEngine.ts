import { PLAYER_SIGNATURE_COLORS } from '../data/avatars';
import { normalizeSecretWord, pickSecretWord } from '../data/words';
import type {
  ChatMessage,
  DrawingStroke,
  DrawingTool,
  PlayerSecretRole,
  PlayerState,
  RoomPhase,
  RoomSettings,
  RoomSnapshot,
  RoomState,
  RoundScoreDelta,
  StrokePoint,
  VoteRevealEntry,
  WordCategory,
} from '../types/game';

interface InternalRoundSecret {
  roundNumber: number;
  category: Exclude<WordCategory, 'Random'>;
  secretWord: string;
  fakeArtistPlayerId: string;
  pointsAwarded: boolean;
}

interface InternalRoomRecord {
  room: RoomState;
  players: Map<string, PlayerState>;
  credentials: Map<string, string>; // playerId -> playerToken
  strokes: DrawingStroke[];
  messages: ChatMessage[];
  lastFakeArtistId: string | null;
  usedWords: string[];
  roundSecrets: Map<number, InternalRoundSecret>;
  roundVotes: Map<number, Map<string, string>>; // round -> (voterId -> accusedId)
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const VALID_CATEGORIES: WordCategory[] = [
  'Animals',
  'Food',
  'Objects',
  'Places',
  'Movies',
  'Sports',
  'Random',
];

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function sanitizeText(raw: string, maxLen: number): string {
  return (raw || '').replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

export class AuthoritativeGameEngine {
  private rooms = new Map<string, InternalRoomRecord>();
  private codeToRoomId = new Map<string, string>();
  private nowFn: () => number;
  private rng: () => number;
  private roleRevealDurationSec: number;
  private fakeGuessDurationSec: number;

  constructor(options?: {
    nowFn?: () => number;
    rng?: () => number;
    roleRevealDurationSec?: number;
    fakeGuessDurationSec?: number;
  }) {
    this.nowFn = options?.nowFn ?? (() => Date.now());
    this.rng = options?.rng ?? (() => Math.random());
    this.roleRevealDurationSec = options?.roleRevealDurationSec ?? 8;
    this.fakeGuessDurationSec = options?.fakeGuessDurationSec ?? 25;
  }

  private isoNow(): string {
    return new Date(this.nowFn()).toISOString();
  }

  private isoAfterSec(sec: number): string {
    return new Date(this.nowFn() + sec * 1000).toISOString();
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        const idx = Math.floor(this.rng() * ROOM_CODE_CHARS.length);
        code += ROOM_CODE_CHARS[idx];
      }
      if (!this.codeToRoomId.has(code)) {
        return code;
      }
    }
    throw new Error('CODE_GENERATION_FAILED: Unable to allocate unique room code.');
  }

  private getRecord(roomId: string): InternalRoomRecord {
    const rec = this.rooms.get(roomId);
    if (!rec) {
      throw new Error('ROOM_NOT_FOUND: Room no longer exists.');
    }
    return rec;
  }

  private verifyPlayer(roomId: string, playerId: string, playerToken: string): {
    rec: InternalRoomRecord;
    player: PlayerState;
  } {
    const rec = this.getRecord(roomId);
    const expectedToken = rec.credentials.get(playerId);
    const player = rec.players.get(playerId);
    if (!expectedToken || !player || expectedToken !== playerToken) {
      throw new Error('UNAUTHORIZED: Invalid player session credentials.');
    }
    return { rec, player };
  }

  private shuffle<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  public getPublicSnapshot(roomId: string): RoomSnapshot {
    const rec = this.getRecord(roomId);
    const players = Array.from(rec.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));

    const currentRoundStrokes = rec.strokes
      .filter((s) => s.roundNumber === rec.room.currentRound || rec.room.currentRound === 0)
      .map((s) => ({ ...s, points: s.points.map((pt) => ({ ...pt })) }));

    return {
      room: {
        ...rec.room,
        turnOrder: [...rec.room.turnOrder],
        readyForDrawIds: [...rec.room.readyForDrawIds],
        votedPlayerIds: [...rec.room.votedPlayerIds],
        roundVotesReveal: rec.room.roundVotesReveal
          ? rec.room.roundVotesReveal.map((v) => ({ ...v }))
          : null,
        roundScoreDeltas: rec.room.roundScoreDeltas
          ? { ...rec.room.roundScoreDeltas }
          : null,
      },
      players,
      strokes: currentRoundStrokes,
      messages: rec.messages.slice(-60).map((m) => ({ ...m })),
      serverNow: this.isoNow(),
    };
  }

  public findRoomIdByCode(code: string): string | null {
    return this.codeToRoomId.get((code || '').trim().toUpperCase()) ?? null;
  }

  public createRoom(params: {
    nickname: string;
    avatarId: string;
    settings?: Partial<RoomSettings>;
  }): {
    roomId: string;
    roomCode: string;
    playerId: string;
    playerToken: string;
    serverNow: string;
  } {
    const cleanName = sanitizeText(params.nickname, 18);
    if (cleanName.length < 2) {
      throw new Error('INVALID_NAME: Nickname must be between 2 and 18 characters.');
    }

    const roomId = randomId();
    const code = this.generateRoomCode();
    const playerId = randomId();
    const playerToken = randomId();
    const now = this.isoNow();

    const s = params.settings ?? {};
    const category: WordCategory =
      s.category && VALID_CATEGORIES.includes(s.category) ? s.category : 'Random';

    const room: RoomState = {
      id: roomId,
      code,
      hostPlayerId: playerId,
      phase: 'lobby',
      maxPlayers: clamp(s.maxPlayers ?? 6, 3, 10),
      turnDurationSec: clamp(s.turnDurationSec ?? 30, 5, 120),
      votingDurationSec: clamp(s.votingDurationSec ?? 45, 5, 180),
      totalRounds: clamp(s.totalRounds ?? 3, 1, 10),
      category,
      activeCategory: null,
      currentRound: 0,
      turnOrder: [],
      currentTurnIndex: 0,
      readyForDrawIds: [],
      votedPlayerIds: [],
      phaseStartedAt: now,
      phaseEndsAt: null,
      caughtFakeArtist: null,
      accusedPlayerId: null,
      fakeArtistGuess: null,
      fakeArtistGuessedCorrectly: null,
      revealedFakeArtistId: null,
      revealedWord: null,
      roundVotesReveal: null,
      roundScoreDeltas: null,
    };

    const host: PlayerState = {
      id: playerId,
      roomId,
      nickname: cleanName,
      avatarId: sanitizeText(params.avatarId, 24) || 'beret',
      color: PLAYER_SIGNATURE_COLORS[0],
      score: 0,
      isHost: true,
      isReady: true,
      isConnected: true,
      roundsAsFake: 0,
      correctVotes: 0,
      escapedCount: 0,
      joinedAt: now,
    };

    const rec: InternalRoomRecord = {
      room,
      players: new Map([[playerId, host]]),
      credentials: new Map([[playerId, playerToken]]),
      strokes: [],
      messages: [],
      lastFakeArtistId: null,
      usedWords: [],
      roundSecrets: new Map(),
      roundVotes: new Map(),
    };

    this.rooms.set(roomId, rec);
    this.codeToRoomId.set(code, roomId);

    return {
      roomId,
      roomCode: code,
      playerId,
      playerToken,
      serverNow: now,
    };
  }

  public joinRoom(params: {
    roomCode: string;
    nickname: string;
    avatarId: string;
  }): {
    roomId: string;
    roomCode: string;
    playerId: string;
    playerToken: string;
    serverNow: string;
  } {
    const cleanCode = (params.roomCode || '').trim().toUpperCase();
    const cleanName = sanitizeText(params.nickname, 18);
    if (cleanName.length < 2) {
      throw new Error('INVALID_NAME: Nickname must be between 2 and 18 characters.');
    }

    const roomId = this.codeToRoomId.get(cleanCode);
    if (!roomId) {
      throw new Error(`ROOM_NOT_FOUND: No room exists with code ${cleanCode || 'provided'}.`);
    }

    const rec = this.getRecord(roomId);
    if (rec.room.phase !== 'lobby') {
      throw new Error('GAME_IN_PROGRESS: This room is currently in the middle of a game.');
    }

    const currentCount = rec.players.size;
    if (currentCount >= rec.room.maxPlayers) {
      throw new Error(
        `ROOM_FULL: This room is full (${currentCount}/${rec.room.maxPlayers} players).`
      );
    }

    const playerId = randomId();
    const playerToken = randomId();
    const now = this.isoNow();
    const color = PLAYER_SIGNATURE_COLORS[currentCount % PLAYER_SIGNATURE_COLORS.length];

    const player: PlayerState = {
      id: playerId,
      roomId,
      nickname: cleanName,
      avatarId: sanitizeText(params.avatarId, 24) || 'mask',
      color,
      score: 0,
      isHost: false,
      isReady: false,
      isConnected: true,
      roundsAsFake: 0,
      correctVotes: 0,
      escapedCount: 0,
      joinedAt: now,
    };

    rec.players.set(playerId, player);
    rec.credentials.set(playerId, playerToken);

    return {
      roomId,
      roomCode: rec.room.code,
      playerId,
      playerToken,
      serverNow: now,
    };
  }

  public reconnectPlayer(roomId: string, playerId: string, playerToken: string): {
    ok: boolean;
    serverNow: string;
  } {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    player.isConnected = true;

    const hasConnectedHost = Array.from(rec.players.values()).some(
      (p) => p.isHost && p.isConnected
    );
    if (!hasConnectedHost) {
      for (const p of rec.players.values()) p.isHost = false;
      player.isHost = true;
      player.isReady = true;
      rec.room.hostPlayerId = player.id;
    }

    return { ok: true, serverNow: this.isoNow() };
  }

  public updateSettings(
    roomId: string,
    playerId: string,
    playerToken: string,
    settings: RoomSettings
  ): void {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    if (!player.isHost) {
      throw new Error('FORBIDDEN: Only the host can update room settings.');
    }
    if (rec.room.phase !== 'lobby') {
      throw new Error('INVALID_PHASE: Settings can only be changed in the lobby.');
    }

    const minMax = Math.max(3, rec.players.size);
    rec.room.maxPlayers = clamp(settings.maxPlayers, minMax, 10);
    rec.room.turnDurationSec = clamp(settings.turnDurationSec, 5, 120);
    rec.room.votingDurationSec = clamp(settings.votingDurationSec, 5, 180);
    rec.room.totalRounds = clamp(settings.totalRounds, 1, 10);
    if (VALID_CATEGORIES.includes(settings.category)) {
      rec.room.category = settings.category;
    }
  }

  public toggleReady(roomId: string, playerId: string, playerToken: string): void {
    const { player } = this.verifyPlayer(roomId, playerId, playerToken);
    player.isReady = player.isHost ? true : !player.isReady;
  }

  public removePlayer(
    roomId: string,
    actorId: string,
    actorToken: string,
    targetId: string
  ): void {
    const { player: actor } = this.verifyPlayer(roomId, actorId, actorToken);
    if (actorId !== targetId && !actor.isHost) {
      throw new Error('FORBIDDEN: Only the host can remove another player.');
    }
    this.handleDisconnectOrLeave(roomId, targetId, true);
  }

  public markPlayerDisconnected(roomId: string, targetId: string): void {
    if (!this.rooms.has(roomId)) return;
    this.handleDisconnectOrLeave(roomId, targetId, false);
  }

  public reportPeerDisconnect(
    roomId: string,
    reporterId: string,
    reporterToken: string,
    disconnectedId: string
  ): void {
    this.verifyPlayer(roomId, reporterId, reporterToken);
    this.handleDisconnectOrLeave(roomId, disconnectedId, false);
  }

  private handleDisconnectOrLeave(
    roomId: string,
    targetId: string,
    deleteRow: boolean
  ): void {
    const rec = this.rooms.get(roomId);
    if (!rec) return;

    if (deleteRow) {
      rec.players.delete(targetId);
      rec.credentials.delete(targetId);
    } else {
      const target = rec.players.get(targetId);
      if (target) target.isConnected = false;
    }

    const connectedPlayers = Array.from(rec.players.values())
      .filter((p) => p.isConnected)
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));

    if (connectedPlayers.length === 0) {
      if (deleteRow && rec.players.size === 0) {
        this.codeToRoomId.delete(rec.room.code);
        this.rooms.delete(roomId);
      }
      return;
    }

    // Reassign host if needed
    const currentHost = rec.room.hostPlayerId
      ? rec.players.get(rec.room.hostPlayerId)
      : undefined;
    if (!currentHost || !currentHost.isConnected) {
      for (const p of rec.players.values()) p.isHost = false;
      const nextHost = connectedPlayers[0];
      nextHost.isHost = true;
      nextHost.isReady = true;
      rec.room.hostPlayerId = nextHost.id;
    }

    // Reset to lobby if active round drops below 2 connected players
    if (
      !(['lobby', 'results', 'game_over'] as RoomPhase[]).includes(rec.room.phase) &&
      connectedPlayers.length < 2
    ) {
      rec.room.phase = 'lobby';
      rec.room.phaseEndsAt = null;
      return;
    }

    // If active drawer left/disconnected, advance turn immediately
    if (
      rec.room.phase === 'drawing' &&
      rec.room.turnOrder[rec.room.currentTurnIndex] === targetId
    ) {
      this.internalAdvanceTurn(rec);
    } else if (rec.room.phase === 'voting') {
      const allConnectedVoted = connectedPlayers.every((p) =>
        rec.room.votedPlayerIds.includes(p.id)
      );
      if (allConnectedVoted) {
        this.internalResolveVotes(rec);
      }
    }
  }

  private internalStartRound(rec: InternalRoomRecord, roundNumber: number): void {
    const connected = Array.from(rec.players.values()).filter((p) => p.isConnected);
    if (connected.length < 3) {
      throw new Error('NEED_PLAYERS: At least 3 connected players are required.');
    }

    const turnOrder = this.shuffle(connected.map((p) => p.id));

    // Anti-repeat + balanced Fake Artist selection
    let eligible = connected.filter((p) => p.id !== rec.lastFakeArtistId);
    if (eligible.length === 0) eligible = connected;
    const minFakeCount = Math.min(...eligible.map((p) => p.roundsAsFake));
    const lowestTier = eligible.filter((p) => p.roundsAsFake === minFakeCount);
    const chosenFake = lowestTier[Math.floor(this.rng() * lowestTier.length)];

    const { category: chosenCategory, word: chosenWord } = pickSecretWord(
      rec.room.category,
      rec.usedWords,
      this.rng
    );

    rec.usedWords.push(chosenWord);
    rec.roundSecrets.set(roundNumber, {
      roundNumber,
      category: chosenCategory,
      secretWord: chosenWord,
      fakeArtistPlayerId: chosenFake.id,
      pointsAwarded: false,
    });
    rec.roundVotes.set(roundNumber, new Map());

    rec.room.phase = 'role_reveal';
    rec.room.currentRound = roundNumber;
    rec.room.activeCategory = chosenCategory;
    rec.room.turnOrder = turnOrder;
    rec.room.currentTurnIndex = 0;
    rec.room.readyForDrawIds = [];
    rec.room.votedPlayerIds = [];
    rec.room.phaseStartedAt = this.isoNow();
    rec.room.phaseEndsAt = this.isoAfterSec(this.roleRevealDurationSec);
    rec.room.caughtFakeArtist = null;
    rec.room.accusedPlayerId = null;
    rec.room.fakeArtistGuess = null;
    rec.room.fakeArtistGuessedCorrectly = null;
    rec.room.revealedFakeArtistId = null;
    rec.room.revealedWord = null;
    rec.room.roundVotesReveal = null;
    rec.room.roundScoreDeltas = null;
  }

  public startGame(roomId: string, playerId: string, playerToken: string): void {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    if (!player.isHost) {
      throw new Error('FORBIDDEN: Only the host can start the game.');
    }
    if (rec.room.phase !== 'lobby') {
      throw new Error('INVALID_PHASE: Game has already started.');
    }

    const connected = Array.from(rec.players.values()).filter((p) => p.isConnected);
    if (connected.length < 3) {
      throw new Error('NEED_PLAYERS: At least 3 players are needed to start FAKE ARTIST.');
    }

    for (const p of rec.players.values()) {
      p.score = 0;
      p.roundsAsFake = 0;
      p.correctVotes = 0;
      p.escapedCount = 0;
    }
    rec.strokes = [];
    rec.messages = [];
    rec.roundSecrets.clear();
    rec.roundVotes.clear();
    rec.lastFakeArtistId = null;
    rec.usedWords = [];

    this.internalStartRound(rec, 1);
  }

  public getMyRole(
    roomId: string,
    playerId: string,
    playerToken: string
  ): PlayerSecretRole {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    const secret = rec.roundSecrets.get(rec.room.currentRound);
    if (!secret) {
      return {
        roundNumber: rec.room.currentRound,
        category: rec.room.activeCategory,
        isFakeArtist: false,
        secretWord: null,
      };
    }

    const isFake = secret.fakeArtistPlayerId === playerId;
    return {
      roundNumber: secret.roundNumber,
      category: secret.category,
      isFakeArtist: isFake,
      secretWord: isFake ? null : secret.secretWord,
    };
  }

  public ackRoleReveal(roomId: string, playerId: string, playerToken: string): void {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (rec.room.phase !== 'role_reveal') return;

    if (!rec.room.readyForDrawIds.includes(playerId)) {
      rec.room.readyForDrawIds.push(playerId);
    }

    const activeTurnPlayers = rec.room.turnOrder.filter(
      (id) => rec.players.get(id)?.isConnected
    );
    if (activeTurnPlayers.every((id) => rec.room.readyForDrawIds.includes(id))) {
      this.enterDrawingPhase(rec);
    }
  }

  private enterDrawingPhase(rec: InternalRoomRecord): void {
    rec.room.phase = 'drawing';
    rec.room.currentTurnIndex = 0;
    // Skip any player who disconnected during role_reveal
    while (
      rec.room.currentTurnIndex < rec.room.turnOrder.length &&
      !rec.players.get(rec.room.turnOrder[rec.room.currentTurnIndex])?.isConnected
    ) {
      rec.room.currentTurnIndex += 1;
    }

    if (rec.room.currentTurnIndex >= rec.room.turnOrder.length) {
      this.enterVotingPhase(rec);
      return;
    }

    rec.room.phaseStartedAt = this.isoNow();
    rec.room.phaseEndsAt = this.isoAfterSec(rec.room.turnDurationSec);
  }

  private enterVotingPhase(rec: InternalRoomRecord): void {
    rec.room.phase = 'voting';
    rec.room.votedPlayerIds = [];
    rec.room.phaseStartedAt = this.isoNow();
    rec.room.phaseEndsAt = this.isoAfterSec(rec.room.votingDurationSec);
  }

  private internalAdvanceTurn(rec: InternalRoomRecord): void {
    if (rec.room.phase !== 'drawing') return;
    let nextIdx = rec.room.currentTurnIndex + 1;
    while (nextIdx < rec.room.turnOrder.length) {
      const candidateId = rec.room.turnOrder[nextIdx];
      if (rec.players.get(candidateId)?.isConnected) {
        rec.room.currentTurnIndex = nextIdx;
        rec.room.phaseStartedAt = this.isoNow();
        rec.room.phaseEndsAt = this.isoAfterSec(rec.room.turnDurationSec);
        return;
      }
      nextIdx += 1;
    }
    this.enterVotingPhase(rec);
  }

  public submitStroke(params: {
    roomId: string;
    playerId: string;
    playerToken: string;
    tool: DrawingTool;
    color: string;
    size: number;
    points: StrokePoint[];
  }): DrawingStroke {
    const { rec } = this.verifyPlayer(
      params.roomId,
      params.playerId,
      params.playerToken
    );

    if (rec.room.phase !== 'drawing') {
      throw new Error('NOT_DRAWING_PHASE: Drawing is currently locked.');
    }
    if (rec.room.turnOrder[rec.room.currentTurnIndex] !== params.playerId) {
      throw new Error('OUT_OF_TURN: You can only draw during your own turn.');
    }
    if (!Array.isArray(params.points) || params.points.length === 0) {
      throw new Error('INVALID_STROKE: Stroke must contain at least one point.');
    }

    const sanitizedPoints = params.points.slice(0, 2500).map((pt) => ({
      x: Math.min(1, Math.max(0, Number(pt.x) || 0)),
      y: Math.min(1, Math.max(0, Number(pt.y) || 0)),
    }));

    const stroke: DrawingStroke = {
      id: randomId(),
      roomId: params.roomId,
      roundNumber: rec.room.currentRound,
      playerId: params.playerId,
      turnIndex: rec.room.currentTurnIndex,
      tool: params.tool === 'eraser' ? 'eraser' : 'pencil',
      color: sanitizeText(params.color, 24) || '#F8FAFC',
      size: clamp(params.size, 1, 48),
      points: sanitizedPoints,
      createdAt: this.isoNow(),
    };

    rec.strokes.push(stroke);
    return stroke;
  }

  public undoStroke(roomId: string, playerId: string, playerToken: string): string | null {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (
      rec.room.phase !== 'drawing' ||
      rec.room.turnOrder[rec.room.currentTurnIndex] !== playerId
    ) {
      throw new Error('OUT_OF_TURN: You can only undo during your own turn.');
    }

    for (let i = rec.strokes.length - 1; i >= 0; i--) {
      const s = rec.strokes[i];
      if (
        s.roundNumber === rec.room.currentRound &&
        s.playerId === playerId &&
        s.turnIndex === rec.room.currentTurnIndex
      ) {
        rec.strokes.splice(i, 1);
        return s.id;
      }
    }
    return null;
  }

  public clearTurnStrokes(roomId: string, playerId: string, playerToken: string): void {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (
      rec.room.phase !== 'drawing' ||
      rec.room.turnOrder[rec.room.currentTurnIndex] !== playerId
    ) {
      throw new Error(
        'OUT_OF_TURN: You can only clear your own current turn strokes.'
      );
    }

    rec.strokes = rec.strokes.filter(
      (s) =>
        !(
          s.roundNumber === rec.room.currentRound &&
          s.playerId === playerId &&
          s.turnIndex === rec.room.currentTurnIndex
        )
    );
  }

  public finishTurn(roomId: string, playerId: string, playerToken: string): void {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (
      rec.room.phase === 'drawing' &&
      rec.room.turnOrder[rec.room.currentTurnIndex] === playerId
    ) {
      this.internalAdvanceTurn(rec);
    }
  }

  public sendChat(
    roomId: string,
    playerId: string,
    playerToken: string,
    text: string
  ): ChatMessage | null {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    const clean = sanitizeText(text, 180);
    if (!clean) return null;

    const msg: ChatMessage = {
      id: randomId(),
      roomId,
      roundNumber: rec.room.currentRound,
      playerId: player.id,
      nickname: player.nickname,
      text: clean,
      createdAt: this.isoNow(),
    };
    rec.messages.push(msg);
    return msg;
  }

  public castVote(
    roomId: string,
    playerId: string,
    playerToken: string,
    accusedId: string
  ): void {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (rec.room.phase !== 'voting') {
      throw new Error('NOT_VOTING_PHASE: Voting is currently closed.');
    }
    if (playerId === accusedId) {
      throw new Error('SELF_VOTE_FORBIDDEN: You cannot vote for yourself.');
    }
    if (!rec.players.has(accusedId)) {
      throw new Error('INVALID_TARGET: Selected player is not in this room.');
    }

    let votesMap = rec.roundVotes.get(rec.room.currentRound);
    if (!votesMap) {
      votesMap = new Map();
      rec.roundVotes.set(rec.room.currentRound, votesMap);
    }

    if (votesMap.has(playerId)) {
      throw new Error('ALREADY_VOTED: Your vote is already locked in.');
    }

    votesMap.set(playerId, accusedId);
    rec.room.votedPlayerIds.push(playerId);

    const connected = Array.from(rec.players.values()).filter((p) => p.isConnected);
    if (connected.every((p) => votesMap!.has(p.id))) {
      this.internalResolveVotes(rec);
    }
  }

  private internalResolveVotes(rec: InternalRoomRecord): void {
    if (rec.room.phase !== 'voting') return;
    const secret = rec.roundSecrets.get(rec.room.currentRound);
    if (!secret) return;

    const votesMap = rec.roundVotes.get(rec.room.currentRound) ?? new Map();
    const votesReveal: VoteRevealEntry[] = [];
    const tally = new Map<string, number>();

    for (const [voterId, accusedId] of votesMap.entries()) {
      votesReveal.push({ voterId, accusedId });
      tally.set(accusedId, (tally.get(accusedId) ?? 0) + 1);
    }

    let maxVotes = 0;
    for (const count of tally.values()) {
      if (count > maxVotes) maxVotes = count;
    }

    const leaders: string[] = [];
    if (maxVotes > 0) {
      for (const [candidateId, count] of tally.entries()) {
        if (count === maxVotes) leaders.push(candidateId);
      }
    }

    const topAccused = leaders.length === 1 ? leaders[0] : null;
    const caught = topAccused !== null && topAccused === secret.fakeArtistPlayerId;

    rec.room.caughtFakeArtist = caught;
    rec.room.accusedPlayerId = topAccused;
    rec.room.roundVotesReveal = votesReveal;

    if (caught) {
      rec.room.phase = 'fake_guess';
      rec.room.revealedFakeArtistId = secret.fakeArtistPlayerId;
      rec.room.phaseStartedAt = this.isoNow();
      rec.room.phaseEndsAt = this.isoAfterSec(this.fakeGuessDurationSec);
    } else {
      this.internalFinalizeRound(rec, null, false);
    }
  }

  private internalFinalizeRound(
    rec: InternalRoomRecord,
    fakeGuess: string | null,
    guessedCorrectly: boolean
  ): void {
    const secret = rec.roundSecrets.get(rec.room.currentRound);
    if (!secret || secret.pointsAwarded) return;

    secret.pointsAwarded = true;
    rec.lastFakeArtistId = secret.fakeArtistPlayerId;

    const fakePlayer = rec.players.get(secret.fakeArtistPlayerId);
    if (fakePlayer) {
      fakePlayer.roundsAsFake += 1;
    }

    const votesMap = rec.roundVotes.get(rec.room.currentRound) ?? new Map();
    const deltas: Record<string, RoundScoreDelta> = {};
    let votesOnFake = 0;

    for (const [voterId, accusedId] of votesMap.entries()) {
      if (accusedId === secret.fakeArtistPlayerId) {
        votesOnFake += 1;
        const voter = rec.players.get(voterId);
        if (voter) {
          voter.score += 2;
          voter.correctVotes += 1;
        }
        deltas[voterId] = {
          points: 2,
          reason: 'Identified the Fake Artist (+2)',
        };
      }
    }

    let fakePts = 0;
    let fakeReason = '';

    if (rec.room.caughtFakeArtist) {
      if (guessedCorrectly) {
        fakePts = 3;
        fakeReason = 'Guessed the secret word (+3)';
      } else {
        fakePts = 0;
        fakeReason = 'Caught! Wrong word guess (+0)';
      }
    } else {
      if (fakePlayer) fakePlayer.escapedCount += 1;
      if (votesOnFake === 0) {
        fakePts = 5;
        fakeReason = 'Escaped completely undetected (+5)';
      } else {
        fakePts = 3;
        fakeReason = 'Survived wrong accusation (+3)';
      }
    }

    if (fakePlayer && fakePts > 0) {
      fakePlayer.score += fakePts;
    }
    deltas[secret.fakeArtistPlayerId] = {
      points: fakePts,
      reason: fakeReason,
    };

    rec.room.phase = 'results';
    rec.room.fakeArtistGuess = fakeGuess;
    rec.room.fakeArtistGuessedCorrectly = guessedCorrectly;
    rec.room.revealedFakeArtistId = secret.fakeArtistPlayerId;
    rec.room.revealedWord = secret.secretWord;
    rec.room.roundScoreDeltas = deltas;
    rec.room.phaseStartedAt = this.isoNow();
    rec.room.phaseEndsAt = null;
  }

  public submitFakeGuess(
    roomId: string,
    playerId: string,
    playerToken: string,
    guess: string
  ): { correct: boolean } {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    if (rec.room.phase !== 'fake_guess') {
      throw new Error('INVALID_PHASE: Final guess is not active.');
    }

    const secret = rec.roundSecrets.get(rec.room.currentRound);
    if (!secret || secret.fakeArtistPlayerId !== playerId) {
      throw new Error(
        'FORBIDDEN: Only the caught Fake Artist may guess the secret word.'
      );
    }

    const cleanGuess = sanitizeText(guess, 60);
    const normGuess = normalizeSecretWord(cleanGuess);
    const correct =
      normGuess.length > 0 && normGuess === normalizeSecretWord(secret.secretWord);

    this.internalFinalizeRound(rec, cleanGuess, correct);
    return { correct };
  }

  public syncTimer(
    roomId: string,
    playerId: string,
    playerToken: string
  ): { advanced: boolean; serverNow: string } {
    const { rec } = this.verifyPlayer(roomId, playerId, playerToken);
    return this.checkAndAdvanceExpiredTimer(rec);
  }

  public tickAllTimers(): string[] {
    const changedRoomIds: string[] = [];
    for (const [roomId, rec] of this.rooms.entries()) {
      const res = this.checkAndAdvanceExpiredTimer(rec);
      if (res.advanced) changedRoomIds.push(roomId);
    }
    return changedRoomIds;
  }

  private checkAndAdvanceExpiredTimer(rec: InternalRoomRecord): {
    advanced: boolean;
    serverNow: string;
  } {
    if (!rec.room.phaseEndsAt) {
      return { advanced: false, serverNow: this.isoNow() };
    }
    const endsMs = new Date(rec.room.phaseEndsAt).getTime();
    if (this.nowFn() < endsMs - 250) {
      return { advanced: false, serverNow: this.isoNow() };
    }

    if (rec.room.phase === 'role_reveal') {
      this.enterDrawingPhase(rec);
      return { advanced: true, serverNow: this.isoNow() };
    }
    if (rec.room.phase === 'drawing') {
      this.internalAdvanceTurn(rec);
      return { advanced: true, serverNow: this.isoNow() };
    }
    if (rec.room.phase === 'voting') {
      this.internalResolveVotes(rec);
      return { advanced: true, serverNow: this.isoNow() };
    }
    if (rec.room.phase === 'fake_guess') {
      this.internalFinalizeRound(rec, null, false);
      return { advanced: true, serverNow: this.isoNow() };
    }

    return { advanced: false, serverNow: this.isoNow() };
  }

  public nextRound(roomId: string, playerId: string, playerToken: string): void {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    if (!player.isHost) {
      throw new Error('FORBIDDEN: Only the host can advance to the next round.');
    }
    if (rec.room.phase !== 'results') return;

    if (rec.room.currentRound >= rec.room.totalRounds) {
      rec.room.phase = 'game_over';
      rec.room.phaseStartedAt = this.isoNow();
      rec.room.phaseEndsAt = null;
    } else {
      this.internalStartRound(rec, rec.room.currentRound + 1);
    }
  }

  public returnToLobby(
    roomId: string,
    playerId: string,
    playerToken: string,
    playAgain = false
  ): void {
    const { rec, player } = this.verifyPlayer(roomId, playerId, playerToken);
    if (!player.isHost) {
      throw new Error('FORBIDDEN: Only the host can restart or return to lobby.');
    }

    const connected = Array.from(rec.players.values()).filter((p) => p.isConnected);
    for (const p of rec.players.values()) {
      p.score = 0;
      p.roundsAsFake = 0;
      p.correctVotes = 0;
      p.escapedCount = 0;
      p.isReady = true;
    }

    rec.strokes = [];
    rec.messages = [];
    rec.roundSecrets.clear();
    rec.roundVotes.clear();
    rec.lastFakeArtistId = null;
    rec.usedWords = [];

    if (playAgain && connected.length >= 3) {
      this.internalStartRound(rec, 1);
    } else {
      rec.room.phase = 'lobby';
      rec.room.currentRound = 0;
      rec.room.activeCategory = null;
      rec.room.turnOrder = [];
      rec.room.currentTurnIndex = 0;
      rec.room.readyForDrawIds = [];
      rec.room.votedPlayerIds = [];
      rec.room.phaseEndsAt = null;
      rec.room.caughtFakeArtist = null;
      rec.room.accusedPlayerId = null;
      rec.room.fakeArtistGuess = null;
      rec.room.fakeArtistGuessedCorrectly = null;
      rec.room.revealedFakeArtistId = null;
      rec.room.revealedWord = null;
      rec.room.roundVotesReveal = null;
      rec.room.roundScoreDeltas = null;
    }
  }
}
