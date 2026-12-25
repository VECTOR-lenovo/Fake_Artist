import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  clearActiveSession,
  loadActiveSession,
  loadPlayerProfile,
  saveActiveSession,
  savePlayerProfile,
} from './lib/sessionStorage';
import { soundEngine } from './lib/sound';
import { multiplayerService } from './services/multiplayerClient';
import type {
  ConnectionState,
  DrawingTool,
  LiveStrokeBroadcast,
  PlayerSecretRole,
  PlayerSession,
  RoomSettings,
  RoomSnapshot,
  StrokePoint,
} from './types/game';
import { CreateRoomScreen } from './components/screens/CreateRoomScreen';
import { DrawingScreen } from './components/screens/DrawingScreen';
import { FakeGuessScreen } from './components/screens/FakeGuessScreen';
import { FinalScoreboardScreen } from './components/screens/FinalScoreboardScreen';
import { JoinRoomScreen } from './components/screens/JoinRoomScreen';
import { LandingScreen } from './components/screens/LandingScreen';
import { LobbyScreen } from './components/screens/LobbyScreen';
import { RoundResultsScreen } from './components/screens/RoundResultsScreen';
import { SecretWordScreen } from './components/screens/SecretWordScreen';
import { VotingScreen } from './components/screens/VotingScreen';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastContainer, type ToastItem } from './components/ui/ToastContainer';
import { TopBar } from './components/ui/TopBar';

type EntryView = 'landing' | 'create' | 'join';

