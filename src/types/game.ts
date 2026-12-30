export type GameMode = 'group' | 'one-on-one';
export type IntimacyLevel = 1 | 2 | 3;
export type Category = 'flirty' | 'spicy' | 'embarrassing' | 'deep' | 'funny' | 'romantic';

export interface Player {
  id: string;
  name: string;
  displayName?: string;
  isHost: boolean;
  joinedAt: string;
  avatar?: string;
  online?: boolean;
}

export interface GameSettings {
  soundEnabled: boolean;
}

export interface GameState {
  roomId: string;
  roomCode?: string;
  isLocal: boolean;
  mode: GameMode;
  intimacyLevel: IntimacyLevel;
  categories: Category[];
  players: Player[];
  status: 'waiting' | 'playing' | 'finished';
  currentPlayerId: string | null;
  targetPlayerId?: string | null;
  currentPrompt: Prompt | null;
  responses?: { [playerId: string]: { text?: string | null; image?: string | null } };
  reactions?: { [playerId: string]: string };
  isTyping?: boolean;
  turnIndex: number;
  history?: {
    prompt: Prompt;
    responses: { [playerId: string]: { text?: string | null; image?: string | null } };
    reactions: { [playerId: string]: string };
  }[];
  settings?: GameSettings;
}

export interface Prompt {
  id: string;
  text: string;
  type: 'truth' | 'dare';
  category: Category;
  minIntimacy: IntimacyLevel;
  mode: GameMode[];
}

export interface Room {
  id: string;
  code: string;
  is_local?: boolean;
  mode: GameMode;
  intimacy_level: IntimacyLevel;
  categories: Category[];
  host_id: string;
  status: 'waiting' | 'playing' | 'finished' | 'closed';
  created_at: string;
}
