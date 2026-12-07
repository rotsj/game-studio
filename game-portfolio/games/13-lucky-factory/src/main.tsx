import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {
  Sound,
  defaultAudio,
  registerPWA,
  readStored,
  writeStored,
  type AudioSettings,
} from './platform';
import {
  STARTERS,
  SCENARIOS,
  SYMBOLS,
  MACHINES,
  CONTRACTS,
  machineOffers,
  offers,
  validFactory,
  rent,
  symbol,
  machine,
  type Factory,
  type SymbolDef,
} from './factory';
import { cabinet, ghostHand, icon } from './art';
import { createSimulation, restoreSimulation, type FactoryAction } from './sim/kernel';

type Save = {
  v: 3;
  settings: AudioSettings;
  run: Readonly<Factory> | null;
  checkpoint?: string;
  tutorial: boolean;
  wins: number;
  losses: number;
  best: number;
  recorded: boolean;
  mastery: number[];
};

const fresh = (): Save => ({
  v: 3,
  settings: defaultAudio(),
  run: null,
  tutorial: false,
  wins: 0,
  losses: 0,
  best: 0,
  recorded: false,
  mastery: Array(6).fill(0),
});

const valid = (v: unknown): v is Save => {
  const x = v as Save;
  return (
    !!x &&
    x.v === 3 &&
    (x.run === null || validFactory(x.run)) &&
    !!x.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof x.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    ['tutorial', 'recorded'].every((k) => typeof x[k as keyof Save] === 'boolean') &&
    ['wins', 'losses', 'best'].every(
      (k) => Number.isInteger(x[k as keyof Save]) && Number(x[k as keyof Save]) >= 0,
    ) &&
    Array.isArray(x.mastery) &&
    x.mastery.length === 6 &&
    x.mastery.every((n) => Number.isInteger(n) && n >= 0)
  );
};

function draftSynergyTag(d: SymbolDef, r: Factory): { label: string; isOrder: boolean } {
  const order = CONTRACTS[Math.min(19, r.contract)].order;
  if (d.family === order) return { label: 'ORDER +2', isOrder: true };
  const sameFamily = r.bag.filter((p) => symbol(p.id).family === d.family).length;
  if (d.variant === 1 && sameFamily > 0) return { label: 'PAIR ×2', isOrder: false };
  if (d.family === 'gear' && sameFamily > 0) return { label: `GEAR +${sameFamily * 3}`, isOrder: false };
  if (d.family === 'star' && sameFamily > 0) return { label: `STAR ×${sameFamily + 1}`, isOrder: false };
  if (d.family === 'worker' && r.bag.some((p) => symbol(p.id).family === 'fruit'))
    return { label: 'FED +6¤', isOrder: false };
  if (d.family === 'tool' && r.bag.some((p) => symbol(p.id).family === 'ore'))
    return { label: 'FORGE +8¤', isOrder: false };
  if (d.family === 'fruit') return { label: '+FOOD', isOrder: false };
  if (d.family === 'power') return { label: '+CHARGE', isOrder: false };
  if (d.family === 'ore') return { label: '+METAL', isOrder: false };
  return { label: `+${d.value}¤`, isOrder: false };
}

