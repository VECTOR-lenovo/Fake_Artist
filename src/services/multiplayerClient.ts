import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import {
  mapDbChatMessage,
  mapDbPlayer,
  mapDbRoom,
  mapDbStroke,
} from './supabaseMappers';
import type {
  ConnectionState,
  DrawingTool,
  LiveStrokeBroadcast,
  PlayerSecretRole,
  PlayerSession,
  RoomSettings,
  RoomSnapshot,
  StrokePoint,
} from '../types/game';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

const isPlaceholder =
  !SUPABASE_URL ||
  !SUPABASE_ANON_KEY ||
  SUPABASE_URL.includes('your-project-ref.supabase.co') ||
  SUPABASE_ANON_KEY.includes('your-public-anon');

export const IS_SUPABASE_CONFIGURED = !isPlaceholder && import.meta.env.MODE !== 'test';
export const IS_LOCAL_DEV_SERVER_AVAILABLE =
  import.meta.env.DEV || import.meta.env.MODE === 'test';

export type BackendMode = 'supabase' | 'local-dev-server' | 'unconfigured';

export function getBackendMode(): BackendMode {
  if (IS_SUPABASE_CONFIGURED) return 'supabase';
  if (IS_LOCAL_DEV_SERVER_AVAILABLE) return 'local-dev-server';
  return 'unconfigured';
}

let supabaseSingleton: SupabaseClient | null = null;
let anonAuthAttempted = false;

function getSupabase(): SupabaseClient {
  if (!supabaseSingleton) {
    supabaseSingleton = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      realtime: {
        params: {
          eventsPerSecond: 30,
        },
      },
    });
  }
  return supabaseSingleton;
}

async function ensureSupabaseAuthIfEnabled(sb: SupabaseClient): Promise<void> {
  if (anonAuthAttempted) return;
  anonAuthAttempted = true;
  try {
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      await sb.auth.signInAnonymously();
    }
  } catch {
    // Graceful no-op: SECURITY DEFINER player_credentials RPCs work without Anonymous Auth enabled too
  }
}

export function formatRpcError(rawMessage: string): string {
  const msg = rawMessage || 'Something went wrong.';
  const colonIdx = msg.indexOf(':');
  if (colonIdx > 0 && colonIdx < 28 && /^[A-Z_]+$/.test(msg.slice(0, colonIdx))) {
    return msg.slice(colonIdx + 1).trim();
  }
  return msg;
}

