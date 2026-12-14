import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Pause,
  Boxes,
  Volume2,
  VolumeX,
  ShieldPlus,
  Swords,
  HeartPulse,
  ScanLine,
  Zap,
  Repeat2,
  Flame,
  Crosshair,
  Crown,
  CircleSlash,
  ChevronsRight,
  Layers,
  X,
} from 'lucide-react';
import { useGameStore as useGame } from '../store/useGameStore';
import { RewardReceipt } from './Salvage';
import { gear } from '../game/gear';
import { ability, roster, relics, stageInfo, stanceDescription } from '../game/roster';
import { armor, targets, validAction } from '../game/combat';
import type { Battle, Unit, RelicId } from '../game/types';
import { audio } from '../engine/AudioEngine';
import { impactMS, durationMS } from '../engine/CameraRig';
import { Stage } from './Stage';
import { Panel, AudioControls, Guide, Portrait, accent, pad, Wallet } from './Shared';

const skillIcons = {
  beam: ScanLine,
  melee: Swords,
  shield: ShieldPlus,
  charge: Zap,
  heal: HeartPulse,
};
const intents = {
  barrage: Layers,
  strike: Crosshair,
  ultimate: Flame,
  transform: Repeat2,
  charge: Zap,
  stun: CircleSlash,
};

function Result({ battle: b }: { battle: Battle }) {
  const { navigate, act, earned } = useGame();
  const relic = b.phase === 'relic',
    lost = b.phase === 'lost';
  useEffect(() => {
    audio.play(lost ? 'defeat' : 'victory');
  }, [lost]);
  return (
    <Panel title={relic ? 'Wave ' + b.wave + ' cleared' : lost ? 'Defeat' : 'Victory'}>
      <h3>
        {b.mode} · {b.score} points
      </h3>
      {earned.shards > 0 && (
        <p className="rewards">
          Rewards <Wallet value={earned} />
        </p>
      )}
      {earned.shards > 0 && <RewardReceipt relic={relic} />}
      {relic ? (
        <>
          <p>Choose a relic for the next wave.</p>
          {(Object.keys(relics) as RelicId[]).map((id) => (
            <button
              className="relic wide"
              key={id}
              onClick={() => act({ type: 'RELIC', payload: id })}
            >
              <strong>{relics[id].name}</strong>
              {relics[id].description}
            </button>
          ))}
        </>
      ) : (
        <>
          <p>
            {lost
              ? 'Adjust your squad or upgrade a unit in the Hangar.'
              : b.mode === 'campaign' && b.stage === 15
                ? 'All three sectors secured.'
                : 'Enemy squad eliminated.'}
          </p>
          <button className="primary wide" onClick={() => navigate(b.mode)}>
            {lost ? 'Try again' : b.mode === 'campaign' ? 'Campaign' : 'New battle'}
          </button>
        </>
      )}
      <button className="wide" onClick={() => navigate('home')}>
        {relic ? 'Save and exit' : 'Main menu'}
      </button>
    </Panel>
  );
}

function Inspect({ unit: u, battle: b, close }: { unit: Unit; battle: Battle; close: () => void }) {
  const hero = roster[u.id],
    intent = u.intent;
  return (
    <Panel title={hero.name} close={close}>
      <p>
        {hero.role} · {u.alt ? hero.vehicle : 'Bot mode'} · Lv {u.level}
      </p>
      <h3>
        HP {u.hp}/{u.maxHp} · Armor {armor(u)}
      </h3>
      {intent && (
        <p>
          Next action · {intent.name} {intent.power || ''}{' '}
          {intent.kind === 'barrage'
            ? 'to all'
            : intent.power
              ? '→ ' + roster[b.units[intent.target].id].name
              : ''}
        </p>
      )}
      {u.boss && <p>{stageInfo(b.stage).boss}</p>}
      <p>
        {[
          u.shield && 'Shield ' + u.shield,
          u.broken && 'Armor Break',
          u.stun && 'EMP Stun',
          u.burn && 'Plasma Burn',
          u.overcharge && 'Overcharge',
        ]
          .filter(Boolean)
          .join(' · ') || 'No status effects'}
      </p>
      {u.side === 'player' && (
        <>
          <p>{stanceDescription(u)}</p>
          {u.loadout && (
            <>
              <h3>Equipped</h3>
              {Object.entries(u.loadout).map(([slot, item]) => (
                <p key={slot}>
                  {gear[item].name} · {slot}
                </p>
              ))}
            </>
          )}
          <h3>Signature</h3>
          {[false, true].map((alt) => {
            const a = ability(
              { ...b, units: b.units.map((unit) => (unit === u ? { ...u, alt } : unit)) },
              { owner: u.index, slot: 1 },
            );
            return (
              <p key={String(alt)}>
                {alt ? hero.vehicle : 'Bot'} · {a.name}
                <br />
                {a.description}
              </p>
            );
          })}
        </>
      )}
    </Panel>
  );
}

