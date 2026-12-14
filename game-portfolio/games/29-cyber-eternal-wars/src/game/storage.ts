import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createBattle, gauntletHeroes, validSetup } from './combat';
import { validLoadouts } from './gear';
import {
  freshProgress,
  isUnlocked,
  MAX_LEVEL,
  migrateLevels,
  migrateProgress,
  ownsLoadouts,
  validProgress,
} from './progression';
import { relics } from './roster';
import type { Battle, Cue, Progress, Setup, Unit } from './types';

const game = 'cyber-eternal-wars';
export interface Save {
  progress: Progress;
  battle: { setup: Setup; snapshot: string } | null;
}

export function newSave(): Save {
  return { progress: freshProgress(), battle: null };
}

export function exportSave({ progress, battle }: Save): string {
  return JSON.stringify({ game, version: 2, progress, battle });
}

function integer(n: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(n) && n >= min && n <= max;
}
const index = (n: number) => integer(n, 0, 5);

function validUnit(u: Unit, initial: Unit, newWave: boolean) {
  // The checkpoint must use exactly the equipment from deployment. The
  // saved Hangar selections may since have changed.
  if (u.loadout !== undefined && !validLoadouts({ [u.id]: u.loadout })) return false;
  if (
    (u.loadout === undefined) !== (initial.loadout === undefined) ||
    u.loadout?.ability !== initial.loadout?.ability ||
    u.loadout?.weapon !== initial.loadout?.weapon
  )
    return false;
  const intent = u.intent;
  return (
    u.index === initial.index &&
    u.side === initial.side &&
    (newWave && u.side === 'enemy'
      ? gauntletHeroes.includes(u.id)
      : u.id === initial.id && u.level === initial.level && u.maxHp === initial.maxHp) &&
    integer(u.level, 1, MAX_LEVEL) &&
    integer(u.maxHp, 1) &&
    integer(u.hp, 0, u.maxHp) &&
    [u.armor, u.shield, u.broken, u.overcharge, u.stun, u.burn].every((n) => integer(n)) &&
    [u.alt, u.transformed, u.acted, u.boss].every((flag) => typeof flag === 'boolean') &&
    (intent === null ||
      (['strike', 'barrage', 'charge', 'ultimate', 'transform', 'stun'].includes(intent.kind) &&
        typeof intent.name === 'string' &&
        integer(intent.power) &&
        index(intent.target)))
  );
}

function validCue(cue: Cue | null) {
  return (
    cue === null ||
    (index(cue.actor) &&
      typeof cue.ultimate === 'boolean' &&
      ['melee', 'beam', 'heal', 'shield', 'charge', 'transform', 'skip', 'burn'].includes(
        cue.kind,
      ) &&
      Array.isArray(cue.targets) &&
      cue.targets.every(index) &&
      Array.isArray(cue.impacts) &&
      cue.impacts.every(
        (hit) => index(hit.target) && typeof hit.text === 'string' && Number.isFinite(hit.amount),
      ))
  );
}

// A reshuffle needs all four cards from each survivor. Fallen units may still
// have cards in the discard until the next turn.
function validDeck(b: Battle) {
  const piles = [b.hand, b.deck, b.discard];
  if (!piles.every((cards) => Array.isArray(cards) && cards.length <= 12) || b.hand.length > 4)
    return false;
  const seen = new Set<number>();
  for (const { owner, slot } of piles.flat()) {
    if (!integer(owner, 0, 2) || !integer(slot, 0, 3)) return false;
    const id = owner * 4 + slot;
    if (seen.has(id)) return false;
    seen.add(id);
  }
  return b.units
    .slice(0, 3)
    .every((u) => !u.hp || [0, 1, 2, 3].every((slot) => seen.has(u.index * 4 + slot)));
}

function validQueue(b: Battle) {
  return (
    Array.isArray(b.queue) &&
    new Set(b.queue).size === b.queue.length &&
    b.queue.every((i) => integer(i, 3, 5) && b.units[i].hp > 0 && b.units[i].intent !== null) &&
    (b.phase !== 'player' || b.units.slice(3).every((u) => !u.hp || u.intent !== null))
  );
}

function validPhase(b: Battle) {
  const alive = b.units.slice(0, 3).some((u) => u.hp > 0);
  const opposed = b.units.slice(3).some((u) => u.hp > 0);
  if (!alive) return b.phase === 'lost';
  if (!opposed) return b.phase === (b.mode === 'gauntlet' ? 'relic' : 'won');
  return b.phase === 'player' || b.phase === 'enemy';
}

