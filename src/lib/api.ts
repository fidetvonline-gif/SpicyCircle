import type { Category, GameMode, GameState, IntimacyLevel, Prompt, Room } from '../types/game';

export interface Guest {
  id: string;
  name: string;
  token: string | null;
  avatar?: string;
}

export const AVATARS = ['🔥', '😏', '❤️', '😂', '😳', '👑', '🌶️', '✨'];

const GUEST_KEY = 'spicy_guest';

export function loadGuest(): Guest | null {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const guest = JSON.parse(raw) as Guest;
    return guest && typeof guest.id === 'string' ? guest : null;
  } catch {
    return null;
  }
}

export function saveGuest(guest: Guest) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(guest));
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const guest = loadGuest();
  const res = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(guest?.token ? { authorization: `Bearer ${guest.token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as any)?.error || 'Connection failed. Please try again.') as Error & { data?: any; status?: number };
    err.data = data;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

/** Signed guest identity from the Cloudflare API. Falls back to a local-only
 *  guest (Local Party still works) when the online service is unreachable. */
export async function enterAsGuest(name: string, avatar = '🔥'): Promise<{ guest: Guest; online: boolean }> {
  const existing = loadGuest();
  try {
    if (existing?.token) {
      const guest = { ...existing, name, avatar };
      saveGuest(guest);
      return { guest, online: true };
    }
    const data = await request<{ playerId: string; name: string; token: string }>('/api/guest', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    const guest = { id: data.playerId, name: data.name, token: data.token, avatar };
    saveGuest(guest);
    return { guest, online: true };
  } catch {
    const guest = existing || {
      id: 'guest-' + Math.random().toString(36).slice(2, 11),
      name,
      token: null,
      avatar,
    };
    guest.name = name;
    guest.avatar = avatar;
    saveGuest(guest);
    return { guest, online: false };
  }
}

export interface RoomSnapshot {
  room: Room;
  state: GameState;
  version: number;
  typing: Record<string, boolean>;
}

export function createOnlineRoom(settings: {
  mode: GameMode;
  intimacyLevel: IntimacyLevel;
  categories: Category[];
  name: string;
  avatar?: string;
}) {
  return request<RoomSnapshot>('/api/rooms', { method: 'POST', body: JSON.stringify(settings) });
}

export function joinOnlineRoom(code: string, name: string, avatar?: string) {
  return request<RoomSnapshot>('/api/rooms/join', {
    method: 'POST',
    body: JSON.stringify({ code, name, avatar }),
  });
}

export function pollRoom(roomId: string, typing: boolean, name: string, avatar?: string) {
  return request<RoomSnapshot>(`/api/rooms/${roomId}/poll`, {
    method: 'POST',
    body: JSON.stringify({ typing, name, avatar }),
  });
}

export function pushRoomState(roomId: string, state: GameState, version: number) {
  return request<{ version: number }>(`/api/rooms/${roomId}/state`, {
    method: 'PUT',
    body: JSON.stringify({ state, version }),
  });
}

export function leaveRoom(roomId: string) {
  // Called only by the deliberate Exit button, never on refresh/unload.
  // keepalive lets that exit request finish while returning to the lobby.
  return request<{ ok: boolean; closed: boolean }>(`/api/rooms/${roomId}/leave`, {
    method: 'POST', body: '{}', keepalive: true,
  }).catch(() => undefined);
}

export function requestCustomPrompt(input: {
  mode: GameMode;
  intimacyLevel: IntimacyLevel;
  categories: Category[];
  type: 'truth' | 'dare';
  excludeTexts: string[];
}) {
  return request<Prompt>('/api/prompt', { method: 'POST', body: JSON.stringify(input) });
}

export function createCheckoutSession(email: string) {
  return request<{ url: string; reference: string }>('/api/create-checkout-session',
    { method: 'POST', body: JSON.stringify({ email }) });
}
export async function fetchPremium(): Promise<boolean> {
  try { return (await request<{ premium: boolean }>('/api/premium/status')).premium; }
  catch { return false; }
}
export function verifyPremium(reference: string) {
  return request<{ premium: boolean }>('/api/premium/verify',
    { method: 'POST', body: JSON.stringify({ reference }) });
}