function recommendedDraftId(choices: SymbolDef[], r: Factory): string {
  const order = CONTRACTS[Math.min(19, r.contract)].order;
  const scored = choices.map((d) => {
    let score = d.value;
    if (d.family === order) score += 5;
    if (r.bag.some((p) => symbol(p.id).family === d.family)) score += 3;
    if (d.family === 'worker' && r.bag.some((p) => symbol(p.id).family === 'fruit')) score += 4;
    if (d.family === 'tool' && r.bag.some((p) => symbol(p.id).family === 'ore')) score += 4;
    return { id: d.id, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.id ?? '';
}

function App() {
  const simulation = useRef<ReturnType<typeof createSimulation> | null>(null);
  const [s, set] = useState(() => {
    const saved = readStored('lucky-factory', fresh, valid);
    simulation.current = saved.run
      ? restoreSimulation(saved.run, saved.checkpoint)
      : createSimulation();
    return { ...saved, run: saved.run ? simulation.current.getState().entities : null };
  });
  const [screen, setScreen] = useState('menu');
  const [returnTo, setReturn] = useState('menu');
  const [kit, setKit] = useState(0);
  const [scenario, setScenario] = useState(0);
  const [inspect, setInspect] = useState<number | null>(null);
  const [replace, setReplace] = useState(0);
  const [seedText, setSeedText] = useState('');
  const [tileValues, setTileValues] = useState<Record<number, number>>({});
  const [spinAnimKey, setSpinAnimKey] = useState(0);
  const [streak, setStreak] = useState(0);
  const [firstTouchDone, setFirstTouchDone] = useState(false);

  const sound = useRef<Sound | null>(null);
  sound.current ??= new Sound(s.settings, [130.81, 164.81, 196, 261.63, 220, 164.81], 'triangle');
  const r = s.run;

  const save = (next: Save) => {
    const value = { ...next, checkpoint: next.run ? simulation.current!.save() : undefined };
    set(value);
    writeStored('lucky-factory', value);
  };

  const go = (to: string) => {
    setScreen(to);
    window.scrollTo(0, 0);
  };

  const mutate = (action: FactoryAction) => {
    if (!r) return;
    setFirstTouchDone(true);
    const result = simulation.current!.dispatch(action);
    if (result.events.length === 0) {
      save({ ...s, run: result.snapshot.entities });
      return;
    }
    const next = { ...structuredClone(s), run: result.snapshot.entities };

    next.best = Math.max(next.best, next.run!.contract);
    if (next.run!.spins >= 1 && !next.tutorial) {
      next.tutorial = true;
    }

    if (next.run!.status !== 'active' && !next.recorded) {
      next.recorded = true;
      if (next.run!.status === 'won') {
        next.wins++;
        next.mastery[next.run!.starter]++;
      } else {
        next.losses++;
      }
    }

    save(next);
    sound.current!.unlock();

    if (action.type === 'SPIN') {
      const { values } = result.events.find(event => event.type === 'SPUN')!.data as { values: Record<number, number> };
      setTileValues(values);
      setSpinAnimKey((k) => k + 1);

      const due = rent(next.run!);
      const pace = Math.max(1, Math.ceil(due / 4));
      if (next.run!.lastPayout >= pace) {
        setStreak((c) => c + 1);
      } else {
        setStreak(0);
      }

      if (next.run!.status === 'lost') {
        sound.current!.fail();
      } else {
        sound.current!.crank();
        const scoringTiles = Object.values(values).filter((v) => v > 0);
        const steps = Math.min(scoringTiles.length, 8);
        for (let i = 0; i < steps; i++) {
          setTimeout(() => sound.current?.comboStep(i, 261.63), 60 + i * 48);
        }
      }
    } else if (next.run!.status === 'lost') {
      sound.current!.fail();
    } else {
      sound.current!.comboStep(Math.min(streak, 6), 220);
    }
  };

  const start = (mode: Factory['mode'] = 'campaign') => {
    const seed =
      mode === 'daily'
        ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
        : seedText.trim()
          ? Number(seedText) >>> 0
          : crypto.getRandomValues(new Uint32Array(1))[0] % 1e8;
    setTileValues({});
    setStreak(0);
    setFirstTouchDone(false);
    simulation.current = createSimulation(seed);
    const { snapshot } = simulation.current.dispatch({
      type: 'START',
      payload: { starter: mode === 'daily' ? seed % 6 : kit, scenario: mode === 'daily' ? seed % 12 : scenario, mode },
    });
    save({ ...s, run: snapshot.entities, recorded: false });
    sound.current!.unlock();
    go('game');
  };

  useEffect(() => {
    sound.current!.settings = s.settings;
    if (screen === 'game') sound.current!.resume();
    else sound.current!.stop();
    const hide = () => {
      if (document.hidden && screen === 'game') go('pause');
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [screen, s.settings]);

  useEffect(() => () => sound.current?.dispose(), []);

  const settings = () => {
    setReturn(screen);
    go('settings');
  };

  const restart = () => {
    if (r) {
      setTileValues({});
      setStreak(0);
      setFirstTouchDone(false);
      const { snapshot } = simulation.current!.dispatch({
        type: 'START', payload: { starter: r.starter, scenario: r.scenario, mode: r.mode },
      });
      save({ ...s, run: snapshot.entities, recorded: false });
      go('game');
    }
  };

  const backButton = (
    <button data-testid="back" onClick={() => go(returnTo)}>
      Back
    </button>
  );

  const inspectedPiece = r && inspect !== null ? r.bag.find((p) => p.uid === inspect) : null;
  const inspectedFamily = inspectedPiece ? symbol(inspectedPiece.id).family : null;

  return (
    <main className={s.settings.reducedMotion ? 'quiet' : ''}>
      {screen === 'menu' ? (
        <section className="menu">
          <div className="menu-top">
            <span className="eyebrow">BAUHAUS ASSEMBLY · 13</span>
            {s.best > 0 && <span className="eyebrow mono">BEST {s.best}/20</span>}
          </div>
          <h1>
            LUCKY
            <br />
            <i>FACTORY</i>
          </h1>
          <div className="cabinet-art" dangerouslySetInnerHTML={{ __html: cabinet }} />
          <p className="tagline">
            Draft parts, wire synergies, and meet escalating assembly contracts before rent comes due.
          </p>
          {r && (
            <button data-testid="continue" className="primary" onClick={() => go('game')}>
              <span>Continue shift</span>
              <span className="mono">CONTRACT {r.contract + 1}/20</span>
            </button>
          )}
          <button data-testid="new-game" className="signal" onClick={() => start()}>
            <span>Start a factory</span>
            <span className="mono">PLAY →</span>
          </button>
          <div className="duo">
            <button onClick={() => start('daily')}>Daily shift</button>
            <button onClick={() => start('endless')}>Endless shift</button>
          </div>
          <div className="setup">
            <label>
              Workshop
              <select value={kit} onChange={(e) => setKit(Number(e.target.value))}>
                {STARTERS.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Charter
              <select value={scenario} onChange={(e) => setScenario(Number(e.target.value))}>
                {SCENARIOS.map((n, i) => (
                  <option key={n.name} value={i}>
                    {n.name}
                  </option>
                ))}
              </select>
            </label>
            <p>{SCENARIOS[scenario].detail}</p>
            <label className="seed-label">
              Seed
              <input
                data-testid="seed"
                inputMode="numeric"
                value={seedText}
                onChange={(e) => setSeedText(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                placeholder="Random"
              />
            </label>
          </div>
          <button className="surface-btn" onClick={() => go('almanac')}>
            <span>Parts &amp; records</span>
            <span className="mono">72 · 40</span>
          </button>
          <div className="duo">
            <button data-testid="settings" onClick={settings}>
              Settings
            </button>
            <button
              data-testid="credits"
              onClick={() => {
                setReturn('menu');
                go('credits');
              }}
            >
              Credits
            </button>
          </div>
        </section>
      ) : screen === 'game' && r ? (
        <div className="game-shell">
          <header>
            <div className="brand">
              <span className="brand-mark" aria-hidden="true">
                LF
              </span>
              <strong>LUCKY FACTORY</strong>
            </div>
            <div className="header-actions">
              <button
                className="icon-btn"
                aria-label={s.settings.sfx ? 'Mute sound effects' : 'Enable sound effects'}
                onClick={() => {
                  const nextSfx = !s.settings.sfx;
                  save({ ...s, settings: { ...s.settings, sfx: nextSfx } });
                }}
              >
                {s.settings.sfx ? '♪' : '×'}
              </button>
              <button
                className="icon-btn"
                data-testid="pause"
                aria-label="Pause"
                onClick={() => go('pause')}
              >
                Ⅱ
              </button>
            </div>
          </header>

          {/* TOP CONTRACT TICKER BANNER */}
          {(() => {
            const due = rent(r);
            const pct = Math.max(0, Math.min(100, Math.round((r.cash / Math.max(1, due)) * 100)));
            const shiftInCycle = r.spins % 4;
            const orderFamily = CONTRACTS[Math.min(19, r.contract)].order;
            const behind = r.status === 'lost' || r.cash < 0 || (r.cash < due && shiftInCycle >= 2);
            return (
              <section className="ticker" aria-label="Contract status">
                <div className="ticker-top">
                  <span className="ticker-contract">
                    CONTRACT {String(r.contract + 1).padStart(2, '0')}/20
                  </span>
                  <div className="shift-pips" aria-label={`Shift ${shiftInCycle + 1} of 4`}>
                    <span>SHIFT {shiftInCycle + 1}/4</span>
                    {[0, 1, 2, 3].map((idx) => (
                      <i
                        key={idx}
                        className={
                          'pip ' +
                          (idx < shiftInCycle ? 'done' : idx === shiftInCycle ? 'current' : '')
                        }
                      />
                    ))}
                  </div>
                  <span className="order-chip" title={`Priority order: ${orderFamily} (+2 coins each)`}>
                    <span className="mini-icon" dangerouslySetInnerHTML={{ __html: icon(orderFamily) }} />
                    +2¤
                  </span>
                </div>
                <div className="ticker-main">
                  <strong className={'cash-readout ' + (behind ? 'behind' : '')}>
                    {r.cash < 0 ? `-¤${-r.cash}` : `¤${r.cash}`}
                  </strong>
                  <span className="due-readout">DUE ¤{due}</span>
                </div>
                <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className={'progress-fill ' + (behind ? 'behind' : '')} style={{ width: `${pct}%` }} />
                </div>
                <div className="ticker-meta">
                  <span>{SCENARIOS[r.scenario].name.toUpperCase()}</span>
                  {streak >= 2 ? (
                    <span className={'chain-badge ' + (streak >= 4 ? 'hot' : '')}>
                      PACE ×{streak}
                    </span>
                  ) : (
                    <span>LAST +¤{r.lastPayout}</span>
                  )}
                </div>
              </section>
            );
          })()}

          {/* 4x3 ASSEMBLY GRID */}
          <section className="reel" data-testid="game-board">
            {Array.from({ length: 12 }, (_, i) => {
              const p = r.bag.find((part) => part.uid === r.board[i]);
              const d = p ? symbol(p.id) : null;
              const val = p ? tileValues[p.uid] : undefined;
              const isLinked =
                !!d && !!inspectedFamily && d.family === inspectedFamily;
              return (
                <button
                  key={`${i}-${spinAnimKey}`}
                  className={
                    'symbol ' +
                    (d ? '' : 'empty ') +
                    (val && val > 0 ? 'fired ' : '') +
                    (isLinked ? 'linked' : '')
                  }
                  aria-label={d ? `${d.name}, ${d.description}` : 'Empty slot'}
                  disabled={!p}
                  onClick={() => setInspect(p?.uid ?? null)}
                >
                  {d ? (
                    <>
                      {val !== undefined && val > 0 && (
                        <span className={'tile-payout ' + (val >= 6 ? 'big' : '')}>+{val}</span>
                      )}
                      <span className="tile-icon" dangerouslySetInnerHTML={{ __html: icon(d.family) }} />
                      <small>{d.name}</small>
                    </>
                  ) : (
                    <span>+</span>
                  )}
                </button>
              );
            })}
          </section>

          {/* RESOURCE STOCK & 4-SOCKET MACHINE BELT */}
          <div className="stock">
            <span className="stock-pill">
              <span>FOOD</span>
              <b>{r.stock.fruit}</b>
            </span>
            <span className="stock-pill">
              <span>CHARGE</span>
              <b>{r.stock.power}</b>
            </span>
            <span className="stock-pill">
              <span>METAL</span>
              <b>{r.stock.ore}</b>
            </span>
          </div>

          <div className="machine-belt">
            {Array.from({ length: 4 }, (_, i) => (
              <button
                key={i}
                className={replace === i ? 'selected' : ''}
                onClick={() => setReplace(i)}
                title={r.machines[i] ? machine(r.machines[i]).description : 'Empty machine slot'}
              >
                <b>M{i + 1}</b>
                <small>{r.machines[i] ? machine(r.machines[i]).name : 'Empty'}</small>
              </button>
            ))}
          </div>

          {/* BOTTOM STICKY ACTION DRAWER */}
          {r.status === 'active' ? (
            <section className="action-drawer">
              {r.drafts > 0 ? (
                <>
                  <div className="section-title">
                    <span>DRAFT PART</span>
                    <span className="mono">
                      BAG {r.bag.length}/{SCENARIOS[r.scenario].capacity}
                    </span>
                  </div>
                  {(() => {
                    const currentOffers = offers(r);
                    const recId = recommendedDraftId(currentOffers, r);
                    const showGhost = r.spins === 0 && !firstTouchDone && !s.tutorial;
                    return (
                      <div className="choices">
                        {currentOffers.map((d) => {
                          const tag = draftSynergyTag(d, r);
                          const isRec = showGhost && d.id === recId;
                          return (
                            <button
                              key={d.id}
                              data-draft={d.id}
                              className={isRec ? 'recommended' : ''}
                              disabled={r.bag.length >= SCENARIOS[r.scenario].capacity}
                              onClick={() => mutate({ type: 'CHOOSE_DRAFT', payload: { id: d.id } })}
                            >
                              <span className={'synergy-tag ' + (tag.isOrder ? 'order' : '')}>
                                {tag.label}
                              </span>
                              <span
                                className="card-icon"
                                dangerouslySetInnerHTML={{ __html: icon(d.family) }}
                              />
                              <strong>{d.name}</strong>
                              <small>{d.description}</small>
                              {isRec && (
                                <span
                                  className="ghost-hand"
                                  aria-hidden="true"
                                  dangerouslySetInnerHTML={{ __html: ghostHand }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                  <div className="duo">
                    <button data-skip="part" onClick={() => mutate({ type: 'SKIP_DRAFT', payload: {} })}>
                      Skip
                    </button>
                    <button
                      disabled={r.cash < 4 + r.rerolls * 2}
                      onClick={() => mutate({ type: 'REROLL', payload: {} })}
                    >
                      Reroll ¤{4 + r.rerolls * 2}
                    </button>
                  </div>
                </>
              ) : r.machineCredits > 0 ? (
                <>
                  <div className="section-title">
                    <span>CONTRACT PAID · PICK MACHINE</span>
                  </div>
                  {r.machines.length === 4 && (
                    <p className="hint">
                      Replaces socket M{replace + 1}. Tap a socket above to change.
                    </p>
                  )}
                  <div className="machine-choices">
                    {machineOffers(r).map((m) => (
                      <button
                        key={m.id}
                        data-machine={m.id}
                        onClick={() => mutate({ type: 'ADD_MACHINE', payload: { id: m.id, replace } })}
                      >
                        <strong>{m.name}</strong>
                        <small>{m.description}</small>
                      </button>
                    ))}
                  </div>
                  <button data-skip="machine" onClick={() => mutate({ type: 'SKIP_DRAFT', payload: {} })}>
                    Keep this engine
                  </button>
                </>
              ) : (
                <>
                  <div className="lever-row">
                    <button
                      className="bag-pill"
                      onClick={() => go('bag')}
                      aria-label={`Bag · ${r.bag.length} parts`}
                    >
                      <span>Bag · {r.bag.length}</span>
                      <small>/{SCENARIOS[r.scenario].capacity} MAX</small>
                    </button>
                    <button
                      className="lever"
                      data-testid="spin"
                      onClick={() => mutate({ type: 'SPIN', payload: {} })}
                    >
                      <span>RUN SHIFT</span>
                      <span>▶</span>
                      {r.spins === 0 && !s.tutorial && (
                        <span
                          className="ghost-hand"
                          aria-hidden="true"
                          dangerouslySetInnerHTML={{ __html: ghostHand }}
                        />
                      )}
                    </button>
                  </div>
                  <p className="dispatch" role="status">
                    {r.log[0]}
                  </p>
                </>
              )}
            </section>
          ) : (
            <section className="result" data-testid="result">
              <span className="eyebrow">
                {r.status === 'won' ? '20/20 CONTRACTS CLEARED' : 'INSOLVENCY REPORT'}
              </span>
              <h2>{r.status === 'won' ? 'A working wonder.' : 'Just short of quota.'}</h2>
              <p>
                {r.status === 'won'
                  ? `All 20 contracts paid. ${r.cash} coins remain in treasury.`
                  : `Contract ${r.contract + 1} missed by ¤${-r.cash}. Trim weak parts or target the Priority Order (+2¤).`}
              </p>
              <div className="result-stats">
                <div className="result-stat">
                  <span>Contract</span>
                  <b>{r.contract + (r.status === 'won' ? 0 : 1)}/20</b>
                </div>
                <div className="result-stat">
                  <span>{r.status === 'won' ? 'Treasury' : 'Shortfall'}</span>
                  <b>{r.status === 'won' ? `¤${r.cash}` : `-¤${-r.cash}`}</b>
                </div>
                <div className="result-stat">
                  <span>Best</span>
                  <b>{s.best}/20</b>
                </div>
              </div>
              {r.status === 'won' && (
                <button
                  className="primary"
                  data-testid="endless-continue"
                  onClick={() => {
                    mutate({ type: 'CONTINUE_ENDLESS', payload: {} });
                    go('game');
                  }}
                >
                  <span>Keep running · endless</span>
                  <span className="mono">∞</span>
                </button>
              )}
              <button className="signal" data-testid="restart" onClick={restart}>
                <span>Instant retry · same seed</span>
                <span className="mono">↻</span>
              </button>
              <button onClick={() => go('menu')}>New workshop</button>
            </section>
          )}

          {inspect !== null && (
            <div className="modal" onClick={() => setInspect(null)}>
              <section className="paper" onClick={(e) => e.stopPropagation()}>
                {(() => {
                  const p = r.bag.find((part) => part.uid === inspect);
                  if (!p) return null;
                  const d = symbol(p.id);
                  return (
                    <>
                      <span className="eyebrow">{d.family.toUpperCase()}</span>
                      <h2>{d.name}</h2>
                      <p>{d.description}</p>
                      <p className="mono">
                        {p.age} shifts · {p.stored} stored ¤
                      </p>
                      <button
                        className="signal"
                        disabled={r.removals === 0 || r.bag.length <= 3}
                        onClick={() => {
                          mutate({ type: 'REMOVE_SYMBOL', payload: { uid: p.uid } });
                          setInspect(null);
                        }}
                      >
                        Remove · {r.removals} tokens left
                      </button>
                    </>
                  );
                })()}
                <button onClick={() => setInspect(null)}>Close</button>
              </section>
            </div>
          )}
        </div>
      ) : screen === 'pause' ? (
        <section className="paper">
          <span className="eyebrow">SHIFT PAUSED</span>
          <h2>Tools down.</h2>
          <button className="primary" data-testid="resume" onClick={() => go('game')}>
            Resume production
          </button>
          <button data-testid="restart" onClick={restart}>
            Instant retry · same seed
          </button>
          <button data-testid="settings" onClick={settings}>
            Settings
          </button>
          <button onClick={() => go('almanac')}>Part handbook</button>
          <button onClick={() => go('menu')}>Front door</button>
        </section>
      ) : screen === 'settings' ? (
        <section className="paper">
          <span className="eyebrow">WORKSHOP AUDIO &amp; MOTION</span>
          <h2>Settings</h2>
          {(['music', 'sfx', 'reducedMotion'] as const).map((k) => (
            <label className="toggle" key={k}>
              {k === 'music'
                ? 'Factory tune'
                : k === 'sfx'
                  ? 'Mechanical chimes'
                  : 'Reduced motion'}
              <input
                type="checkbox"
                data-testid={k}
                checked={s.settings[k]}
                onChange={(e) => save({ ...s, settings: { ...s.settings, [k]: e.target.checked } })}
              />
            </label>
          ))}
          {backButton}
        </section>
      ) : screen === 'bag' && r ? (
        <section className="paper">
          <span className="eyebrow">BAG INVENTORY · {r.bag.length}/{SCENARIOS[r.scenario].capacity}</span>
          <h2>Keep the tightest parts.</h2>
          <p className="mono">
            {r.removals} removal tokens · min 3 parts
          </p>
          <div className="bag-list">
            {r.bag.map((p) => (
              <article key={p.uid}>
                <span dangerouslySetInnerHTML={{ __html: icon(symbol(p.id).family) }} />
                <div>
                  <strong>{symbol(p.id).name}</strong>
                  <small>{symbol(p.id).description}</small>
                </div>
                <button
                  data-remove={p.uid}
                  disabled={!r.removals || r.bag.length <= 3}
                  onClick={() => mutate({ type: 'REMOVE_SYMBOL', payload: { uid: p.uid } })}
                >
                  −
                </button>
              </article>
            ))}
          </div>
          <button className="primary" data-testid="back" onClick={() => go('game')}>
            Back to assembly
          </button>
        </section>
      ) : screen === 'almanac' ? (
        <section className="paper">
          <span className="eyebrow">FACTORY ALMANAC</span>
          <h2>Parts &amp; Machines</h2>
          <p className="mono">
            {s.wins} wins · {s.losses} losses · best {s.best}/20
          </p>
          <p>{STARTERS.map((n, i) => `${n}: ${s.mastery[i]}`).join(' · ')}</p>
          <h3>72 parts</h3>
          {SYMBOLS.map((d) => (
            <details key={d.id}>
              <summary>{d.name}</summary>
              <p>{d.description}</p>
            </details>
          ))}
          <h3>40 machines</h3>
          {MACHINES.map((m) => (
            <details key={m.id}>
              <summary>{m.name}</summary>
              <p>{m.description}</p>
            </details>
          ))}
          <button data-testid="back" onClick={() => go(r ? 'game' : 'menu')}>
            Back
          </button>
        </section>
      ) : (
        <section className="paper">
          <span className="eyebrow">BAUHAUS ASSEMBLY LINE</span>
          <h2>Lucky Factory</h2>
          <p>
            A portrait economic roguelite with 72 parts, 40 scoped machines, 12 charters, and 20
            escalating contracts.
          </p>
          <p>
            All SVG artwork and synthesized WebAudio chimes are generated locally. Offline-ready PWA
            with no ads or tracking.
          </p>
          {backButton}
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
registerPWA();
