import { useState } from 'react';
import { ArrowUp, Repeat2, Rotate3D } from 'lucide-react';
import { audio } from '../engine/AudioEngine';
import { heroIds, roster } from '../game/roster';
import { MAX_LEVEL, upgrade, upgradeCost } from '../game/progression';
import { useGameStore as useGame } from '../store/useGameStore';
import { Stage } from './Stage';
import { accent, Header, Portrait, Wallet } from './Shared';

export function HangarView() {
  const {
    save: { progress },
    update,
  } = useGame();
  const [id, choose] = useState(progress.squad[0]);
  const [alt, toggle] = useState(false);
  const hero = roster[id],
    level = progress.levels[id],
    cost = upgradeCost(level);
  const ready = progress.cores >= cost.cores && progress.shards >= cost.shards && level < MAX_LEVEL;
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
        <div className="roster">
          {heroIds.map((mech) => (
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
            </button>
          ))}
        </div>
        <h2>
          {hero.name}
          <small>Lv {level}</small>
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
        <p>
          {level < 2
            ? 'Level 2 unlocks a tactical card.'
            : level < 4
              ? 'Level 4 unlocks a signature ultimate.'
              : 'All cards unlocked.'}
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
      </div>
    </section>
  );
}
