export type GameMode = 'group' | 'one-on-one';
export type IntimacyLevel = 1 | 2 | 3;
export type Category = 'flirty' | 'spicy' | 'embarrassing' | 'deep' | 'funny' | 'romantic';

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: string;
}

export interface GameState {
  roomId: string;
  mode: GameMode;
  intimacyLevel: IntimacyLevel;
  status: 'waiting' | 'playing' | 'ended';
  currentPlayerId: string | null;
  currentPrompt: Prompt | null;
  players: Player[];
  turnCount: number;
}

export interface Prompt {
  id: string;
  text: string;
  type: 'truth' | 'dare';
  category: Category;
  mode: GameMode;
  intimacyLevel: IntimacyLevel;
}
