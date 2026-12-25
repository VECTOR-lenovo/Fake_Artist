import { describe, expect, it } from 'vitest';
import { normalizeSecretWord, pickSecretWord, WORD_BANK } from '../data/words';
import { formatRpcError } from './multiplayerClient';
import { mapDbPlayer, mapDbRoom, mapDbStroke } from './supabaseMappers';

describe('Supabase DB Mappers & Word Helpers', () => {
  it('maps snake_case PostgreSQL room and player records into camelCase state', () => {
    const room = mapDbRoom({
      id: 'r1',
      code: 'AB23CD',
      host_player_id: 'p1',
      phase: 'drawing',
      max_players: 8,
      turn_duration_sec: 45,
      voting_duration_sec: 60,
      total_rounds: 4,
      category: 'Movies',
      active_category: 'Movies',
      current_round: 2,
      turn_order: ['p1', 'p2', 'p3'],
      current_turn_index: 1,
      ready_for_draw_ids: ['p1', 'p2'],
      voted_player_ids: [],
      phase_started_at: '2026-12-25T12:00:00Z',
      phase_ends_at: '2026-12-25T12:00:45Z',
      caught_fake_artist: null,
      revealed_word: null,
    });

    expect(room.code).toBe('AB23CD');
    expect(room.maxPlayers).toBe(8);
    expect(room.currentTurnIndex).toBe(1);
    expect(room.turnOrder).toEqual(['p1', 'p2', 'p3']);

    const player = mapDbPlayer({
      id: 'p1',
      room_id: 'r1',
      nickname: 'Monet',
      avatar_id: 'beret',
      color: '#8B5CF6',
      score: 7,
      is_host: true,
      is_ready: true,
      is_connected: true,
      rounds_as_fake: 1,
      correct_votes: 2,
      escaped_count: 1,
    });

    expect(player.isHost).toBe(true);
    expect(player.score).toBe(7);
    expect(player.correctVotes).toBe(2);

    const stroke = mapDbStroke({
      id: 's1',
      room_id: 'r1',
      round_number: 2,
      player_id: 'p1',
      turn_index: 0,
      tool: 'pencil',
      color: '#F43F5E',
      size: 13,
      points: [{ x: 0.25, y: 0.75 }],
    });

    expect(stroke.points).toEqual([{ x: 0.25, y: 0.75 }]);
  });

  it('normalizes secret word guesses and strips RPC error codes cleanly', () => {
    expect(normalizeSecretWord('  Eiffel-Tower! ')).toBe('eiffel tower');
    expect(formatRpcError('ROOM_FULL: This room is full (4/4 players).')).toBe(
      'This room is full (4/4 players).'
    );
  });

  it('picks non-repeating words from the built-in 500-word bank with zero duplicates', () => {
    const allWords = Object.values(WORD_BANK).flat();
    expect(allWords).toHaveLength(500);
    expect(new Set(allWords.map((w) => w.toLowerCase())).size).toBe(500);

    const picked = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const { word } = pickSecretWord('Objects', Array.from(picked));
      expect(picked.has(word)).toBe(false);
      picked.add(word);
    }
  });
});