function validBattle({ setup, snapshot }: NonNullable<Save['battle']>, progress: Progress) {
  if (!validSetup(setup) || typeof snapshot !== 'string') return false;
  if (setup.squad.some((id) => !isUnlocked(progress, id) || setup.levels[id] > progress.levels[id]))
    return false;
  if (setup.loadouts !== undefined && !ownsLoadouts(progress, setup.loadouts)) return false;
  if (setup.mode === 'campaign' && (setup.stage ?? 1) > progress.cleared + 1) return false;

  // EngineHost checks its game/version and checkpoint integrity, including the
  // random stream. The game also checks index ranges and squad consistency
  // before letting a file drive the card UI or scene.
  const host = createBattle(setup, 1);
  const { seed, entities: b } = host.load(snapshot);
  const initial = host.boot(seed).entities;
  const newWave = b.mode === 'gauntlet' && b.wave > 1;
  return (
    b.mode === initial.mode &&
    b.stage === initial.stage &&
    b.difficulty === initial.difficulty &&
    integer(b.energy, 0, 10) &&
    integer(b.turn, 1) &&
    integer(b.wave, 1) &&
    (b.mode === 'gauntlet' || b.wave === 1) &&
    integer(b.score) &&
    Array.isArray(b.units) &&
    b.units.length === 6 &&
    b.units.every((u, i) => validUnit(u, initial.units[i], newWave)) &&
    Array.isArray(b.relics) &&
    b.relics.length === b.wave - 1 &&
    b.relics.every((id) => typeof id === 'string' && Object.hasOwn(relics, id)) &&
    validPhase(b) &&
    validQueue(b) &&
    validDeck(b) &&
    validCue(b.last)
  );
}

function migrateBattle({ setup, snapshot }: NonNullable<Save['battle']>) {
  if (
    setup.loadouts !== undefined ||
    [...setup.squad, ...(setup.enemies ?? [])].some((id) => !gauntletHeroes.includes(id))
  )
    throw new Error('Invalid legacy squad');
  // A Hangar upgrade can be newer than the continuing battle. Migrate each
  // level map independently, preserving the original checksummed string.
  return { setup: { ...setup, levels: migrateLevels(setup.levels) }, snapshot };
}

function decodeSave(json: string): { save: Save; migrated: boolean } {
  try {
    const data = JSON.parse(json);
    const migrated = data.version === 1;
    if (
      data.game === game &&
      (migrated || data.version === 2) &&
      data.progress.version === data.version
    ) {
      const progress = migrated ? migrateProgress(data.progress) : data.progress;
      const battle = migrated && data.battle !== null ? migrateBattle(data.battle) : data.battle;
      if (validProgress(progress) && (battle === null || validBattle(battle, progress))) {
        return { save: { progress, battle }, migrated };
      }
    }
  } catch {
    // Includes malformed JSON and mismatched engine checkpoints.
  }
  throw new Error('Invalid or incompatible backup.');
}

export function importSave(json: string): Save {
  return decodeSave(json).save;
}

interface SaveDB extends DBSchema {
  saves: { key: string; value: string };
}

let connection: Promise<IDBPDatabase<SaveDB>> | undefined;
function database() {
  return (connection ??= openDB<SaveDB>(game, 1, {
    upgrade(db) {
      db.createObjectStore('saves');
    },
    blocking(_old, _next, event) {
      (event.target as IDBDatabase).close();
      connection = undefined;
    },
    terminated() {
      connection = undefined;
    },
  }).catch((error) => {
    connection = undefined;
    throw error;
  }));
}

export async function loadSave(): Promise<Save> {
  // Another tab cannot update this save between the legacy read and rewrite.
  const tx = (await database()).transaction('saves', 'readwrite');
  const data = await tx.store.get('current');
  if (data === undefined) return newSave();
  const { save, migrated } = decodeSave(data);
  if (migrated) {
    // Abort leaves the v1 record intact. Keep the recovered save playable
    // even if the device has run out of space for the larger record.
    await Promise.all([tx.store.put(exportSave(save), 'current'), tx.done]).catch(() => {});
  }
  return save;
}

export async function writeSave(save: Save) {
  // One transaction keeps earned currency and the associated checkpoint in sync.
  const data = exportSave(save);
  const { bestScore, cleared } = save.progress;
  await (await database()).put('saves', data, 'current');
  try {
    // The arcade only reads this small public badge, never game state.
    localStorage.setItem(
      game + '-summary',
      JSON.stringify({ bestScore, stage: Math.min(15, cleared + 1) }),
    );
  } catch {
    // Local storage may be blocked even when IndexedDB is available.
  }
}
