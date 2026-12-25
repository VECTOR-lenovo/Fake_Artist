import type { PlayerSession } from '../types/game';

const SESSION_KEY = 'fa_active_session_v1';
const PROFILE_KEY = 'fa_player_profile_v1';

export interface StoredPlayerProfile {
  nickname: string;
  avatarId: string;
}

export function loadActiveSession(): PlayerSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    if (
      parsed.roomId &&
      parsed.roomCode &&
      parsed.playerId &&
      parsed.playerToken
    ) {
      return {
        roomId: parsed.roomId,
        roomCode: parsed.roomCode,
        playerId: parsed.playerId,
        playerToken: parsed.playerToken,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: PlayerSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearActiveSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function loadPlayerProfile(): StoredPlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { nickname: '', avatarId: 'beret' };
    const parsed = JSON.parse(raw) as Partial<StoredPlayerProfile>;
    return {
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname.slice(0, 18) : '',
      avatarId: typeof parsed.avatarId === 'string' ? parsed.avatarId : 'beret',
    };
  } catch {
    return { nickname: '', avatarId: 'beret' };
  }
}

export function savePlayerProfile(profile: StoredPlayerProfile): void {
  try {
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({
        nickname: profile.nickname.slice(0, 18),
        avatarId: profile.avatarId,
      })
    );
  } catch {
    // Ignore
  }
}
