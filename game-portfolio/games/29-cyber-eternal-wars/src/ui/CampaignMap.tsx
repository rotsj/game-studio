import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Lock,
  Pencil,
  Skull,
  Trophy,
} from 'lucide-react';
import { heroIds, roster, sectors, stageInfo } from '../game/roster';
import type { Difficulty, HeroId, Mode, Setup } from '../game/types';
import { useGameStore as useGame } from '../store/useGameStore';
import { isUnlocked } from '../game/progression';
import { rewardPlan, recruits, unlockStage } from '../game/salvage';
import { RewardPreview } from './Salvage';
import { Header, Panel, Portrait, accent, pad } from './Shared';

function Squad({
  ids,
  change,
  player = false,
}: {
  ids: HeroId[];
  change?: (ids: HeroId[]) => void;
  player?: boolean;
}) {
  const progress = useGame((s) => s.save.progress);
  const [slot, pick] = useState<number | null>(null);
  function assign(id: HeroId) {
    if (slot === null || !change) return;
    const next = [...ids];
    const old = ids.indexOf(id);
    if (old !== -1) next[old] = ids[slot];
    next[slot] = id;
    change(next);
    pick(null);
  }
  return (
    <>
      <div className="squad">
        {ids.map((id, i) => (
          <button key={i} style={accent(id)} disabled={!change} onClick={() => pick(i)}>
            <Portrait id={id} />
            <b>{roster[id].short}</b>
            {change && <Pencil size={14} />}
          </button>
        ))}
      </div>
      {slot !== null && (
        <Panel title={['Front unit', 'Mid unit', 'Rear unit'][slot]} close={() => pick(null)}>
          <div className="picker">
            {heroIds.map((id) => (
              <button
                key={id}
                style={accent(id)}
                disabled={player && !isUnlocked(progress, id)}
                onClick={() => assign(id)}
              >
                <Portrait id={id} />
                <span>
                  <b>{roster[id].name}</b>
                  <small>{roster[id].role}</small>
                </span>
                {player && !isUnlocked(progress, id) && (
                  <small>
                    <Lock size={12} /> Stage {pad(unlockStage(id))}
                  </small>
                )}
                {ids.includes(id) && <small>{ids[slot] === id ? 'Active' : 'Swap'}</small>}
              </button>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

export function CampaignMap({ mode }: { mode: Mode }) {
  const { save, update, deploy } = useGame();
  const { progress } = save;
  const unlocked = Math.min(progress.cleared + 1, 15);
  const [stage, select] = useState(unlocked);
  const [enemies, changeEnemies] = useState<HeroId[]>(['rex', 'nightwing', 'scrapjaw']);
  const [difficulty, choose] = useState<Difficulty>('standard');
  const [confirm, warn] = useState(false);
  const sector = Math.floor((stage - 1) / 5);
  const shift = (n: number) => select(Math.min(unlocked, n * 5 + 5));
  const info = stageInfo(stage);
  const campaign = mode === 'campaign';
  const skirmish = mode === 'skirmish';
  const setup: Setup = {
    mode,
    levels: progress.levels,
    squad: progress.squad,
    ...(campaign ? { stage } : skirmish ? { enemies, difficulty } : {}),
  };
  return (
    <section className="screen briefing">
      <Header title={mode} />
      <div className="brief-body">
        {campaign ? (
          <div className="mission">
            <div className={'vista sector' + sector}>
              <button
                className="icon-btn"
                aria-label="Previous sector"
                disabled={sector === 0}
                onClick={() => shift(sector - 1)}
              >
                <ChevronLeft />
              </button>
              <div>
                <small>Sector {pad(sector + 1)} / 03</small>
                <h2>{sectors[sector]}</h2>
              </div>
              <button
                className="icon-btn"
                aria-label="Next sector"
                disabled={sector === 2 || unlocked <= (sector + 1) * 5}
                onClick={() => shift(sector + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="route">
              {Array.from({ length: 5 }, (_, i) => {
                const n = sector * 5 + i + 1;
                return (
                  <button
                    aria-pressed={stage === n}
                    aria-label={'Stage ' + n}
                    disabled={n > unlocked}
                    key={n}
                    onClick={() => select(n)}
                  >
                    {n <= progress.cleared ? (
                      <Check />
                    ) : n > unlocked ? (
                      <Lock size={16} />
                    ) : n % 5 === 0 ? (
                      <Skull />
                    ) : (
                      pad(n)
                    )}
                  </button>
                );
              })}
            </div>
            <h3>
              Stage {pad(stage)}
              <strong>{info.name}</strong>
            </h3>
            {info.boss && <p className="boss">Boss · {info.boss}</p>}
          </div>
        ) : skirmish ? (
          <div className="mission">
            <div className="vista sector1">
              <div>
                <small>Free play</small>
                <h2>Squad clash</h2>
              </div>
            </div>
            <h3>Difficulty</h3>
            <div className="row tiers">
              {(['standard', 'veteran', 'prime'] as const).map((d) => (
                <button key={d} aria-pressed={d === difficulty} onClick={() => choose(d)}>
                  {d}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mission">
            <div className="vista sector2">
              <div>
                <small>Survival</small>
                <h2>Endless Gauntlet</h2>
              </div>
            </div>
            <h3>
              <Trophy />
              Personal best
            </h3>
            <p className="score">
              Wave {progress.bestWave} · {progress.bestScore} points
            </p>
            <p>
              Fight a new squad each wave. Enemies get stronger and damage carries over. Choose a
              relic after every win to recover or power up.
            </p>
          </div>
        )}
        <RewardPreview
          plan={rewardPlan(progress, mode, stage, difficulty)}
          recruit={campaign ? recruits[sector] : undefined}
        />
        {mode !== 'gauntlet' && (
          <div>
            <h3>Enemy squad{skirmish && <small>Tap to swap</small>}</h3>
            <Squad
              ids={skirmish ? enemies : info.enemies}
              change={skirmish ? changeEnemies : undefined}
            />
          </div>
        )}
        <div>
          <h3>
            Your squad<small>Tap to swap</small>
          </h3>
          <Squad player ids={progress.squad} change={(squad) => update({ ...progress, squad })} />
        </div>
        <button
          className="primary wide"
          aria-label="Deploy"
          onClick={() => (save.battle ? warn(true) : deploy(setup))}
        >
          Deploy <ChevronsRight />
        </button>
      </div>
      {confirm && (
        <Panel title="Replace battle?" close={() => warn(false)}>
          <p>
            Deploying will replace your saved {save.battle?.setup.mode} battle. Earned upgrades and
            rewards are safe.
          </p>
          <div className="row">
            <button onClick={() => warn(false)}>Cancel</button>
            <button className="primary" onClick={() => deploy(setup)}>
              Replace
            </button>
          </div>
        </Panel>
      )}
    </section>
  );
}
