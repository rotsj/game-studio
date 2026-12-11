import type { BlockKind } from './content';
import type { GameState } from './game';

export type Contact = {
  kind: BlockKind | 'wall' | 'collapse';
  x: number;
  y: number;
  damage?: number;
  id?: string;
};
type Listener = (event: Contact) => void;
const listeners = new WeakMap<GameState, Listener>();
export const observeContacts = (game: GameState, listener: Listener) =>
  listeners.set(game, listener);
export const contactListener = (game: GameState) => listeners.get(game);