export function App() {
  const initialInviteCode = (() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').trim().toUpperCase();
  })();

  const [profile, setProfile] = useState(() => loadPlayerProfile());
  const [entryView, setEntryView] = useState<EntryView>(() =>
    initialInviteCode ? 'join' : 'landing'
  );
  const [inviteCode, setInviteCode] = useState(initialInviteCode);

  const [session, setSession] = useState<PlayerSession | null>(() => loadActiveSession());
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [secretRole, setSecretRole] = useState<PlayerSecretRole | null>(null);
  const [livePeers, setLivePeers] = useState<Map<string, LiveStrokeBroadcast>>(
    () => new Map()
  );
  const [connectionState, setConnectionState] = useState<ConnectionState>('connected');
  const [restoringSession, setRestoringSession] = useState<boolean>(() =>
    Boolean(loadActiveSession())
  );

  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const sendLiveStrokeRef = useRef<((s: LiveStrokeBroadcast) => void) | null>(null);
  const prevPlayerCountRef = useRef<number>(0);

  const notify = useCallback(
    (message: string, type: 'info' | 'success' | 'error' = 'info') => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetToHome = useCallback((nextView: EntryView = 'landing') => {
    clearActiveSession();
    setSession(null);
    setSnapshot(null);
    setSecretRole(null);
    setLivePeers(new Map());
    setRestoringSession(false);
    setEntryView(nextView);
    if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Connect / reconnect subscription whenever session is active
  useEffect(() => {
    if (!session) {
      setRestoringSession(false);
      return;
    }

    let cancelled = false;

    const boot = async () => {
      try {
        await multiplayerService.reconnectPlayer(session);
        const snap = await multiplayerService.fetchSnapshot(session.roomId);
        if (cancelled) return;
        prevPlayerCountRef.current = snap.players.length;
        setSnapshot(snap);
      } catch {
        if (!cancelled) {
          resetToHome(inviteCode ? 'join' : 'landing');
          notify('Your previous room session has ended.', 'info');
        }
        return;
      } finally {
        if (!cancelled) setRestoringSession(false);
      }
    };

    boot();

    const sub = multiplayerService.subscribeToRoom(session, {
      onSnapshot: (nextSnap) => {
        if (cancelled) return;
        if (
          prevPlayerCountRef.current > 0 &&
          nextSnap.players.length > prevPlayerCountRef.current &&
          nextSnap.room.phase === 'lobby'
        ) {
          soundEngine.playPlayerJoin();
        }
        prevPlayerCountRef.current = nextSnap.players.length;
        setSnapshot(nextSnap);
      },
      onLiveStroke: (stroke) => {
        if (cancelled) return;
        setLivePeers((prev) => {
          const next = new Map(prev);
          if (stroke.isComplete) {
            next.delete(stroke.playerId);
          } else {
            next.set(stroke.playerId, stroke);
          }
          return next;
        });
      },
      onConnectionChange: (state) => {
        if (!cancelled) setConnectionState(state);
      },
      onKickedOrMissing: () => {
        if (!cancelled) {
          resetToHome('landing');
          notify('You were removed from the room.', 'info');
        }
      },
    });

    sendLiveStrokeRef.current = sub.sendLiveStroke;

    return () => {
      cancelled = true;
      sendLiveStrokeRef.current = null;
      sub.unsubscribe();
    };
  }, [session, inviteCode, notify, resetToHome]);

  // Fetch private role securely from server whenever round or phase requires it
  const currentRound = snapshot?.room.currentRound ?? 0;
  const currentPhase = snapshot?.room.phase ?? 'lobby';

  useEffect(() => {
    if (!session || currentRound <= 0) {
      setSecretRole(null);
      return;
    }
    if (currentPhase === 'lobby') {
      setSecretRole(null);
      return;
    }
    if (secretRole && secretRole.roundNumber === currentRound) {
      return;
    }

    let cancelled = false;
    multiplayerService
      .getMyRole(session)
      .then((role) => {
        if (!cancelled) setSecretRole(role);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [session, currentRound, currentPhase, secretRole]);

  // Clear live peer stroke previews on turn/phase change
  const currentTurnIdx = snapshot?.room.currentTurnIndex ?? 0;
  useEffect(() => {
    setLivePeers(new Map());
  }, [currentPhase, currentTurnIdx, currentRound]);

  const handleCreateRoom = async (params: {
    nickname: string;
    avatarId: string;
    settings: RoomSettings;
  }) => {
    setFormError(null);
    setIsSubmittingForm(true);
    try {
      savePlayerProfile({ nickname: params.nickname, avatarId: params.avatarId });
      setProfile({ nickname: params.nickname, avatarId: params.avatarId });
      const newSession = await multiplayerService.createRoom(params);
      saveActiveSession(newSession);
      setSession(newSession);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleJoinRoom = async (params: {
    roomCode: string;
    nickname: string;
    avatarId: string;
  }) => {
    setFormError(null);
    setIsSubmittingForm(true);
    try {
      savePlayerProfile({ nickname: params.nickname, avatarId: params.avatarId });
      setProfile({ nickname: params.nickname, avatarId: params.avatarId });
      const newSession = await multiplayerService.joinRoom(params);
      saveActiveSession(newSession);
      setInviteCode('');
      if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      setSession(newSession);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const executeLeaveRoom = async () => {
    setConfirmLeaveOpen(false);
    const active = session;
    resetToHome('landing');
    if (active) {
      try {
        await multiplayerService.removePlayer(active, active.playerId);
      } catch {
        // Ignore cleanup errors
      }
    }
  };

  const handleLeaveRequest = () => {
    if (snapshot && snapshot.room.phase !== 'lobby') {
      setConfirmLeaveOpen(true);
    } else {
      executeLeaveRoom();
    }
  };

  const handleTimerExpire = useCallback(() => {
    if (!session) return;
    multiplayerService.syncTimer(session).catch(() => {});
  }, [session]);

  const handleCommitStroke = useCallback(
    async (stroke: {
      tool: DrawingTool;
      color: string;
      size: number;
      points: StrokePoint[];
    }) => {
      if (!session) return;
      try {
        await multiplayerService.submitStroke(session, stroke);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not save stroke.', 'error');
      }
    },
    [session, notify]
  );

  const handleBroadcastLiveStroke = useCallback((stroke: LiveStrokeBroadcast) => {
    sendLiveStrokeRef.current?.(stroke);
  }, []);

  return (
    <div className="min-h-dvh bg-studio-grid text-slate-100">
      <TopBar
        roomCode={snapshot?.room.code ?? null}
        connectionState={connectionState}
        onLeaveClick={session ? handleLeaveRequest : undefined}
        onLogoClick={() => {
          if (session) {
            handleLeaveRequest();
          } else {
            setFormError(null);
            setEntryView('landing');
          }
        }}
      />

      <main>
        {restoringSession ? (
          <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
            <div className="h-11 w-11 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
            <p className="mt-4 font-display text-base font-semibold text-slate-200">
              Reconnecting to your studio room...
            </p>
          </div>
        ) : !session || !snapshot ? (
          <AnimatePresence mode="wait">
            {entryView === 'landing' && (
              <motion.div
                key="landing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <LandingScreen
                  onCreateRoom={() => {
                    setFormError(null);
                    setEntryView('create');
                  }}
                  onJoinRoom={() => {
                    setFormError(null);
                    setEntryView('join');
                  }}
                />
              </motion.div>
            )}

            {entryView === 'create' && (
              <motion.div
                key="create"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <CreateRoomScreen
                  initialNickname={profile.nickname}
                  initialAvatarId={profile.avatarId}
                  isSubmitting={isSubmittingForm}
                  error={formError}
                  onBack={() => {
                    setFormError(null);
                    setEntryView('landing');
                  }}
                  onSubmit={handleCreateRoom}
                />
              </motion.div>
            )}

            {entryView === 'join' && (
              <motion.div
                key="join"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <JoinRoomScreen
                  initialNickname={profile.nickname}
                  initialAvatarId={profile.avatarId}
                  initialRoomCode={inviteCode}
                  isSubmitting={isSubmittingForm}
                  error={formError}
                  onBack={() => {
                    setFormError(null);
                    setEntryView('landing');
                  }}
                  onSubmit={handleJoinRoom}
                />
              </motion.div>
            )}
          </AnimatePresence>
        ) : (
          <AnimatePresence mode="wait">
            {snapshot.room.phase === 'lobby' && (
              <motion.div
                key="phase-lobby"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <LobbyScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  currentPlayerId={session.playerId}
                  onUpdateSettings={(s) =>
                    multiplayerService
                      .updateSettings(session, s)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onToggleReady={() =>
                    multiplayerService
                      .toggleReady(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onKickPlayer={(targetId) =>
                    multiplayerService
                      .removePlayer(session, targetId)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onLeaveRoom={executeLeaveRoom}
                  onStartGame={() =>
                    multiplayerService
                      .startGame(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onNotify={notify}
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'role_reveal' && (
              <motion.div
                key={`phase-role-${snapshot.room.currentRound}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <SecretWordScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  currentPlayerId={session.playerId}
                  secretRole={secretRole}
                  onAckReady={() =>
                    multiplayerService
                      .ackRoleReveal(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onTimerExpire={handleTimerExpire}
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'drawing' && (
              <motion.div
                key={`phase-drawing-${snapshot.room.currentRound}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <DrawingScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  strokes={snapshot.strokes}
                  livePeers={livePeers}
                  currentPlayerId={session.playerId}
                  secretRole={secretRole}
                  onCommitStroke={handleCommitStroke}
                  onBroadcastLiveStroke={handleBroadcastLiveStroke}
                  onUndoStroke={() =>
                    multiplayerService
                      .undoStroke(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onClearTurnStrokes={() =>
                    multiplayerService
                      .clearTurnStrokes(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onFinishTurn={() =>
                    multiplayerService
                      .finishTurn(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onTimerExpire={handleTimerExpire}
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'voting' && (
              <motion.div
                key={`phase-voting-${snapshot.room.currentRound}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <VotingScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  strokes={snapshot.strokes}
                  messages={snapshot.messages}
                  currentPlayerId={session.playerId}
                  onCastVote={async (accusedId) => {
                    try {
                      await multiplayerService.castVote(session, accusedId);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : 'Vote failed.', 'error');
                    }
                  }}
                  onSendChat={async (text) => {
                    try {
                      await multiplayerService.sendChat(session, text);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : 'Message failed.', 'error');
                    }
                  }}
                  onTimerExpire={handleTimerExpire}
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'fake_guess' && (
              <motion.div
                key={`phase-guess-${snapshot.room.currentRound}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <FakeGuessScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  strokes={snapshot.strokes}
                  currentPlayerId={session.playerId}
                  onSubmitGuess={async (guess) => {
                    try {
                      await multiplayerService.submitFakeGuess(session, guess);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : 'Guess failed.', 'error');
                    }
                  }}
                  onTimerExpire={handleTimerExpire}
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'results' && (
              <motion.div
                key={`phase-results-${snapshot.room.currentRound}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <RoundResultsScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  strokes={snapshot.strokes}
                  currentPlayerId={session.playerId}
                  onNextRound={() =>
                    multiplayerService
                      .nextRound(session)
                      .catch((e) => notify(e.message, 'error'))
                  }
                />
              </motion.div>
            )}

            {snapshot.room.phase === 'game_over' && (
              <motion.div
                key="phase-gameover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <FinalScoreboardScreen
                  room={snapshot.room}
                  players={snapshot.players}
                  currentPlayerId={session.playerId}
                  onPlayAgain={() =>
                    multiplayerService
                      .returnToLobby(session, true)
                      .catch((e) => notify(e.message, 'error'))
                  }
                  onReturnToLobby={() =>
                    multiplayerService
                      .returnToLobby(session, false)
                      .catch((e) => notify(e.message, 'error'))
                  }
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      <ConfirmDialog
        open={confirmLeaveOpen}
        title="Leave Active Game?"
        description="A match is currently in progress. If you leave now, your artist slot will be removed from this round."
        confirmLabel="Leave Game"
        onConfirm={executeLeaveRoom}
        onCancel={() => setConfirmLeaveOpen(false)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