function Readout({ u }: { u: Unit }) {
  const intent = u.intent,
    Icon = intent && intents[intent.kind];
  return (
    <span className="readout">
      {intent && Icon && (
        <span className="intent">
          <Icon size={13} />
          {intent.name} {intent.power || ''}
        </span>
      )}
      <span className="health">
        {u.boss && <Crown size={13} />}
        {roster[u.id].short} <b>{u.hp}</b>
      </span>
      <span className="hp">
        <i style={{ width: (100 * u.hp) / u.maxHp + '%' }} />
      </span>
      <span className="conditions">
        {!!u.shield && <span>+{u.shield}</span>}
        {!!u.burn && <Flame />}
        {!!u.broken && <CircleSlash />}
        {!!u.overcharge && <Zap />}
      </span>
    </span>
  );
}

function PauseMenu({ close }: { close: () => void }) {
  const [guide, show] = useState(false);
  const navigate = useGame((s) => s.navigate);
  if (guide) return <Guide close={() => show(false)} />;
  return (
    <Panel title="Paused" close={close}>
      <AudioControls />
      <button className="primary wide" onClick={close}>
        Resume
      </button>
      <button className="wide" onClick={() => show(true)}>
        How to play
      </button>
      <button className="wide" onClick={() => navigate('home')}>
        Save and exit
      </button>
    </Panel>
  );
}

