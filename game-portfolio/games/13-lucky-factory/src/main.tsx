import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {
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
  type ShiftReceipt,
  type SymbolDef,
} from './factory';
import { WorkshopSound } from './sound';
import {
  CueLine,
  Inspector,
  LineFace,
  MachineLead,
  Plate,
  Receipt,
} from './catalogue';
import {
  createSimulation,
  restoreSimulation,
  type FactoryAction,
} from './sim/kernel';

type Save = {
  v: 3;
  settings: AudioSettings;
  run: Readonly<Factory> | null;
  checkpoint?: string;
  receipt?: ShiftReceipt;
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
    ['tutorial', 'recorded'].every(
      (k) => typeof x[k as keyof Save] === 'boolean',
    ) &&
    ['wins', 'losses', 'best'].every(
      (k) =>
        Number.isInteger(x[k as keyof Save]) && Number(x[k as keyof Save]) >= 0,
    ) &&
    Array.isArray(x.mastery) &&
    x.mastery.length === 6 &&
    x.mastery.every((n) => Number.isInteger(n) && n >= 0)
  );
};

function draftSynergyTag(
  d: SymbolDef,
  r: Factory,
): { label: string; isOrder: boolean } {
  const order = CONTRACTS[Math.min(19, r.contract)].order;
  if (d.family === order) return { label: 'ORDER +2', isOrder: true };
  const sameFamily = r.bag.filter(
    (p) => symbol(p.id).family === d.family,
  ).length;
  if (d.variant === 1 && sameFamily > 0)
    return { label: 'PAIR ×2', isOrder: false };
  if (d.family === 'gear' && sameFamily > 0)
    return { label: `GEAR +${sameFamily * 3}`, isOrder: false };
  if (d.family === 'star' && sameFamily > 0)
    return { label: `STAR ×${sameFamily + 1}`, isOrder: false };
  if (
    d.family === 'worker' &&
    r.bag.some((p) => symbol(p.id).family === 'fruit')
  )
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
    if (
      d.family === 'worker' &&
      r.bag.some((p) => symbol(p.id).family === 'fruit')
    )
      score += 4;
    if (d.family === 'tool' && r.bag.some((p) => symbol(p.id).family === 'ore'))
      score += 4;
    return { id: d.id, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.id ?? '';
}

function usableReceipt(receipt?: ShiftReceipt) {
  return (
    receipt &&
    Array.isArray(receipt.records) &&
    receipt.records.every(
      (rec) =>
        rec &&
        Array.isArray(rec.slots) &&
        rec.slots.every(Number.isInteger) &&
        typeof rec.label === 'string' &&
        typeof rec.detail === 'string' &&
        Number.isFinite(rec.coins) &&
        [
          'draw',
          'supply',
          'part',
          'machine',
          'charter',
          'order',
          'rent',
        ].includes(rec.kind) &&
        [
          'belt',
          'stamp',
          'coin',
          'motor',
          'latch',
          'tear',
          'rent',
          'fail',
          'switch',
        ].includes(rec.cue),
    ) &&
    receipt.values &&
    Object.values(receipt.values).every(Number.isFinite) &&
    (!receipt.draw ||
      (Array.isArray(receipt.draw) &&
        receipt.draw.every(
          (p) => p && Number.isInteger(p.uid) && !!symbol(p.id),
        )))
  );
}

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function App() {
  const simulation = useRef<ReturnType<typeof createSimulation> | null>(null);
  const [s, set] = useState<Save>(() => {
    const saved = readStored('lucky-factory', fresh, valid);
    simulation.current = saved.run
      ? restoreSimulation(saved.run, saved.checkpoint)
      : createSimulation();
    return {
      ...saved,
      receipt: usableReceipt(saved.receipt) ? saved.receipt : undefined,
      run: saved.run ? simulation.current.getState().entities : null,
    };
  });
  const committed = useRef(s);
  const [screen, setScreen] = useState('menu');
  const [returnTo, setReturn] = useState('menu');
  const [kit, setKit] = useState(0);
  const [scenario, setScenario] = useState(0);
  const [inspect, setInspect] = useState<number | null>(null);
  const [replace, setReplace] = useState(0);
  const [seedText, setSeedText] = useState('');
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [historyInfo, setHistoryInfo] = useState<string | null>(null);
  const [machineInfo, setMachineInfo] = useState<string | null>(null);
  const [lastDraft, setLastDraft] = useState('');
  const [pulse, setPulse] = useState(0);
  const systemQuiet = useMedia('(prefers-reduced-motion: reduce)');
  const desk = useMedia('(min-width: 720px)');
  const quiet = s.settings.reducedMotion || systemQuiet;
  const receipt = s.receipt;
  const active = receipt?.records[step];
  const replay = (i: number) => {
    setRunning(false);
    setStep(i);
    setPulse((n) => n + 1);
  };
  useEffect(() => {
    if (!running || screen !== 'game' || !receipt) return;
    if (step >= receipt.records.length - 1) {
      setRunning(false);
      return;
    }
    const timer = window.setTimeout(() => setStep((i) => i + 1), 180);
    return () => clearTimeout(timer);
  }, [step, running, screen, receipt]);
  useEffect(() => {
    if (active && screen === 'game') void sound.current?.cue(active.cue);
  }, [active, screen, pulse]);
  const [streak, setStreak] = useState(0);
  const [firstTouchDone, setFirstTouchDone] = useState(false);

  const sound = useRef<WorkshopSound | null>(null);
  sound.current ??= new WorkshopSound();
  const r = s.run;
  const currentOffers = useMemo(() => (r?.drafts ? offers(r) : []), [r]);

  const save = (next: Save) => {
    const value = {
      ...next,
      checkpoint: next.run ? simulation.current!.save() : undefined,
    };
    committed.current = value;
    set(value);
    writeStored('lucky-factory', value);
  };

  const go = (to: string) => {
    setScreen(to);
    window.scrollTo(0, 0);
  };

  const mutate = (action: FactoryAction) => {
    // A second activation may arrive before React replaces the old control.
    if (!r || committed.current !== s) return;
    setFirstTouchDone(true);
    const result = simulation.current!.dispatch(action);
    if (result.events.length === 0) {
      save({ ...s, run: result.snapshot.entities });
      return;
    }
    const next = {
      ...s,
      mastery: [...s.mastery],
      run: result.snapshot.entities,
    };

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

    if (action.type === 'SPIN') {
      next.receipt = result.events.find((event) => event.type === 'SPUN')!
        .data as ShiftReceipt;
    }
    save(next);
    sound.current!.unlock();

    if (action.type === 'SPIN') {
      setLastDraft('');
      setStep(0);
      setRunning(true);
      setPulse((n) => n + 1);
      const due = rent(next.run!);
      const pace = Math.max(1, Math.ceil(due / 4));
      if (next.run!.lastPayout >= pace) {
        setStreak((c) => c + 1);
      } else {
        setStreak(0);
      }
    } else {
      if (action.type === 'REMOVE_SYMBOL') {
        setStep(-1);
        setRunning(false);
      }
      if (action.type === 'CHOOSE_DRAFT')
        setLastDraft(symbol(action.payload.id).name);
      void sound.current!.cue(
        action.type === 'REMOVE_SYMBOL'
          ? 'tear'
          : action.type === 'ADD_MACHINE'
            ? 'motor'
            : 'stamp',
      );
    }
  };

  const start = (mode: Factory['mode'] = 'campaign') => {
    const seed =
      mode === 'daily'
        ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
        : seedText.trim()
          ? Number(seedText) >>> 0
          : crypto.getRandomValues(new Uint32Array(1))[0] % 1e8;
    setStep(-1);
    setRunning(false);
    setLastDraft('');
    setInspect(null);
    setLedgerOpen(false);
    setReplace(0);
    setHistoryInfo(null);
    setMachineInfo(null);
    setStreak(0);
    setFirstTouchDone(false);
    simulation.current = createSimulation(seed);
    const { snapshot } = simulation.current.dispatch({
      type: 'START',
      payload: {
        starter: mode === 'daily' ? seed % 6 : kit,
        scenario: mode === 'daily' ? seed % 12 : scenario,
        mode,
      },
    });
    save({ ...s, run: snapshot.entities, receipt: undefined, recorded: false });
    sound.current!.unlock();
    go('game');
  };

  useEffect(() => {
    sound.current!.board(
      screen === 'game',
      s.settings,
      r?.contract ?? 0,
      r?.status === 'lost',
    );
    const hide = () => {
      if (document.hidden && screen === 'game') go('pause');
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [screen, s.settings, r?.contract, r?.status]);

  useEffect(() => () => sound.current?.dispose(), []);

  const settings = () => {
    setReturn(screen);
    go('settings');
  };

  const restart = () => {
    if (r) {
      setStep(-1);
      setRunning(false);
      setLastDraft('');
      setInspect(null);
      setLedgerOpen(false);
      setReplace(0);
      setHistoryInfo(null);
      setMachineInfo(null);
      setStreak(0);
      setFirstTouchDone(false);
      const { snapshot } = simulation.current!.dispatch({
        type: 'START',
        payload: { starter: r.starter, scenario: r.scenario, mode: r.mode },
      });
      save({
        ...s,
        run: snapshot.entities,
        receipt: undefined,
        recorded: false,
      });
      go('game');
    }
  };

  const backButton = (
    <button data-testid="back" onClick={() => go(returnTo)}>
      Back
    </button>
  );

  const inspectedPiece =
    r && inspect !== null ? r.bag.find((p) => p.uid === inspect) : null;
  const billed = receipt?.records.at(-1);
  const due =
    r?.status === 'won'
      ? (r.paid.at(-1) ?? 0)
      : r?.status === 'lost' && billed?.kind === 'rent'
        ? -billed.coins
        : r
          ? rent(r)
          : 0;
  const shift = r?.status === 'active' ? (r.spins % 4) + 1 : 4;
  const dueSoon = r && r.cash < due && r.spins % 4 >= 2;
  const busyMachine = active?.machineId;
  const drawn = active && Array.isArray(receipt?.draw) ? receipt.draw : null;
  const activeSlots = active?.kind === 'draw' ? [] : (active?.slots ?? []);
  const room =
    r && r.contract >= 12
      ? 'dispatch'
      : r && r.contract >= 5
        ? 'pressroom'
        : 'flywheel';
  return (
    <main
      className={quiet ? 'quiet' : ''}
      data-room={screen === 'game' ? room : 'flywheel'}
    >
      {screen === 'menu' ? (
        <section className="menu">
          <div className="cover">
            <div className="cover-index">
              <span>Workshop catalogue</span>
              <span>VOL. 13</span>
            </div>
            <h1>
              Lucky
              <br />
              <i>Factory</i>
            </h1>
            <img
              className="cover-press"
              src="./workshop/press.svg"
              alt="Illustrated stamping press with flywheel and conveyor"
            />
            <div className="fig">
              <span>FIG. 01</span> Automatic assembly line
            </div>
          </div>
          <div className="menu-controls">
            <span className="overline">Production office</span>
            <h2>Open a workshop</h2>
            <p className="tagline">
              Draft parts, run the line and pay rent every four shifts. Clear
              twenty contracts to finish your factory.
            </p>
            {r && (
              <button
                data-testid="continue"
                className="primary"
                onClick={() => go('game')}
              >
                <span>Continue shift</span>
                <span className="mono">CONTRACT {r.contract + 1}/20</span>
              </button>
            )}
            <button
              data-testid="new-game"
              className="signal"
              onClick={() => start()}
            >
              <span>Start a factory</span>
              <span className="mono">PLAY →</span>
            </button>
            <div className="duo">
              <button onClick={() => start('daily')}>Daily shift</button>
              <button onClick={() => start('endless')}>Endless shift</button>
            </div>
            <div className="setup">
              <label>
                <Plate id={'starter-' + kit} /> Workshop
                <select
                  value={kit}
                  onChange={(e) => setKit(Number(e.target.value))}
                >
                  {STARTERS.map((n, i) => (
                    <option key={n} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <Plate id={'charter-' + scenario} /> Charter
                <select
                  value={scenario}
                  onChange={(e) => setScenario(Number(e.target.value))}
                >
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
                  onChange={(e) =>
                    setSeedText(
                      e.target.value.replace(/[^0-9]/g, '').slice(0, 10),
                    )
                  }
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
          </div>
        </section>
      ) : screen === 'game' && r ? (
        <div className="game-shell">
          <header className="mast">
            <div className="brand">
              <img src="./icon.svg" alt="" />
              <div>
                <span className="overline">Assembly works</span>
                <strong>Lucky Factory</strong>
              </div>
            </div>
            <div className="header-actions">
              <button
                className="mobile-receipt"
                aria-label="Shift receipt"
                onClick={() => setLedgerOpen(true)}
              >
                <svg
                  className="control-icon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M5 3h14v18l-3-2-2 2-2-2-3 2-4-2Z" fill="none" />
                  <path d="M8 8h8m-8 4h8m-8 4h5" />
                </svg>
              </button>
              <button
                aria-label={
                  s.settings.sfx ? 'Mute sound effects' : 'Enable sound effects'
                }
                onClick={() =>
                  save({
                    ...s,
                    settings: { ...s.settings, sfx: !s.settings.sfx },
                  })
                }
              >
                <svg
                  viewBox="0 0 24 24"
                  className="control-icon"
                  aria-hidden="true"
                >
                  <path d="M3 9h4l5-4v14l-5-4H3Z" />
                  {s.settings.sfx ? (
                    <path d="M16 8q5 4 0 8m3-11q8 7 0 14" fill="none" />
                  ) : (
                    <path d="m16 9 5 6m0-6-5 6" fill="none" />
                  )}
                </svg>
              </button>
              <button
                data-testid="pause"
                aria-label="Pause"
                onClick={() => go('pause')}
              >
                <i className="pause-icon" aria-hidden="true" />
              </button>
              <button
                className="bag-launch"
                onClick={() => go('bag')}
                aria-label={`Bag · ${r.bag.length} parts`}
              >
                Bag <b>{r.bag.length}</b>
              </button>
            </div>
          </header>
          <div className="work-area">
            <div className="bench">
              {active?.machineId && !quiet && (
                <MachineLead key={pulse + '-' + step} record={active} />
              )}
              <section
                className={'ticker ' + (dueSoon ? 'danger' : '')}
                aria-label="Contract status"
              >
                <div>
                  <small>Contract</small>
                  <b>
                    {String(r.status === 'won' ? 20 : r.contract + 1).padStart(
                      2,
                      '0',
                    )}
                    <em>{r.mode === 'endless' ? ' / ∞' : ' / 20'}</em>
                  </b>
                </div>
                <div>
                  <small>
                    {r.status === 'won'
                      ? 'Rent paid'
                      : r.status === 'lost'
                        ? 'Rent billed'
                        : 'Rent due'}
                  </small>
                  <b>¤{due}</b>
                </div>
                <div>
                  <small>Cash</small>
                  <b>{r.cash < 0 ? '−¤' + -r.cash : '¤' + r.cash}</b>
                </div>
                <div className="shift-meter">
                  <small>Shift {shift}/4</small>
                  <div>
                    {[0, 1, 2, 3].map((i) => (
                      <i key={i} className={i < shift ? 'lit' : ''} />
                    ))}
                  </div>
                </div>
              </section>
              <section className={'station ' + (running ? 'working' : '')}>
                <div className="section-title">
                  <h2>
                    <i className="station-lamp" />
                    Assembly line
                  </h2>
                  <span className="priority">
                    <LineFace
                      id={CONTRACTS[Math.min(19, r.contract)].order + '-0'}
                    />{' '}
                    Order +2¤
                  </span>
                </div>
                <div className="reel" data-testid="game-board">
                  {Array.from({ length: 12 }, (_, i) => {
                    const uid = drawn ? drawn[i]?.uid : r.board[i],
                      p = r.bag.find((piece) => piece.uid === uid);
                    const d = drawn?.[i]
                      ? symbol(drawn[i].id)
                      : p
                        ? symbol(p.id)
                        : null;
                    const retired = receipt?.records.find(
                      (rec) =>
                        rec.kind === 'part' &&
                        rec.slots[0] === i &&
                        rec.cue === 'tear',
                    );
                    const val = receipt?.values[uid];
                    return (
                      <button
                        key={i}
                        className={
                          'symbol ' +
                          (!d ? 'empty ' : '') +
                          (activeSlots.includes(i) ? 'current ' : '') +
                          (inspect !== null && uid === inspect
                            ? 'selected'
                            : '')
                        }
                        disabled={!d}
                        data-family={d?.family}
                        aria-label={
                          d
                            ? `${d.name}, ${d.description}`
                            : retired
                              ? 'Retired ' + retired.label
                              : 'Empty slot'
                        }
                        onClick={(event) => {
                          event.currentTarget.focus({ preventScroll: true });
                          if (d && (!p || d.id !== p.id)) setHistoryInfo(d.id);
                          else setInspect(uid);
                        }}
                      >
                        <span className="slot-id">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {d ? (
                          <>
                            <span
                              key={r.spins}
                              className={
                                running && step === 0 ? 'drawn-part' : ''
                              }
                              style={{ animationDelay: i * 9 + 'ms' }}
                            >
                              <LineFace id={d.id} />
                            </span>
                            <small>{d.name}</small>
                            {val !== undefined && val > 0 && (
                              <span className="tile-payout">+{val}</span>
                            )}
                          </>
                        ) : (
                          <>
                            <b className="socket">⊕</b>
                            <small>{retired ? 'Retired' : 'Open'}</small>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="belt-track" aria-hidden="true" />
                <div className="stock">
                  <span>Stores</span>
                  {(['fruit', 'power', 'ore'] as const).map((id, i) => (
                    <span key={id}>
                      <i className={'lamp lamp-' + i} />
                      {['Food', 'Charge', 'Metal'][i]} <b>{r.stock[id]}</b>
                    </span>
                  ))}
                </div>
              </section>
              <div className="machine-belt" aria-label="Machine sockets">
                {Array.from({ length: 4 }, (_, i) => {
                  const m = r.machines[i] ? machine(r.machines[i]) : null;
                  return (
                    <button
                      key={i}
                      title={m?.description ?? 'Empty machine socket'}
                      className={
                        (r.machineCredits &&
                        r.machines.length === 4 &&
                        replace === i
                          ? 'selected '
                          : '') +
                        (busyMachine && m?.id === busyMachine
                          ? 'actuating'
                          : '')
                      }
                      onClick={(event) => {
                        event.currentTarget.focus({ preventScroll: true });
                        setReplace(i);
                        if (!(r.machineCredits && r.machines.length === 4))
                          setMachineInfo(m?.id ?? 'vacant');
                      }}
                    >
                      {m ? (
                        <>
                          {busyMachine !== m.id ? (
                            <LineFace id={m.id} />
                          ) : (
                            <i
                              key={pulse + '-' + step}
                              className="actuator"
                              style={{
                                backgroundImage:
                                  'url(./workshop/actuator-' +
                                  m.effect +
                                  '.webp)',
                                backgroundPositionY: (m.scope * 100) / 3 + '%',
                              }}
                            />
                          )}
                        </>
                      ) : (
                        <span className="blank-mount">⊙</span>
                      )}
                      <small>
                        <b>M{i + 1}</b> {m?.name ?? 'Vacant'}
                      </small>
                    </button>
                  );
                })}
              </div>
              <div className={'live-receipt ' + (active ? 'has-record' : '')}>
                {active ? (
                  <CueLine record={active} />
                ) : (
                  <span>
                    {STARTERS[r.starter]} · {SCENARIOS[r.scenario].name}
                    {streak >= 2 ? ' · Pace ×' + streak : ''}
                  </span>
                )}
                <button onClick={() => setLedgerOpen(true)}>Receipt ›</button>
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
                        const showGhost =
                          r.spins === 0 && !firstTouchDone && !s.tutorial;
                        const recId = showGhost
                          ? recommendedDraftId(currentOffers, r)
                          : null;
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
                                  disabled={
                                    r.bag.length >=
                                    SCENARIOS[r.scenario].capacity
                                  }
                                  onClick={() =>
                                    mutate({
                                      type: 'CHOOSE_DRAFT',
                                      payload: { id: d.id },
                                    })
                                  }
                                >
                                  <span
                                    className={
                                      'synergy-tag ' +
                                      (tag.isOrder ? 'order' : '')
                                    }
                                  >
                                    {tag.label}
                                  </span>
                                  <LineFace id={d.id} className="card-icon" />
                                  <strong>{d.name}</strong>
                                  <small>{d.description}</small>
                                  {isRec && (
                                    <span
                                      className="ghost-hand"
                                      aria-hidden="true"
                                    >
                                      <svg viewBox="0 0 16 16">
                                        <path
                                          d="M3 12 12 3M5 3h7v7"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          fill="none"
                                        />
                                      </svg>
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                      <div className="draft-tools">
                        <div className="duo">
                          <button
                            data-skip="part"
                            onClick={() =>
                              mutate({ type: 'SKIP_DRAFT', payload: {} })
                            }
                          >
                            Skip
                          </button>
                          <button
                            disabled={r.cash < 4 + r.rerolls * 2}
                            onClick={() =>
                              mutate({ type: 'REROLL', payload: {} })
                            }
                          >
                            Reroll ¤{4 + r.rerolls * 2}
                          </button>
                        </div>
                        <button className="blocked-lever" disabled>
                          <span>Run shift</span>
                          <small>Draft or skip first</small>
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
                          Replaces socket M{replace + 1}. Tap a socket above to
                          change.
                        </p>
                      )}
                      <div className="machine-choices">
                        {machineOffers(r).map((m) => (
                          <button
                            key={m.id}
                            data-machine={m.id}
                            onClick={() =>
                              mutate({
                                type: 'ADD_MACHINE',
                                payload: { id: m.id, replace },
                              })
                            }
                          >
                            <LineFace id={m.id} />
                            <strong>{m.name}</strong>
                            <small>{m.description}</small>
                          </button>
                        ))}
                      </div>
                      <button
                        data-skip="machine"
                        onClick={() =>
                          mutate({ type: 'SKIP_DRAFT', payload: {} })
                        }
                      >
                        Keep this engine
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="ready-line" role="status">
                        {lastDraft ? (
                          <span key={lastDraft} className="draft-stamp">
                            ✓ {lastDraft} filed in bag
                          </span>
                        ) : (
                          r.log[0]
                        )}
                      </div>
                      <button
                        className="lever"
                        data-testid="spin"
                        onClick={() => mutate({ type: 'SPIN', payload: {} })}
                      >
                        <span>Run shift</span>
                        <span>▶</span>
                      </button>
                    </>
                  )}
                </section>
              ) : running && active?.kind !== 'rent' ? (
                <section
                  className="action-drawer pending-invoice"
                  role="status"
                >
                  <strong>Final shift receipt</strong>
                  <span>
                    Settling contract {r.status === 'won' ? 20 : r.contract + 1}
                  </span>
                  <button
                    onClick={() => replay((receipt?.records.length ?? 1) - 1)}
                  >
                    View invoice
                  </button>
                </section>
              ) : (
                <section className="result" data-testid="result">
                  <span className="eyebrow">
                    {r.status === 'won'
                      ? '20/20 CONTRACTS CLEARED'
                      : 'INSOLVENCY REPORT'}
                  </span>
                  <h2>
                    {r.status === 'won'
                      ? 'A working wonder.'
                      : 'Just short of quota.'}
                  </h2>
                  <p>
                    {r.status === 'won'
                      ? `All 20 contracts paid. ${r.cash} coins remain in treasury.`
                      : `Contract ${r.contract + 1} missed by ¤${-r.cash}. Trim weak parts or target the Priority Order (+2¤).`}
                  </p>
                  <div className={'invoice-mark ' + r.status}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      {r.status === 'lost' ? (
                        <>
                          <path d="M12 2 23 21H1Z" />
                          <path d="M12 9v5m0 2v1" />
                        </>
                      ) : (
                        <>
                          <circle cx="12" cy="12" r="10" />
                          <path d="m6 12 4 4 8-9" />
                        </>
                      )}
                    </svg>
                    {r.status === 'won' ? 'Paid in full' : 'Rent shortfall'}
                  </div>
                  <div className="result-stats">
                    <div className="result-stat">
                      <span>Contract</span>
                      <b>{r.contract + (r.status === 'won' ? 0 : 1)}/20</b>
                    </div>
                    <div className="result-stat">
                      <span>
                        {r.status === 'won' ? 'Treasury' : 'Shortfall'}
                      </span>
                      <b>
                        {r.status === 'won' ? `¤${r.cash}` : `-¤${-r.cash}`}
                      </b>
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
                  <button
                    className="signal"
                    data-testid="restart"
                    onClick={restart}
                  >
                    <span>Instant retry · same seed</span>
                    <span className="mono">↻</span>
                  </button>
                  <button onClick={() => go('menu')}>New workshop</button>
                </section>
              )}
            </div>
            {desk && (
              <div className="ledger-desk">
                <Receipt
                  receipt={receipt}
                  step={step}
                  replay={replay}
                  total={r.lastPayout}
                  shift={r.spins}
                />
              </div>
            )}
          </div>
          {ledgerOpen && (
            <Inspector
              title="Shift receipt"
              onClose={() => setLedgerOpen(false)}
            >
              <Receipt
                receipt={receipt}
                step={step}
                replay={(i) => {
                  replay(i);
                  setLedgerOpen(false);
                }}
                total={r.lastPayout}
                shift={r.spins}
              />
            </Inspector>
          )}
          {historyInfo && (
            <Inspector
              title={symbol(historyInfo).name}
              onClose={() => setHistoryInfo(null)}
            >
              <Plate id={historyInfo} />
              <h2>{symbol(historyInfo).name}</h2>
              <p>{symbol(historyInfo).description}</p>
              <small>Drawn on shift {r.spins}</small>
            </Inspector>
          )}
          {machineInfo === 'vacant' && (
            <Inspector
              title="Vacant machine socket"
              onClose={() => setMachineInfo(null)}
            >
              <h2>Vacant socket M{replace + 1}</h2>
              <p>
                Pay a contract to earn a machine for this line. Four machines
                fit in the workshop.
              </p>
            </Inspector>
          )}
          {machineInfo && machineInfo !== 'vacant' && (
            <Inspector
              title={machine(machineInfo).name}
              onClose={() => setMachineInfo(null)}
            >
              <Plate id={machineInfo} />
              <h2>{machine(machineInfo).name}</h2>
              <p>{machine(machineInfo).description}</p>
            </Inspector>
          )}
          {inspectedPiece && (
            <Inspector
              title={symbol(inspectedPiece.id).name}
              onClose={() => setInspect(null)}
            >
              <Plate id={inspectedPiece.id} />
              <h2>{symbol(inspectedPiece.id).name}</h2>
              <p>{symbol(inspectedPiece.id).description}</p>
              <p className="mono">
                {inspectedPiece.age} shifts · {inspectedPiece.stored} stored ¤
              </p>
              <button
                disabled={
                  r.status !== 'active' || !r.removals || r.bag.length <= 3
                }
                onClick={() => {
                  mutate({
                    type: 'REMOVE_SYMBOL',
                    payload: { uid: inspectedPiece.uid },
                  });
                  setInspect(null);
                }}
              >
                Remove · {r.removals} tokens left
              </button>
            </Inspector>
          )}
        </div>
      ) : screen === 'pause' ? (
        <section className="paper">
          <span className="eyebrow">SHIFT PAUSED</span>
          <h2>Tools down.</h2>
          <button
            className="primary"
            data-testid="resume"
            onClick={() => go('game')}
          >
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
                onChange={(e) =>
                  save({
                    ...s,
                    settings: { ...s.settings, [k]: e.target.checked },
                  })
                }
              />
            </label>
          ))}
          {backButton}
        </section>
      ) : screen === 'bag' && r ? (
        <section className="paper">
          <span className="eyebrow">
            BAG INVENTORY · {r.bag.length}/{SCENARIOS[r.scenario].capacity}
          </span>
          <h2>Keep the tightest parts.</h2>
          <p className="mono">{r.removals} removal tokens · min 3 parts</p>
          <div className="bag-list">
            {r.bag.map((p) => (
              <article key={p.uid}>
                <Plate id={p.id} />
                <div>
                  <strong>{symbol(p.id).name}</strong>
                  <small>{symbol(p.id).description}</small>
                </div>
                <button
                  data-remove={p.uid}
                  disabled={
                    r.status !== 'active' || !r.removals || r.bag.length <= 3
                  }
                  onClick={() =>
                    mutate({ type: 'REMOVE_SYMBOL', payload: { uid: p.uid } })
                  }
                >
                  −
                </button>
              </article>
            ))}
          </div>
          <button
            className="primary"
            data-testid="back"
            onClick={() => go('game')}
          >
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
              <summary>
                <Plate id={d.id} />
                {d.name}
              </summary>
              <p>{d.description}</p>
            </details>
          ))}
          <h3>40 machines</h3>
          {MACHINES.map((m) => (
            <details key={m.id}>
              <summary>
                <Plate id={m.id} />
                {m.name}
              </summary>
              <p>{m.description}</p>
            </details>
          ))}
          <button data-testid="back" onClick={() => go(r ? 'game' : 'menu')}>
            Back
          </button>
        </section>
      ) : (
        <section className="paper">
          <span className="eyebrow">ASSEMBLY WORKS</span>
          <h2>Lucky Factory</h2>
          <p>
            A portrait economic roguelite with 72 parts, 40 scoped machines, 12
            charters, and 20 escalating contracts.
          </p>
          <p>
            Original catalogue plates, workshop music and mechanical Foley are
            produced locally. Offline-ready PWA with no ads or tracking.
          </p>
          {backButton}
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
// Let the menu paint before the scoped worker starts its complete installation.
requestAnimationFrame(() => {
  if ('requestIdleCallback' in window)
    window.requestIdleCallback(registerPWA, { timeout: 1000 });
  else setTimeout(registerPWA, 0);
});
