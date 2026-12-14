import { useEffect, useState } from 'react';
import { ArrowUp, Check, ChevronRight, Lock, Repeat2, Rotate3D, Zap } from 'lucide-react';
import { audio } from '../engine/AudioEngine';
import { equippedCard, heroIds, roster } from '../game/roster';
import { gear, gearIds } from '../game/gear';
import { collected, collectionSize, recruits, unlockStage } from '../game/salvage';
import type { GearId, GearSlot, HeroId } from '../game/types';
import { isUnlocked, equip, MAX_LEVEL, upgrade, upgradeCost } from '../game/progression';
import { useGameStore as useGame } from '../store/useGameStore';
import { Stage } from './Stage';
import { accent, Header, pad, Panel, Portrait, Wallet } from './Shared';
import { itemIcons, Meter, slotIcons } from './Salvage';

function Armory({ id, slot, close }: { id: HeroId; slot: GearSlot; close: () => void }) {
  const {
    save: { progress },
    update,
  } = useGame();
  const owned = progress.gear.filter((item) => gear[item].slot === slot).reverse();
  const locked = gearIds.filter((item) => gear[item].slot === slot && !owned.includes(item));
  const options = [undefined, ...owned, ...locked];
  const equipped = progress.loadouts[id]?.[slot];

  function select(item?: GearId) {
    audio.play('lock');
    update(equip(progress, id, slot, item));
    close();
  }
  return (
    <Panel title={slot === 'weapon' ? 'Weapons' : 'Abilities'} close={close}>
      <h3>
        {roster[id].name}
        <small>
          {owned.length} / {owned.length + locked.length} found
        </small>
      </h3>
      <p>Tap to equip for the next battle. Other units can use the same card.</p>
      <div className={'gear-list ' + slot}>
        {options.map((item) => {
          const card = equippedCard(id, progress.levels[id], slot, item);
          const Icon = item ? itemIcons[item] : slotIcons[slot];
          const active = equipped === item;
          const unavailable = !!item && locked.includes(item);
          return (
            <button
              key={item ?? 'default'}
              aria-pressed={active}
              disabled={unavailable}
              onClick={() => select(item)}
            >
              <Icon size={22} />
              <span>
                <strong>
                  {card.name}
                  {!item && <small>Default</small>}
                </strong>
                {card.description}
              </span>
              <b>
                <Zap size={14} fill="currentColor" />
                {card.cost}
              </b>
              {unavailable ? (
                <Lock size={16} />
              ) : active ? (
                <Check size={18} />
              ) : (
                <ChevronRight size={18} />
              )}
            </button>
          );
        })}
      </div>
      {locked.length > 0 && (
        <p>
          Clear new stages or collect three salvage from victories to find more cards. Drops
          alternate between weapons and abilities.
        </p>
      )}
    </Panel>
  );
}

export function HangarView() {
  const {
    save: { progress },
    update,
    unlock,
  } = useGame();
  const [id, choose] = useState(unlock?.kind === 'unit' ? unlock.id : progress.squad[0]);
  const [slot, open] = useState<GearSlot | null>(
    unlock?.kind === 'gear' ? gear[unlock.id].slot : null,
  );
  const [alt, toggle] = useState(false);
  const hero = roster[id],
    level = progress.levels[id],
    cost = upgradeCost(level);
  const unlocked = isUnlocked(progress, id);
  const ready = progress.cores >= cost.cores && progress.shards >= cost.shards && level < MAX_LEVEL;
  const total = collected(progress);
  const latest = progress.gear.at(-1);
  useEffect(() => {
    if (progress.seen < total) update({ ...progress, seen: total });
  }, [progress, total, update]);

  function portrait(mech: HeroId) {
    const locked = !isUnlocked(progress, mech);
    return (
      <button
        key={mech}
        style={accent(mech)}
        aria-label={roster[mech].name}
        aria-pressed={id === mech}
        onClick={() => {
          choose(mech);
          toggle(false);
        }}
      >
        <Portrait id={mech} />
        {unlockStage(mech) > 0 && (
          <span>
            {locked ? (
              <>
                <Lock size={12} />
                {pad(unlockStage(mech))}
              </>
            ) : (
              roster[mech].name
            )}
          </span>
        )}
      </button>
    );
  }

  return (
    <section className="screen hangar" style={accent(id)}>
      <Header title="Hangar" />
      <div className="turntable">
        <Stage hero={id} alt={alt} />
        <span>
          <Rotate3D size={17} />
          Drag to rotate
        </span>
        <button
          onClick={() => {
            audio.play('transform');
            toggle(!alt);
          }}
        >
          <Repeat2 size={17} />
          Test transform
        </button>
      </div>
      <div className="lab">
        <div className="roster">{heroIds.filter((mech) => !unlockStage(mech)).map(portrait)}</div>
        <div className="roster recruits">{recruits.map((r) => portrait(r.id))}</div>
        <h2>
          {hero.name}
          <small>{unlocked ? 'Lv ' + level : 'Locked'}</small>
        </h2>
        <p>
          {hero.role} · {alt ? hero.vehicle : 'Bot mode'}
        </p>
        <div className="stats">
          <div>
            <small>HP</small>
            {Math.round(hero.hp * (1 + (level - 1) * 0.12))}
          </div>
          <div>
            <small>Base armor</small>
            {hero.armor + 2 * (level - 1)}
          </div>
          <div>
            <small>Power</small>
            {100 + 12 * (level - 1)}%
          </div>
        </div>
        {unlocked ? (
          <>
            <h3 className="collection">
              Collection {total}/{collectionSize}
              {progress.gear.length === gearIds.length ? (
                <small>Gear complete</small>
              ) : (
                <Meter value={progress.salvage} />
              )}
            </h3>
            <div className="slots">
              {(['weapon', 'ability'] as const).map((key) => {
                const item = progress.loadouts[id]?.[key],
                  Icon = item ? itemIcons[item] : slotIcons[key];
                return (
                  <button key={key} className={key} onClick={() => open(key)}>
                    <Icon size={22} />
                    <span>
                      <small>{key}</small>
                      {equippedCard(id, level, key, item).name}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                );
              })}
            </div>
            {latest && (
              <button
                className={'latest ' + gear[latest].slot}
                onClick={() => open(gear[latest].slot)}
              >
                Latest {gear[latest].slot} · {gear[latest].name} <ChevronRight size={16} />
              </button>
            )}
            <p>
              {level < 2
                ? 'Level 2 unlocks a tactical card.'
                : level < 4
                  ? 'Level 4 unlocks a signature ultimate.'
                  : 'All level rewards unlocked.'}
            </p>
            <button
              className="primary wide"
              disabled={!ready}
              onClick={() => {
                audio.play('lock');
                update(upgrade(progress, id));
              }}
            >
              {level === MAX_LEVEL ? (
                'Fully upgraded'
              ) : (
                <>
                  <ArrowUp />
                  Upgrade
                  <Wallet value={cost} />
                </>
              )}
            </button>
          </>
        ) : (
          <div className="recruit-goal">
            <Lock size={22} /> Clear campaign stage {pad(unlockStage(id))} to recruit {hero.name}.
          </div>
        )}
      </div>
      {slot && <Armory id={id} slot={slot} close={() => open(null)} />}
    </section>
  );
}