type Drag = { card: number; pointer: number; x: number; y: number; moved: boolean };
export function BattleHUD({ battle: b }: { battle: Battle }) {
  const {
    act,
    busy,
    paused,
    save: { progress },
    update,
  } = useGame();
  const [chosen, select] = useState<number | null>(null);
  const [inspected, inspect] = useState<Unit | null>(null);
  const [hit, showHit] = useState(false);
  const drag = useRef<Drag | null>(null);
  const playedMS = useRef(0);
  const marks = useRef<(HTMLDivElement | null)[]>([]);
  const project = useCallback((index: number, x: number, head: number, foot: number) => {
    const node = marks.current[index];
    if (!node) return;
    node.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(head) + 'px,0)';
    node.style.setProperty('--extent', Math.max(34, foot - head) + 'px');
  }, []);
  const interactive = !busy && !paused && b.phase === 'player';
  const card = chosen === null ? null : b.hand[chosen];
  const skill = card && ability(b, card);
  const affordable = skill && skill.cost <= b.energy;
  const valid = card && affordable ? targets(b, card) : [];
  const pause = (paused: boolean) => useGame.setState({ paused });

  useEffect(() => {
    if (paused) return;
    if (!busy) {
      if (b.phase !== 'enemy') return;
      const timer = setTimeout(() => act({ type: 'STEP', payload: null }), 130);
      return () => clearTimeout(timer);
    }
    const cue = b.last!;
    const start = performance.now();
    if (!playedMS.current)
      audio.play(
        cue.kind === 'transform'
          ? 'transform'
          : cue.kind === 'beam'
            ? 'plasma'
            : cue.kind === 'melee'
              ? 'slash'
              : 'heal',
      );
    const impact =
      playedMS.current >= impactMS(cue)
        ? undefined
        : setTimeout(
            () => {
              if (cue.impacts.some((h) => h.amount > 0)) audio.play('impact');
              showHit(true);
            },
            impactMS(cue) - playedMS.current,
          );
    const done = setTimeout(
      () => {
        showHit(false);
        useGame.setState({ busy: false });
      },
      durationMS(cue) - playedMS.current,
    );
    return () => {
      clearTimeout(impact);
      clearTimeout(done);
      const state = useGame.getState();
      playedMS.current =
        state.busy && state.battle === b ? playedMS.current + performance.now() - start : 0;
    };
  }, [busy, b, act, paused]);

  function play(index: number, target: number) {
    const action = { type: 'PLAY' as const, payload: { card: index, target } };
    if (interactive && validAction(b, action)) {
      select(null);
      audio.play('lock');
      act(action);
    }
  }
  function begin(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!interactive || !e.isPrimary || e.button !== 0) return;
    drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, card: i, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (!d.moved && Math.hypot(x, y) > 8) {
      d.moved = true;
      select(d.card);
      audio.play('click');
      e.currentTarget.classList.add('dragging');
    }
    if (d.moved)
      e.currentTarget.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(.86)';
  }
  function drop(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    const el = e.currentTarget;
    el.style.transform = '';
    if (d.moved) {
      const under = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((n) => n.hasAttribute('data-target'));
      el.classList.remove('dragging');
      if (under && e.type === 'pointerup') play(d.card, Number(under.getAttribute('data-target')));
    } else if (e.type === 'pointerup') {
      select(chosen === d.card ? null : d.card);
      audio.play('click');
    }
  }
  const heading =
    b.mode === 'campaign'
      ? stageInfo(b.stage).sector
      : b.mode === 'gauntlet'
        ? 'Gauntlet'
        : b.difficulty;
  const active = b.last && busy ? roster[b.units[b.last.actor].id].name : null;
  const over = ['won', 'lost', 'relic'].includes(b.phase) && !busy;
  return (
    <div className="battle" data-testid="game-board" data-turn={b.turn}>
      <div className={'stage' + (busy ? ' cinematic' : '') + (card ? ' targeting' : '')}>
        <Stage battle={b} project={project} paused={paused || over || !!inspected} />
        <header className="battle-top">
          <div>
            <small>Turn</small>
            <b>{pad(b.turn)}</b>
          </div>
          <div className="battle-name">
            <strong>{heading}</strong>
            <small>{b.mode === 'campaign' ? 'Stage ' + pad(b.stage) : 'Wave ' + pad(b.wave)}</small>
          </div>
          <button
            className="icon-btn"
            aria-label="Sound effects"
            aria-pressed={progress.sfx}
            onClick={() => update({ ...progress, sfx: !progress.sfx })}
          >
            {progress.sfx ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="icon-btn" aria-label="Pause" onClick={() => pause(true)}>
            <Pause fill="currentColor" />
          </button>
        </header>
        {b.units.map((u) => (
          <div
            className={'mark ' + u.side + (valid.includes(u.index) ? ' target' : '')}
            key={u.index}
            ref={(el) => {
              marks.current[u.index] = el;
            }}
          >
            {u.hp > 0 && (
              <button
                className="unit"
                disabled={!interactive}
                data-target={u.index}
                aria-label={
                  (card ? 'Target ' : 'Inspect ') +
                  u.side +
                  ' ' +
                  roster[u.id].name +
                  ' ' +
                  u.hp +
                  ' HP'
                }
                onClick={() => (chosen !== null ? play(chosen, u.index) : inspect(u))}
              >
                <Readout u={u} />
              </button>
            )}
            {hit && (
              <div className="hits">
                {b.last?.impacts
                  .filter((h) => h.target === u.index)
                  .map((h, i) => (
                    <b key={i} className={h.amount > 0 ? 'damage' : 'buff'}>
                      {h.text}
                    </b>
                  ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="deck">
        <div className="power">
          <Zap size={19} fill="currentColor" />
          Energon{' '}
          <strong>
            {b.energy}
            <span>/10</span>
          </strong>
          <span className="gauge">
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} className={i < b.energy ? 'lit' : ''} />
            ))}
          </span>
        </div>
        <div className="stances">
          {[1, 0, 2].map((i) => {
            const u = b.units[i],
              hero = roster[u.id];
            const action = { type: 'TRANSFORM' as const, payload: i };
            return (
              <button
                key={i}
                style={accent(u.id)}
                aria-label={'Transform ' + hero.name}
                aria-pressed={u.alt}
                disabled={!interactive || !validAction(b, action)}
                onClick={() => {
                  select(null);
                  act(action);
                }}
              >
                <Repeat2 size={18} />
                <span>
                  {hero.short}
                  <small>{!u.hp ? 'Offline' : u.alt ? hero.vehicle : 'Bot mode'}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="hand">
          {b.hand.map((c, i) => {
            const { id, loadout } = b.units[c.owner],
              item = c.slot === 0 ? loadout?.weapon : c.slot === 2 ? loadout?.ability : undefined,
              a = ability(b, c),
              Icon = skillIcons[a.kind];
            return (
              <button
                key={c.owner + '-' + c.slot}
                className={
                  'card' + (a.cost > b.energy ? ' costly' : '') + (a.ultimate ? ' ultimate' : '')
                }
                aria-pressed={chosen === i}
                aria-label={a.name + ' · ' + a.cost + ' Energon · ' + a.description}
                data-card={i}
                data-owner={c.owner}
                disabled={!interactive}
                style={accent(id)}
                onPointerDown={(e) => begin(e, i)}
                onPointerMove={move}
                onPointerUp={drop}
                onPointerCancel={drop}
                onLostPointerCapture={drop}
                onClick={(e) => {
                  if (e.detail === 0) select(chosen === i ? null : i);
                }}
              >
                <Portrait id={id} />
                <span className="cost">{a.cost}</span>
                {item && <Boxes className="ult" size={16} />}
                {a.ultimate && <Crown className="ult" size={18} />}
                <span className="card-title">{a.name}</span>
                <span className="card-stat">
                  <Icon size={15} />
                  {a.power}
                  {a.hits > 1 ? ' ×' + a.hits : ''}
                </span>
              </button>
            );
          })}
          {b.hand.length === 0 && (
            <div className="empty-hand">
              {b.phase === 'enemy' ? 'Enemy turn' : 'End turn to draw four cards'}
            </div>
          )}
        </div>
        <div className="actions">
          <div aria-live="polite">
            {skill ? (
              <>
                <b>
                  {affordable
                    ? 'Tap a target'
                    : 'Need ' + (skill.cost - b.energy) + ' more Energon'}
                </b>
                <span>{skill.description}</span>
              </>
            ) : (
              <>
                <b>{active || (interactive ? 'Your turn' : 'Enemy turn')}</b>
                <span>
                  {busy
                    ? b.last?.kind === 'transform'
                      ? 'Transforming'
                      : 'Action in progress'
                    : interactive && b.hand.length
                      ? 'Tap or drag a card'
                      : b.phase === 'enemy'
                        ? 'Resolving actions'
                        : 'Draw next hand'}
                </span>
              </>
            )}
          </div>
          {skill ? (
            <button className="cancel" onClick={() => select(null)}>
              <X size={18} />
              Cancel
            </button>
          ) : (
            <button
              aria-label="End turn"
              className="primary"
              disabled={!interactive}
              onClick={() => act({ type: 'END', payload: null })}
            >
              End turn <ChevronsRight size={20} />
            </button>
          )}
        </div>
      </div>
      {paused ? (
        <PauseMenu close={() => pause(false)} />
      ) : over ? (
        <Result battle={b} />
      ) : (
        inspected && <Inspect unit={inspected} battle={b} close={() => inspect(null)} />
      )}
    </div>
  );
}
