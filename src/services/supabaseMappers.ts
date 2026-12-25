import type {
  ChatMessage,
  DrawingStroke,
  PlayerState,
  RoomPhase,
  RoomState,
  RoundScoreDelta,
  VoteRevealEntry,
  WordCategory,
} from '../types/game';

export function mapDbRoom(row: Record<string, unknown>): RoomState {
  return {
    id: String(row.id),
    code: String(row.code),
    hostPlayerId: row.host_player_id ? String(row.host_player_id) : null,
    phase: (row.phase as RoomPhase) || 'lobby',
    maxPlayers: Number(row.max_players ?? 6),
    turnDurationSec: Number(row.turn_duration_sec ?? 30),
    votingDurationSec: Number(row.voting_duration_sec ?? 45),
    totalRounds: Number(row.total_rounds ?? 3),
    category: (row.category as WordCategory) || 'Random',
    activeCategory: row.active_category
      ? (String(row.active_category) as Exclude<WordCategory, 'Random'>)
      : null,
    currentRound: Number(row.current_round ?? 0),
    turnOrder: Array.isArray(row.turn_order) ? row.turn_order.map(String) : [],
    currentTurnIndex: Number(row.current_turn_index ?? 0),
    readyForDrawIds: Array.isArray(row.ready_for_draw_ids)
      ? row.ready_for_draw_ids.map(String)
      : [],
    votedPlayerIds: Array.isArray(row.voted_player_ids)
      ? row.voted_player_ids.map(String)
      : [],
    phaseStartedAt: String(row.phase_started_at ?? new Date().toISOString()),
    phaseEndsAt: row.phase_ends_at ? String(row.phase_ends_at) : null,
    caughtFakeArtist:
      typeof row.caught_fake_artist === 'boolean' ? row.caught_fake_artist : null,
    accusedPlayerId: row.accused_player_id ? String(row.accused_player_id) : null,
    fakeArtistGuess:
      row.fake_artist_guess !== null && row.fake_artist_guess !== undefined
        ? String(row.fake_artist_guess)
        : null,
    fakeArtistGuessedCorrectly:
      typeof row.fake_artist_guessed_correctly === 'boolean'
        ? row.fake_artist_guessed_correctly
        : null,
    revealedFakeArtistId: row.revealed_fake_artist_id
      ? String(row.revealed_fake_artist_id)
      : null,
    revealedWord: row.revealed_word ? String(row.revealed_word) : null,
    roundVotesReveal: Array.isArray(row.round_votes_reveal)
      ? (row.round_votes_reveal as VoteRevealEntry[])
      : null,
    roundScoreDeltas:
      row.round_score_deltas && typeof row.round_score_deltas === 'object'
        ? (row.round_score_deltas as Record<string, RoundScoreDelta>)
        : null,
  };
}

export function mapDbPlayer(row: Record<string, unknown>): PlayerState {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    nickname: String(row.nickname),
    avatarId: String(row.avatar_id || 'beret'),
    color: String(row.color || '#8B5CF6'),
    score: Number(row.score ?? 0),
    isHost: Boolean(row.is_host),
    isReady: Boolean(row.is_ready),
    isConnected: Boolean(row.is_connected ?? true),
    roundsAsFake: Number(row.rounds_as_fake ?? 0),
    correctVotes: Number(row.correct_votes ?? 0),
    escapedCount: Number(row.escaped_count ?? 0),
    joinedAt: String(row.joined_at ?? new Date().toISOString()),
  };
}

export function mapDbStroke(row: Record<string, unknown>): DrawingStroke {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    roundNumber: Number(row.round_number ?? 1),
    playerId: String(row.player_id),
    turnIndex: Number(row.turn_index ?? 0),
    tool: row.tool === 'eraser' ? 'eraser' : 'pencil',
    color: String(row.color || '#F8FAFC'),
    size: Number(row.size ?? 7),
    points: Array.isArray(row.points)
      ? row.points.map((p: { x: number; y: number }) => ({
          x: Number(p.x),
          y: Number(p.y),
        }))
      : [],
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapDbChatMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    roundNumber: Number(row.round_number ?? 0),
    playerId: String(row.player_id),
    nickname: String(row.nickname || 'Artist'),
    text: String(row.text || ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}
