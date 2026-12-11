import { Icon } from './art';
import { Landscape, subject, type Pose } from './field-art';
import {
  boss,
  bossIndex,
  bossPattern,
  cards,
  encounterType,
  intent,
  turnLimit,
  type Card,
  type Run,
} from './rules';
import type { Selection } from './cards';

export const biomes = ['Mosswood', 'Briar Reach', 'Glass Canopy', 'Moon Orchard'];
const names = [
  'Bramble prowler',
  'The quiet one',
  'Briar warden',
  'Hollow sentinel',
  'Spore keeper',
  'Wildwood hunter',
  'Glasswalker',
  'Root howler',
  'Bristleback',
  'Light thief',
  'Dusk watcher',
  'Moss guardian',
];
const guardianRules = [
  '4 guard unlocks full strikes',
  'Weaken to stop reflection',
  'Immune to poison',
  'Travel 3 to land strikes',
];
const encounterRules = [
  'Heavy opening',
  'Quiet opening',
  'Surge every 3rd turn',
  'Guard softens its strike',
  'Poison softens its strike',
  'Travel 5 softens its strike',
  'Alternating strikes',
  'Turn 2 surge',
  'Thorns soften its strike',
  'Save 1 light to soften strike',
  'Turn 4 surge',
  'Turn 3 surge',
];
export type Impression = { serial: number; pose: Pose; mark: string; caption: string };
export function TrailMap({ run, pause }: { run: Run; pause: () => void }) {
  return (
    <header className="game-header play-heading">
      <div>
        <span className="eyebrow">
          Field journal · Chapter {['I', 'II', 'III', 'IV'][run.biome]}
        </span>
        <h1>{biomes[run.biome]}</h1>
      </div>
      <div className="journey" aria-label={`Trail ${run.encounter + 1} of 12`}>
        <span className="trail-count">
          Trail <b>{String(run.encounter + 1).padStart(2, '0')}</b> / 12
        </span>
        <div className="trail-marks" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              className={`${i < run.encounter ? 'done' : ''} ${i === run.encounter ? 'current' : ''} ${i % 3 === 2 ? 'guardian' : ''}`}
            />
          ))}
        </div>
      </div>
      <button className="icon-button" data-testid="pause" aria-label="Pause" onClick={pause}>
        <Icon name="pause" />
      </button>
    </header>
  );
}
export function Encounter({
  run,
  preview,
  selected,
  still,
  impression,
}: {
  run: Run;
  preview: Run | null;
  selected: Selection;
  still: boolean;
  impression: Impression | null;
}) {
  const bossFight = boss(run),
    remaining = turnLimit(run) - run.turn + 1;
  const name = bossFight ? bossPattern(run).toLowerCase() : names[encounterType(run)];
  const rule = bossFight ? guardianRules[bossIndex(run)] : encounterRules[encounterType(run)];
  const heldCard = selected ? cards.find((c) => c.id === selected.id) : null;
  const future = preview ?? run;
  const suits: Card['kind'][] = ['trail', 'thorn', 'seed'];
  const chainText = preview?.lastBloom
    ? 'Bloom ready'
    : heldCard && run.chain.includes(heldCard.kind)
      ? 'Chain restarts'
      : run.lastBloom
        ? 'Wild Bloom'
        : 'Bloom weave';
  return (
    <div className="encounter-spread">
      <section className={'scene' + (preview ? ' forecasting' : '')}>
        <div className="portrait-window">
          <Landscape
            biome={run.biome}
            creature={subject(run)}
            pose={impression?.pose}
            still={still}
          />
          <div className="scene-top">
            <span className="plate-label">{bossFight ? 'Guardian' : 'Wild encounter'}</span>
            <span className={'dusk' + (remaining <= 2 ? ' urgent' : '')}>
              <Icon name="moon" />
              {remaining} {remaining === 1 ? 'turn' : 'turns'} to dusk
            </span>
          </div>
          {impression && (
            <div
              key={impression.serial}
              className={'impression ' + impression.mark}
              aria-hidden="true"
            >
              <i />
              {impression.caption && <b>{impression.caption}</b>}
            </div>
          )}
        </div>
        <div className="enemy-plaque" key={run.turn}>
          <div className="enemy-line">
            <h2>{name}</h2>
            <strong aria-label={`${run.foe} enemy health`}>
              <Icon name="heart" />
              {run.foe}
              {preview && future.foe !== run.foe ? ' → ' + future.foe : ''} <small>HP</small>
            </strong>
          </div>
          <div className="health-track">
            <i style={{ width: (100 * future.foe) / run.maxFoe + '%' }} />
          </div>
          <p className="enemy-intent">
            <strong>
              <Icon name="strike" />
              {intent(future)} incoming
            </strong>
            <span>{rule}</span>
          </p>
          {(run.poison > 0 || run.thorns > 0 || run.weak > 0) && (
            <div className="status-tags">
              {run.poison > 0 && <span>{run.poison} venom / turn</span>}
              {run.thorns > 0 && <span>{run.thorns} thorns</span>}
              {run.weak > 0 && <span>−{run.weak} weakened</span>}
            </div>
          )}
        </div>
      </section>
      <section className="journal-leaf" aria-label="Expedition status">
        <div className="player-strip">
          {(
            [
              ['heart', 'Spirit', future.spirit, run.spirit],
              ['guard', 'Guard', future.guard, run.guard],
              ['trail', 'Travel', future.league, run.league],
              ['light', 'Light', future.energy, run.energy],
            ] as const
          ).map(([glyph, title, value, old]) => (
            <div
              className={title.toLowerCase() + '-meter' + (value !== old ? ' changed' : '')}
              key={title}
            >
              <small>{title}</small>
              <span>
                <Icon name={glyph} />
                <strong>{value}</strong>
              </span>
            </div>
          ))}
        </div>
        <section
          className={'weave' + (preview?.lastBloom ? ' will-bloom' : '')}
          aria-label="Three different suits make a Bloom"
        >
          <div className="weave-label">
            <b>{chainText}</b>
            <small>
              {future.lastBloom ? '+4 strike · +3 guard · +1 light' : 'Three different families'}
            </small>
          </div>
          <div className="chain-sockets">
            {suits.map((s) => (
              <span
                key={s}
                data-filled={run.chain.includes(s)}
                className={
                  (future.chain.includes(s) ? 'filled ' : '') +
                  (preview?.chain.includes(s) && !run.chain.includes(s) ? 'next' : '')
                }
              >
                <Icon name={s} />
              </span>
            ))}
            <span className="bloom-seal">
              <Icon name="bloom" />
            </span>
          </div>
        </section>
        <div className={'field-note' + (heldCard ? ' selected-note' : '')}>
          {heldCard ? (
            <>
              <img
                src={`./plates/card-${heldCard.id}.webp`}
                srcSet={`./plates/hand-${heldCard.id}.webp 310w, ./plates/card-${heldCard.id}.webp 768w`}
                sizes="32px"
                alt=""
              />
              <div>
                <b>{heldCard.name}</b>
                <p>
                  {heldCard.kind} · {heldCard.cost} light
                </p>
              </div>
              <strong>
                {future.lastBloom
                  ? 'Bloom'
                  : future.foe < run.foe
                    ? '−' + (run.foe - future.foe) + ' foe HP'
                    : future.guard > run.guard
                      ? '+' + (future.guard - run.guard) + ' guard'
                      : future.league > run.league
                        ? '+' + (future.league - run.league) + ' travel'
                        : heldCard.text}
              </strong>
            </>
          ) : (
            <>
              <Icon name="seed" />
              <p>
                {bossFight
                  ? guardianRules[bossIndex(run)] + '.'
                  : 'Reach 8 travel or defeat the foe to press this trail.'}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