async function devRpc<T>(fn: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(`/__fa_api/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(formatRpcError(json.error || `Request failed (${res.status})`));
  }
  return json as T;
}

export interface RoomSubscriptionCallbacks {
  onSnapshot: (snapshot: RoomSnapshot) => void;
  onLiveStroke: (stroke: LiveStrokeBroadcast) => void;
  onConnectionChange: (state: ConnectionState) => void;
  onKickedOrMissing: () => void;
}

export class MultiplayerService {
  private clockOffsetMs = 0;

  private calibrateClock(serverNow?: string): void {
    if (!serverNow) return;
    const serverMs = new Date(serverNow).getTime();
    if (!Number.isNaN(serverMs)) {
      this.clockOffsetMs = serverMs - Date.now();
    }
  }

  public getSyncedNowMs(): number {
    return Date.now() + this.clockOffsetMs;
  }

  public async createRoom(params: {
    nickname: string;
    avatarId: string;
    settings: RoomSettings;
  }): Promise<PlayerSession> {
    const mode = getBackendMode();
    if (mode === 'unconfigured') {
      throw new Error(
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured on this deployment.'
      );
    }

    if (mode === 'supabase') {
      const sb = getSupabase();
      await ensureSupabaseAuthIfEnabled(sb);
      const { data, error } = await sb.rpc('fa_create_room', {
        p_nickname: params.nickname,
        p_avatar_id: params.avatarId,
        p_max_players: params.settings.maxPlayers,
        p_turn_duration: params.settings.turnDurationSec,
        p_voting_duration: params.settings.votingDurationSec,
        p_total_rounds: params.settings.totalRounds,
        p_category: params.settings.category,
      });
      if (error || !data) {
        throw new Error(formatRpcError(error?.message || 'Unable to create room.'));
      }
      this.calibrateClock(data.serverNow);
      return {
        roomId: data.roomId,
        roomCode: data.roomCode,
        playerId: data.playerId,
        playerToken: data.playerToken,
      };
    }

    const data = await devRpc<{
      roomId: string;
      roomCode: string;
      playerId: string;
      playerToken: string;
      serverNow: string;
    }>('create_room', params);
    this.calibrateClock(data.serverNow);
    return {
      roomId: data.roomId,
      roomCode: data.roomCode,
      playerId: data.playerId,
      playerToken: data.playerToken,
    };
  }

  public async joinRoom(params: {
    roomCode: string;
    nickname: string;
    avatarId: string;
  }): Promise<PlayerSession> {
    const mode = getBackendMode();
    if (mode === 'unconfigured') {
      throw new Error(
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured on this deployment.'
      );
    }

    if (mode === 'supabase') {
      const sb = getSupabase();
      await ensureSupabaseAuthIfEnabled(sb);
      const { data, error } = await sb.rpc('fa_join_room', {
        p_room_code: params.roomCode,
        p_nickname: params.nickname,
        p_avatar_id: params.avatarId,
      });
      if (error || !data) {
        throw new Error(formatRpcError(error?.message || 'Unable to join room.'));
      }
      this.calibrateClock(data.serverNow);
      return {
        roomId: data.roomId,
        roomCode: data.roomCode,
        playerId: data.playerId,
        playerToken: data.playerToken,
      };
    }

    const data = await devRpc<{
      roomId: string;
      roomCode: string;
      playerId: string;
      playerToken: string;
      serverNow: string;
    }>('join_room', params);
    this.calibrateClock(data.serverNow);
    return {
      roomId: data.roomId,
      roomCode: data.roomCode,
      playerId: data.playerId,
      playerToken: data.playerToken,
    };
  }

  public async fetchSnapshot(roomId: string): Promise<RoomSnapshot> {
    if (getBackendMode() === 'supabase') {
      const sb = getSupabase();
      const [roomRes, playersRes, strokesRes, chatRes] = await Promise.all([
        sb.from('rooms').select('*').eq('id', roomId).single(),
        sb.from('players').select('*').eq('room_id', roomId).order('joined_at', { ascending: true }),
        sb.from('strokes').select('*').eq('room_id', roomId).order('created_at', { ascending: true }),
        sb
          .from('chat_messages')
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: true })
          .limit(60),
      ]);

      if (roomRes.error || !roomRes.data) {
        throw new Error('Room not found.');
      }

      const room = mapDbRoom(roomRes.data as Record<string, unknown>);
      const players = (playersRes.data || []).map((r) =>
        mapDbPlayer(r as Record<string, unknown>)
      );
      const allStrokes = (strokesRes.data || []).map((r) =>
        mapDbStroke(r as Record<string, unknown>)
      );
      const strokes = allStrokes.filter(
        (s) => s.roundNumber === room.currentRound || room.currentRound === 0
      );
      const messages = (chatRes.data || []).map((r) =>
        mapDbChatMessage(r as Record<string, unknown>)
      );

      return { room, players, strokes, messages };
    }

    const res = await fetch(`/__fa_api/snapshot/${encodeURIComponent(roomId)}`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(formatRpcError(json.error || 'Room not found.'));
    }
    const snap = json as RoomSnapshot;
    this.calibrateClock(snap.serverNow);
    return snap;
  }

  public async reconnectPlayer(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const sb = getSupabase();
      const { data, error } = await sb.rpc('fa_reconnect_player', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    const data = await devRpc<{ serverNow?: string }>('reconnect_player', { ...session });
    this.calibrateClock(data.serverNow);
  }

  public async updateSettings(
    session: PlayerSession,
    settings: RoomSettings
  ): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_update_settings', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_max_players: settings.maxPlayers,
        p_turn_duration: settings.turnDurationSec,
        p_voting_duration: settings.votingDurationSec,
        p_total_rounds: settings.totalRounds,
        p_category: settings.category,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('update_settings', { ...session, settings });
  }

  public async toggleReady(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_toggle_ready', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('toggle_ready', { ...session });
  }

  public async removePlayer(
    session: PlayerSession,
    targetPlayerId: string
  ): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_remove_player', {
        p_room_id: session.roomId,
        p_actor_id: session.playerId,
        p_actor_token: session.playerToken,
        p_target_id: targetPlayerId,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('remove_player', {
      roomId: session.roomId,
      actorId: session.playerId,
      actorToken: session.playerToken,
      targetId: targetPlayerId,
    });
  }

  public async startGame(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_start_game', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('start_game', { ...session });
  }

  public async getMyRole(session: PlayerSession): Promise<PlayerSecretRole> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_get_my_role', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error || !data) {
        throw new Error(formatRpcError(error?.message || 'Unable to load secret role.'));
      }
      return data as PlayerSecretRole;
    }
    return devRpc<PlayerSecretRole>('get_my_role', { ...session });
  }

  public async ackRoleReveal(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_ack_role_reveal', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('ack_role_reveal', { ...session });
  }

  public async submitStroke(
    session: PlayerSession,
    stroke: {
      tool: DrawingTool;
      color: string;
      size: number;
      points: StrokePoint[];
    }
  ): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_submit_stroke', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_tool: stroke.tool,
        p_color: stroke.color,
        p_size: stroke.size,
        p_points: stroke.points,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('submit_stroke', { ...session, ...stroke });
  }

  public async undoStroke(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_undo_stroke', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('undo_stroke', { ...session });
  }

  public async clearTurnStrokes(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_clear_turn_strokes', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('clear_turn_strokes', { ...session });
  }

  public async finishTurn(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_finish_turn', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('finish_turn', { ...session });
  }

  public async sendChat(session: PlayerSession, text: string): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_send_chat', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_text: text,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('send_chat', { ...session, text });
  }

  public async castVote(session: PlayerSession, accusedId: string): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_cast_vote', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_accused_id: accusedId,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('cast_vote', { ...session, accusedId });
  }

  public async submitFakeGuess(session: PlayerSession, guess: string): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { error } = await getSupabase().rpc('fa_submit_fake_guess', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_guess: guess,
      });
      if (error) throw new Error(formatRpcError(error.message));
      return;
    }
    await devRpc('submit_fake_guess', { ...session, guess });
  }

  public async syncTimer(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_sync_timer', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (!error && data?.serverNow) {
        this.calibrateClock(data.serverNow);
      }
      return;
    }
    const out = await devRpc<{ serverNow?: string }>('sync_timer', { ...session });
    this.calibrateClock(out.serverNow);
  }

  public async nextRound(session: PlayerSession): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_next_round', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('next_round', { ...session });
  }

  public async returnToLobby(
    session: PlayerSession,
    playAgain: boolean
  ): Promise<void> {
    if (getBackendMode() === 'supabase') {
      const { data, error } = await getSupabase().rpc('fa_return_to_lobby', {
        p_room_id: session.roomId,
        p_player_id: session.playerId,
        p_player_token: session.playerToken,
        p_play_again: playAgain,
      });
      if (error) throw new Error(formatRpcError(error.message));
      this.calibrateClock(data?.serverNow);
      return;
    }
    await devRpc('return_to_lobby', { ...session, playAgain });
  }

  public subscribeToRoom(
    session: PlayerSession,
    callbacks: RoomSubscriptionCallbacks
  ): {
    sendLiveStroke: (stroke: LiveStrokeBroadcast) => void;
    unsubscribe: () => void;
  } {
    if (getBackendMode() === 'supabase') {
      return this.subscribeSupabase(session, callbacks);
    }
    return this.subscribeDevWebSocket(session, callbacks);
  }

  private subscribeSupabase(
    session: PlayerSession,
    callbacks: RoomSubscriptionCallbacks
  ): {
    sendLiveStroke: (stroke: LiveStrokeBroadcast) => void;
    unsubscribe: () => void;
  } {
    const sb = getSupabase();
    let disposed = false;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();

    const triggerRefresh = () => {
      if (disposed) return;
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        if (disposed) return;
        try {
          const snap = await this.fetchSnapshot(session.roomId);
          if (disposed) return;
          const stillPresent = snap.players.some((p) => p.id === session.playerId);
          if (!stillPresent) {
            callbacks.onKickedOrMissing();
            return;
          }
          callbacks.onSnapshot(snap);
        } catch {
          // Room may have been closed
        }
      }, 40);
    };

    const channel: RealtimeChannel = sb.channel(`room:${session.roomId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: session.playerId },
      },
    });

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${session.roomId}` },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
          filter: `room_id=eq.${session.roomId}`,
        },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'strokes',
          filter: `room_id=eq.${session.roomId}`,
        },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${session.roomId}`,
        },
        triggerRefresh
      )
      .on('broadcast', { event: 'live_stroke' }, ({ payload }) => {
        if (!disposed && payload) {
          callbacks.onLiveStroke(payload as LiveStrokeBroadcast);
        }
      })
      .on('presence', { event: 'join' }, ({ key }) => {
        const pending = disconnectTimers.get(key);
        if (pending) {
          clearTimeout(pending);
          disconnectTimers.delete(key);
        }
      })
      .on('presence', { event: 'leave' }, ({ key }) => {
        if (!key || key === session.playerId || disposed) return;
        const existing = disconnectTimers.get(key);
        if (existing) clearTimeout(existing);
        const t = setTimeout(async () => {
          disconnectTimers.delete(key);
          if (disposed) return;
          const state = channel.presenceState();
          if (!state[key] || state[key].length === 0) {
            try {
              await sb.rpc('fa_report_peer_disconnect', {
                p_room_id: session.roomId,
                p_reporter_id: session.playerId,
                p_reporter_token: session.playerToken,
                p_disconnected_id: key,
              });
            } catch {
              // Ignore if another peer already reported
            }
          }
        }, 3000);
        disconnectTimers.set(key, t);
      });

    callbacks.onConnectionChange('connecting');
    channel.subscribe(async (status) => {
      if (disposed) return;
      if (status === 'SUBSCRIBED') {
        callbacks.onConnectionChange('connected');
        await channel.track({
          playerId: session.playerId,
          onlineAt: new Date().toISOString(),
        });
        triggerRefresh();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        callbacks.onConnectionChange('reconnecting');
      } else if (status === 'CLOSED') {
        callbacks.onConnectionChange('offline');
      }
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !disposed) {
        this.reconnectPlayer(session).catch(() => {});
        triggerRefresh();
      }
    };
    window.addEventListener('visibilitychange', handleVisibility);

    return {
      sendLiveStroke: (stroke: LiveStrokeBroadcast) => {
        if (disposed) return;
        channel.send({
          type: 'broadcast',
          event: 'live_stroke',
          payload: stroke,
        });
      },
      unsubscribe: () => {
        disposed = true;
        window.removeEventListener('visibilitychange', handleVisibility);
        if (refreshTimer) clearTimeout(refreshTimer);
        for (const t of disconnectTimers.values()) clearTimeout(t);
        sb.removeChannel(channel);
      },
    };
  }

  private subscribeDevWebSocket(
    session: PlayerSession,
    callbacks: RoomSubscriptionCallbacks
  ): {
    sendLiveStroke: (stroke: LiveStrokeBroadcast) => void;
    unsubscribe: () => void;
  } {
    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      callbacks.onConnectionChange(ws ? 'reconnecting' : 'connecting');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${proto}//${window.location.host}/__fa_ws`);
      ws = socket;

      socket.onopen = () => {
        if (disposed) {
          socket.close();
          return;
        }
        callbacks.onConnectionChange('connected');
        socket.send(
          JSON.stringify({
            type: 'subscribe',
            roomId: session.roomId,
            playerId: session.playerId,
            playerToken: session.playerToken,
          })
        );
      };

      socket.onmessage = (ev) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type?: string;
            snapshot?: RoomSnapshot;
            stroke?: LiveStrokeBroadcast;
          };
          if (msg.type === 'snapshot' && msg.snapshot) {
            this.calibrateClock(msg.snapshot.serverNow);
            const stillInRoom = msg.snapshot.players.some(
              (p) => p.id === session.playerId
            );
            if (!stillInRoom) {
              callbacks.onKickedOrMissing();
              return;
            }
            callbacks.onSnapshot(msg.snapshot);
          } else if (msg.type === 'live_stroke' && msg.stroke) {
            callbacks.onLiveStroke(msg.stroke);
          }
        } catch {
          // Ignore malformed message
        }
      };

      socket.onclose = () => {
        if (disposed) return;
        callbacks.onConnectionChange('reconnecting');
        reconnectTimeout = setTimeout(connect, 1000);
      };

      socket.onerror = () => {
        if (!disposed) callbacks.onConnectionChange('reconnecting');
      };
    };

    connect();

    return {
      sendLiveStroke: (stroke: LiveStrokeBroadcast) => {
        if (!disposed && ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'live_stroke', stroke }));
        }
      },
      unsubscribe: () => {
        disposed = true;
        if (reconnectTimeout) clearTimeout(reconnectTimeout);
        if (ws) ws.close();
      },
    };
  }
}

export const multiplayerService = new MultiplayerService();
