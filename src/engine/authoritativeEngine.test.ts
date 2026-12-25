import { describe, expect, it } from 'vitest';
import { AuthoritativeGameEngine } from './authoritativeEngine';

describe('AuthoritativeGameEngine — Multiplayer Game Rules & Security', () => {
  function setupThreePlayerRoom(overrides?: {
    maxPlayers?: number;
    totalRounds?: number;
    turnDurationSec?: number;
    votingDurationSec?: number;
    nowRef?: { now: number };
  }) {
    const clock = overrides?.nowRef ?? { now: 1_700_000_000_000 };
    const engine = new AuthoritativeGameEngine({
      nowFn: () => clock.now,
    });

    const host = engine.createRoom({
      nickname: 'Alice',
      avatarId: 'beret',
      settings: {
        maxPlayers: overrides?.maxPlayers ?? 4,
        totalRounds: overrides?.totalRounds ?? 2,
        turnDurationSec: overrides?.turnDurationSec ?? 20,
        votingDurationSec: overrides?.votingDurationSec ?? 30,
        category: 'Animals',
      },
    });

    const bob = engine.joinRoom({
      roomCode: host.roomCode,
      nickname: 'Bob',
      avatarId: 'mask',
    });

    const charlie = engine.joinRoom({
      roomCode: host.roomCode,
      nickname: 'Charlie',
      avatarId: 'monocle',
    });

    return { engine, clock, host, bob, charlie };
  }

  it('creates a room with a unique 6-character code and rejects invalid codes', () => {
    const { engine, host } = setupThreePlayerRoom();
    expect(host.roomCode).toMatch(/^[A-Z0-9]{6}$/);

    expect(() =>
      engine.joinRoom({
        roomCode: 'ZZZZ99',
        nickname: 'Intruder',
        avatarId: 'cat',
      })
    ).toThrow(/ROOM_NOT_FOUND/);
  });

  it('enforces the configured maximum player limit', () => {
    const { engine, host } = setupThreePlayerRoom({ maxPlayers: 3 });

    expect(() =>
      engine.joinRoom({
        roomCode: host.roomCode,
        nickname: 'Fourth',
        avatarId: 'cyber',
      })
    ).toThrow(/ROOM_FULL/);
  });

  it('sanitizes player nicknames against HTML injection', () => {
    const engine = new AuthoritativeGameEngine();
    const res = engine.createRoom({
      nickname: '<script>Ace</script>',
      avatarId: 'beret',
    });
    const snap = engine.getPublicSnapshot(res.roomId);
    expect(snap.players[0].nickname).not.toContain('<');
    expect(snap.players[0].nickname).not.toContain('>');
  });

  it('assigns exactly one Fake Artist and keeps secret word completely out of public snapshots and Fake Artist role payload', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom();
    engine.startGame(host.roomId, host.playerId, host.playerToken);

    const publicSnap = engine.getPublicSnapshot(host.roomId);
    expect(publicSnap.room.phase).toBe('role_reveal');
    expect(publicSnap.room.revealedWord).toBeNull();
    expect(publicSnap.room.revealedFakeArtistId).toBeNull();
    // Ensure roundsAsFake is NOT incremented prematurely during role_reveal (no side-channel leak!)
    expect(publicSnap.players.every((p) => p.roundsAsFake === 0)).toBe(true);

    const sessions = [host, bob, charlie];
    const roles = sessions.map((s) =>
      engine.getMyRole(s.roomId, s.playerId, s.playerToken)
    );

    const fakes = roles.filter((r) => r.isFakeArtist);
    const reals = roles.filter((r) => !r.isFakeArtist);

    expect(fakes).toHaveLength(1);
    expect(reals).toHaveLength(2);
    expect(fakes[0].secretWord).toBeNull();
    expect(reals[0].secretWord).toBeTruthy();
    expect(reals[0].secretWord).toBe(reals[1].secretWord);

    // Reject unauthorized token attempts
    expect(() =>
      engine.getMyRole(host.roomId, host.playerId, 'bad-token')
    ).toThrow(/UNAUTHORIZED/);
  });

  it('avoids selecting the same Fake Artist twice in a row across rounds', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom({ totalRounds: 4 });
    const sessions = [host, bob, charlie];
    engine.startGame(host.roomId, host.playerId, host.playerToken);

    let prevFakeId: string | null = null;

    for (let round = 1; round <= 4; round++) {
      for (const s of sessions) {
        engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken);
      }

      const roles = new Map(
        sessions.map((s) => [
          s.playerId,
          engine.getMyRole(s.roomId, s.playerId, s.playerToken),
        ])
      );
      const fakeSession = sessions.find((s) => roles.get(s.playerId)?.isFakeArtist)!;

      if (prevFakeId !== null) {
        expect(fakeSession.playerId).not.toBe(prevFakeId);
      }
      prevFakeId = fakeSession.playerId;

      // Complete all drawing turns
      const snapDraw = engine.getPublicSnapshot(host.roomId);
      for (const pid of snapDraw.room.turnOrder) {
        const drawer = sessions.find((s) => s.playerId === pid)!;
        engine.finishTurn(drawer.roomId, drawer.playerId, drawer.playerToken);
      }

      // Vote out an innocent player so round finishes immediately
      const innocent = sessions.find((s) => s.playerId !== fakeSession.playerId)!;
      const third = sessions.find(
        (s) => s.playerId !== fakeSession.playerId && s.playerId !== innocent.playerId
      )!;
      engine.castVote(fakeSession.roomId, fakeSession.playerId, fakeSession.playerToken, innocent.playerId);
      engine.castVote(third.roomId, third.playerId, third.playerToken, innocent.playerId);
      engine.castVote(innocent.roomId, innocent.playerId, innocent.playerToken, third.playerId);

      if (round < 4) {
        engine.nextRound(host.roomId, host.playerId, host.playerToken);
      }
    }
  });

  it('enforces drawing turns strictly and scopes undo/clear to current player turn only', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom();
    const sessions = [host, bob, charlie];
    engine.startGame(host.roomId, host.playerId, host.playerToken);
    sessions.forEach((s) => engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken));

    const snap = engine.getPublicSnapshot(host.roomId);
    expect(snap.room.phase).toBe('drawing');

    const firstId = snap.room.turnOrder[0];
    const secondId = snap.room.turnOrder[1];
    const first = sessions.find((s) => s.playerId === firstId)!;
    const second = sessions.find((s) => s.playerId === secondId)!;

    // Second player cannot draw during first player's turn
    expect(() =>
      engine.submitStroke({
        roomId: second.roomId,
        playerId: second.playerId,
        playerToken: second.playerToken,
        tool: 'pencil',
        color: '#FFFFFF',
        size: 6,
        points: [{ x: 0.2, y: 0.2 }],
      })
    ).toThrow(/OUT_OF_TURN/);

    // First player submits 2 strokes, undoes 1, leaving 1
    engine.submitStroke({
      roomId: first.roomId,
      playerId: first.playerId,
      playerToken: first.playerToken,
      tool: 'pencil',
      color: '#FFFFFF',
      size: 6,
      points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }],
    });
    engine.submitStroke({
      roomId: first.roomId,
      playerId: first.playerId,
      playerToken: first.playerToken,
      tool: 'pencil',
      color: '#F43F5E',
      size: 6,
      points: [{ x: 0.3, y: 0.3 }],
    });

    engine.undoStroke(first.roomId, first.playerId, first.playerToken);
    expect(engine.getPublicSnapshot(host.roomId).strokes).toHaveLength(1);

    engine.finishTurn(first.roomId, first.playerId, first.playerToken);

    // Second player draws and clears their turn — first player's stroke MUST survive!
    engine.submitStroke({
      roomId: second.roomId,
      playerId: second.playerId,
      playerToken: second.playerToken,
      tool: 'pencil',
      color: '#10B981',
      size: 8,
      points: [{ x: 0.5, y: 0.5 }],
    });
    expect(engine.getPublicSnapshot(host.roomId).strokes).toHaveLength(2);

    engine.clearTurnStrokes(second.roomId, second.playerId, second.playerToken);
    const afterClear = engine.getPublicSnapshot(host.roomId).strokes;
    expect(afterClear).toHaveLength(1);
    expect(afterClear[0].playerId).toBe(first.playerId);
  });

  it('prevents self-votes and duplicate votes, hides votes until completion, and awards +2 to correct voters and +3 on correct final guess', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom();
    const sessions = [host, bob, charlie];
    engine.startGame(host.roomId, host.playerId, host.playerToken);
    sessions.forEach((s) => engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken));

    const drawSnap = engine.getPublicSnapshot(host.roomId);
    for (const pid of drawSnap.room.turnOrder) {
      const s = sessions.find((x) => x.playerId === pid)!;
      engine.finishTurn(s.roomId, s.playerId, s.playerToken);
    }

    const roles = new Map(
      sessions.map((s) => [
        s.playerId,
        engine.getMyRole(s.roomId, s.playerId, s.playerToken),
      ])
    );
    const fake = sessions.find((s) => roles.get(s.playerId)?.isFakeArtist)!;
    const reals = sessions.filter((s) => !roles.get(s.playerId)?.isFakeArtist);
    const secretWord = roles.get(reals[0].playerId)!.secretWord!;

    // Cannot vote for self
    expect(() =>
      engine.castVote(reals[0].roomId, reals[0].playerId, reals[0].playerToken, reals[0].playerId)
    ).toThrow(/SELF_VOTE_FORBIDDEN/);

    // First real artist votes for Fake Artist
    engine.castVote(reals[0].roomId, reals[0].playerId, reals[0].playerToken, fake.playerId);

    // Duplicate vote rejected
    expect(() =>
      engine.castVote(reals[0].roomId, reals[0].playerId, reals[0].playerToken, reals[1].playerId)
    ).toThrow(/ALREADY_VOTED/);

    // While voting is still open, vote targets are completely hidden!
    const midVoteSnap = engine.getPublicSnapshot(host.roomId);
    expect(midVoteSnap.room.roundVotesReveal).toBeNull();
    expect(midVoteSnap.room.votedPlayerIds).toEqual([reals[0].playerId]);

    // Remaining votes cast -> Fake Artist caught!
    engine.castVote(reals[1].roomId, reals[1].playerId, reals[1].playerToken, fake.playerId);
    engine.castVote(fake.roomId, fake.playerId, fake.playerToken, reals[0].playerId);

    const guessPhaseSnap = engine.getPublicSnapshot(host.roomId);
    expect(guessPhaseSnap.room.phase).toBe('fake_guess');
    expect(guessPhaseSnap.room.caughtFakeArtist).toBe(true);
    expect(guessPhaseSnap.room.revealedWord).toBeNull(); // Still hidden during final guess!

    // Real artist cannot submit the Fake Artist's guess
    expect(() =>
      engine.submitFakeGuess(reals[0].roomId, reals[0].playerId, reals[0].playerToken, secretWord)
    ).toThrow(/FORBIDDEN/);

    // Fake Artist guesses correctly (case-insensitive)
    const guessRes = engine.submitFakeGuess(
      fake.roomId,
      fake.playerId,
      fake.playerToken,
      `  ${secretWord.toUpperCase()} `
    );
    expect(guessRes.correct).toBe(true);

    const resultsSnap = engine.getPublicSnapshot(host.roomId);
    expect(resultsSnap.room.phase).toBe('results');
    expect(resultsSnap.room.revealedWord).toBe(secretWord);

    const pFake = resultsSnap.players.find((p) => p.id === fake.playerId)!;
    const pReal0 = resultsSnap.players.find((p) => p.id === reals[0].playerId)!;
    const pReal1 = resultsSnap.players.find((p) => p.id === reals[1].playerId)!;

    expect(pFake.score).toBe(3);
    expect(pReal0.score).toBe(2);
    expect(pReal1.score).toBe(2);
  });

  it('awards +5 points when Fake Artist escapes with zero votes and +3 when surviving wrong accusation', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom({ totalRounds: 2 });
    const sessions = [host, bob, charlie];
    engine.startGame(host.roomId, host.playerId, host.playerToken);

    // Round 1: Flawless Escape (+5)
    sessions.forEach((s) => engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken));
    for (const pid of engine.getPublicSnapshot(host.roomId).room.turnOrder) {
      const s = sessions.find((x) => x.playerId === pid)!;
      engine.finishTurn(s.roomId, s.playerId, s.playerToken);
    }

    let roles = new Map(
      sessions.map((s) => [s.playerId, engine.getMyRole(s.roomId, s.playerId, s.playerToken)])
    );
    let fake = sessions.find((s) => roles.get(s.playerId)?.isFakeArtist)!;
    let reals = sessions.filter((s) => !roles.get(s.playerId)?.isFakeArtist);

    // Nobody votes for Fake Artist -> 0 votes on Fake Artist -> +5 pts
    engine.castVote(reals[0].roomId, reals[0].playerId, reals[0].playerToken, reals[1].playerId);
    engine.castVote(reals[1].roomId, reals[1].playerId, reals[1].playerToken, reals[0].playerId);
    engine.castVote(fake.roomId, fake.playerId, fake.playerToken, reals[0].playerId);

    let resSnap = engine.getPublicSnapshot(host.roomId);
    expect(resSnap.room.phase).toBe('results');
    expect(resSnap.players.find((p) => p.id === fake.playerId)!.score).toBe(5);

    // Round 2: Wrong Accusation Survival (+3 for Fake Artist, +2 for the one accurate detective)
    engine.nextRound(host.roomId, host.playerId, host.playerToken);
    sessions.forEach((s) => engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken));
    for (const pid of engine.getPublicSnapshot(host.roomId).room.turnOrder) {
      const s = sessions.find((x) => x.playerId === pid)!;
      engine.finishTurn(s.roomId, s.playerId, s.playerToken);
    }

    roles = new Map(
      sessions.map((s) => [s.playerId, engine.getMyRole(s.roomId, s.playerId, s.playerToken)])
    );
    fake = sessions.find((s) => roles.get(s.playerId)?.isFakeArtist)!;
    reals = sessions.filter((s) => !roles.get(s.playerId)?.isFakeArtist);

    const prevFakeScore = engine
      .getPublicSnapshot(host.roomId)
      .players.find((p) => p.id === fake.playerId)!.score;
    const prevReal0Score = engine
      .getPublicSnapshot(host.roomId)
      .players.find((p) => p.id === reals[0].playerId)!.score;

    // reals[0] votes Fake (+2), but reals[1] and Fake both vote reals[0] -> reals[0] wrongly accused!
    engine.castVote(reals[0].roomId, reals[0].playerId, reals[0].playerToken, fake.playerId);
    engine.castVote(reals[1].roomId, reals[1].playerId, reals[1].playerToken, reals[0].playerId);
    engine.castVote(fake.roomId, fake.playerId, fake.playerToken, reals[0].playerId);

    resSnap = engine.getPublicSnapshot(host.roomId);
    expect(resSnap.players.find((p) => p.id === fake.playerId)!.score).toBe(prevFakeScore + 3);
    expect(resSnap.players.find((p) => p.id === reals[0].playerId)!.score).toBe(
      prevReal0Score + 2
    );

    // Advance after final round -> game_over
    engine.nextRound(host.roomId, host.playerId, host.playerToken);
    expect(engine.getPublicSnapshot(host.roomId).room.phase).toBe('game_over');
  });

  it('migrates host on host disconnection and advances drawing turn if active player disconnects', () => {
    const { engine, host, bob, charlie } = setupThreePlayerRoom();
    const sessions = [host, bob, charlie];
    engine.startGame(host.roomId, host.playerId, host.playerToken);
    sessions.forEach((s) => engine.ackRoleReveal(s.roomId, s.playerId, s.playerToken));

    // Host disconnects abruptly
    engine.markPlayerDisconnected(host.roomId, host.playerId);
    const afterHostDisc = engine.getPublicSnapshot(host.roomId);
    expect(afterHostDisc.room.hostPlayerId).toBe(bob.playerId);
    expect(afterHostDisc.players.find((p) => p.id === bob.playerId)?.isHost).toBe(true);

    // Reconnect host as regular connected player, then disconnect whoever is currently drawing
    engine.reconnectPlayer(host.roomId, host.playerId, host.playerToken);
    const drawSnap = engine.getPublicSnapshot(host.roomId);
    const activeDrawerId = drawSnap.room.turnOrder[drawSnap.room.currentTurnIndex];
    const prevTurnIndex = drawSnap.room.currentTurnIndex;

    engine.markPlayerDisconnected(host.roomId, activeDrawerId);
    const afterDrawerDisc = engine.getPublicSnapshot(host.roomId);
    expect(
      afterDrawerDisc.room.currentTurnIndex > prevTurnIndex ||
        afterDrawerDisc.room.phase === 'voting'
    ).toBe(true);
  });
});
