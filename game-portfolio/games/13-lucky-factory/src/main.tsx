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
  chooseDraft,
  addMachine,
  skipDraft,
  reroll,
  machineOffers,
  offers,
  removeSymbol,
  spin,
  starter,
  validFactory,
  rent,
  symbol,
  machine,
  continueEndless,
  type Factory,
} from './factory';
import { cabinet, icon } from './art';
type Save = {
  v: 3;
  settings: AudioSettings;
  run: Factory | null;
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
function App() {
  const [s, set] = useState(() => readStored('lucky-factory', fresh, valid)),
    [screen, setScreen] = useState('menu'),
    [returnTo, setReturn] = useState('menu'),
    [kit, setKit] = useState(0),
    [scenario, setScenario] = useState(0),
    [lesson, setLesson] = useState(false),
    [inspect, setInspect] = useState<number | null>(null),
    [replace, setReplace] = useState(0),
    [seedText, setSeedText] = useState('');
  const sound = useRef<Sound | null>(null);
  sound.current ??= new Sound(s.settings, [98, 130.81, 146.83, 196, 164.81, 130.81], 'square');
  const r = s.run;
  const save = (next: Save) => {
    set(next);
    writeStored('lucky-factory', next);
  };
  const go = (to: string) => {
    setScreen(to);
    window.scrollTo(0, 0);
  };
  const mutate = (f: (r: Factory) => unknown) => {
    if (!r) return;
    const next = structuredClone(s);
    f(next.run!);
    next.best = Math.max(next.best, next.run!.contract);
    if (next.run!.status !== 'active' && !next.recorded) {
      next.recorded = true;
      if (next.run!.status === 'won') {
        next.wins++;
        next.mastery[next.run!.starter]++;
      } else next.losses++;
    }
    save(next);
    sound.current!.unlock();
    sound.current!.tone(next.run!.status === 'lost' ? 98 : 196, 0.12);
  };
  const start = (mode: Factory['mode'] = 'campaign') => {
    const seed =
      mode === 'daily'
        ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
        : seedText.trim()
          ? Number(seedText) >>> 0
          : Math.floor(Math.random() * 1e8);
    save({
      ...s,
      run: starter(
        mode === 'daily' ? seed % 6 : kit,
        seed,
        mode === 'daily' ? seed % 12 : scenario,
        mode,
      ),
      recorded: false,
    });
    sound.current!.unlock();
    go(s.tutorial ? 'game' : 'tutorial');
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
      save({ ...s, run: starter(r.starter, r.seed, r.scenario, r.mode), recorded: false });
      go('game');
    }
  };
  const backButton = (
    <button data-testid="back" onClick={() => go(returnTo)}>
      Back
    </button>
  );
  return (
    <main className={s.settings.reducedMotion ? 'quiet' : ''}>
      {screen === 'menu' ? (
        <section className="menu">
          <span className="eyebrow">A SMALL MACHINE WITH BIG PLANS</span>
          <h1>
            LUCKY
            <br />
            <i>FACTORY</i>
            <b>✦</b>
          </h1>
          <div className="cabinet-art" dangerouslySetInnerHTML={{ __html: cabinet }} />
          <p className="tagline">
            Choose parts and run your factory. Earn enough coins to fill each contract before the
            deadline.
          </p>
          {r && (
            <button data-testid="continue" className="primary" onClick={() => go('game')}>
              Continue shift <small>Contract {r.contract + 1}</small>
            </button>
          )}
          <button data-testid="new-game" className="lime" onClick={() => start()}>
            Start a factory <b>↗</b>
          </button>
          <div className="duo">
            <button onClick={() => start('daily')}>Daily shift</button>
            <button onClick={() => start('endless')}>Endless shift</button>
          </div>
          <div className="setup">
            <label>
              Starting workshop
              <select value={kit} onChange={(e) => setKit(Number(e.target.value))}>
                {STARTERS.map((n, i) => (
                  <option key={n} value={i}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Factory charter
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
              Replay seed (optional)
              <input
                data-testid="seed"
                inputMode="numeric"
                value={seedText}
                onChange={(e) => setSeedText(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                placeholder="Fresh every time"
              />
            </label>
          </div>
          <button onClick={() => go('almanac')}>
            Parts &amp; records <small>72 parts · 40 machines</small>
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
      ) : screen === 'tutorial' ? (
        <section className="paper">
          <span className="eyebrow">FIRST DAY ON THE FLOOR</span>
          <h2>
            Feed the machine.
            <br />
            Pay the contract.
          </h2>
          <div className="example">
            <span dangerouslySetInnerHTML={{ __html: icon('fruit') }} />
            <b>→</b>
            <span dangerouslySetInnerHTML={{ __html: icon('worker') }} />
            <b>→ ¤7</b>
          </div>
          <p>
            Fruit produces food. A worker consumes it for a bigger payout. Every shift draws up to
            twelve parts from your bag and shuffles them onto the reels.
          </p>
          <button
            data-action="lesson"
            onClick={() => {
              setLesson(true);
              sound.current!.unlock();
              sound.current!.tone(260);
            }}
          >
            {lesson ? 'Food consumed. Wages earned!' : 'Practice a fruit → worker chain'}
          </button>
          <p>
            Draft one part after each shift. Pay rent every four shifts. Each paid contract earns
            one machine choice and a removal token. Four machines fit; replacing one is a real
            choice.
          </p>
          <p>
            Skip weak parts, remove clutter, and read position-dependent machines. An empty treasury
            ends the run, even with a full bag.
          </p>
          <button
            className="lime"
            data-testid="tutorial-start"
            disabled={!lesson}
            onClick={() => {
              save({ ...s, tutorial: true });
              go('game');
            }}
          >
            Clock in
          </button>
        </section>
      ) : screen === 'game' && r ? (
        <>
          <header>
            <strong>LUCKY FACTORY</strong>
            <button data-testid="pause" aria-label="Pause" onClick={() => go('pause')}>
              Ⅱ
            </button>
          </header>
          <div className="ledger">
            <span>
              CONTRACT <b>{r.contract + 1}</b>
            </span>
            <strong>¤{r.cash}</strong>
            <span>
              DUE <b>{rent(r)}</b>
            </span>
          </div>
          <div className="shift-strip">
            <b>SHIFT {(r.spins % 4) + 1}/4</b>
            <span>{SCENARIOS[r.scenario].name}</span>
            <b>+{r.lastPayout}</b>
          </div>
          <section className="reel" data-testid="game-board">
            {Array.from({ length: 12 }, (_, i) => {
              const p = r.bag.find((p) => p.uid === r.board[i]),
                d = p ? symbol(p.id) : null;
              return (
                <button
                  key={i}
                  className={'symbol ' + (d ? '' : 'empty')}
                  aria-label={d ? `${d.name}, ${d.description}` : 'Empty reel position'}
                  disabled={!p}
                  onClick={() => setInspect(p?.uid ?? null)}
                >
                  {d ? (
                    <>
                      <span dangerouslySetInnerHTML={{ __html: icon(d.family) }} />
                      <small>{d.name}</small>
                    </>
                  ) : (
                    <span>·</span>
                  )}
                </button>
              );
            })}
          </section>
          <div className="stock">
            <span>Food {r.stock.fruit}</span>
            <span>Charge {r.stock.power}</span>
            <span>Metal {r.stock.ore}</span>
          </div>
          <div className="machine-belt">
            {Array.from({ length: 4 }, (_, i) => (
              <button
                key={i}
                className={replace === i ? 'selected' : ''}
                onClick={() => setReplace(i)}
                title={r.machines[i] ? machine(r.machines[i]).description : 'Empty machine slot'}
              >
                <b>{i + 1}</b>
                <small>{r.machines[i] ? machine(r.machines[i]).name : 'Empty socket'}</small>
              </button>
            ))}
          </div>
          {r.status === 'active' ? (
            <>
              {r.drafts > 0 ? (
                <section className="draft">
                  <div className="section-title">
                    <strong>ONE PART. YOUR CALL.</strong>
                    <small>
                      {r.bag.length}/{SCENARIOS[r.scenario].capacity} in bag
                    </small>
                  </div>
                  <div className="choices">
                    {offers(r).map((d) => (
                      <button
                        key={d.id}
                        data-draft={d.id}
                        disabled={r.bag.length >= SCENARIOS[r.scenario].capacity}
                        onClick={() => mutate((f) => chooseDraft(f, d.id))}
                      >
                        <span dangerouslySetInnerHTML={{ __html: icon(d.family) }} />
                        <strong>{d.name}</strong>
                        <small>{d.description}</small>
                      </button>
                    ))}
                  </div>
                  <div className="duo">
                    <button data-skip="part" onClick={() => mutate(skipDraft)}>
                      Skip this part
                    </button>
                    <button disabled={r.cash < 4 + r.rerolls * 2} onClick={() => mutate(reroll)}>
                      Reroll ¤{4 + r.rerolls * 2}
                    </button>
                  </div>
                </section>
              ) : r.machineCredits > 0 ? (
                <section className="draft">
                  <div className="section-title">
                    <strong>CONTRACT PAID. PICK A MACHINE.</strong>
                  </div>
                  {r.machines.length === 4 && (
                    <p className="hint">
                      Replaces socket {replace + 1}. Tap a different socket above to choose.
                    </p>
                  )}
                  <div className="machine-choices">
                    {machineOffers(r).map((m) => (
                      <button
                        key={m.id}
                        data-machine={m.id}
                        onClick={() => mutate((f) => addMachine(f, m.id, replace))}
                      >
                        <strong>{m.name}</strong>
                        <small>{m.description}</small>
                      </button>
                    ))}
                  </div>
                  <button data-skip="machine" onClick={() => mutate(skipDraft)}>
                    Keep this engine
                  </button>
                </section>
              ) : (
                <button className="lever" data-testid="spin" onClick={() => mutate(spin)}>
                  PULL THE LEVER <span>↧</span>
                </button>
              )}
              <p className="dispatch" role="status">
                {r.log[0]}
              </p>
              <div className="duo">
                <button onClick={() => go('bag')}>Bag · {r.bag.length} parts</button>
                <button onClick={() => go('almanac')}>Part handbook</button>
              </div>
            </>
          ) : (
            <section className="result" data-testid="result">
              <span className="eyebrow">
                {r.status === 'won'
                  ? 'TWENTY CONTRACTS. ONE INCREDIBLE ENGINE.'
                  : 'THE BOOKS DO NOT BALANCE'}
              </span>
              <h2>{r.status === 'won' ? 'A working wonder.' : 'Time to retool.'}</h2>
              <p>
                {r.status === 'won'
                  ? `All 20 contracts paid. ${r.cash} coins remain.`
                  : `Contract ${r.contract + 1} missed by ${-r.cash} coins. Draft a tighter bag or change your machine positions.`}
              </p>
              {r.status === 'won' && (
                <button
                  className="lime"
                  data-testid="endless-continue"
                  onClick={() => {
                    mutate(continueEndless);
                    go('game');
                  }}
                >
                  Keep it running · endless
                </button>
              )}
              <button data-testid="restart" onClick={restart}>
                Rebuild this seed
              </button>
              <button onClick={() => go('menu')}>Choose a new workshop</button>
            </section>
          )}
          {inspect !== null && (
            <div className="modal">
              <section className="paper">
                {(() => {
                  const p = r.bag.find((p) => p.uid === inspect);
                  if (!p) return null;
                  const d = symbol(p.id);
                  return (
                    <>
                      <h2>{d.name}</h2>
                      <p>{d.description}</p>
                      <p>
                        {p.age} appearances · {p.stored} stored coins
                      </p>
                      <button
                        disabled={r.removals === 0 || r.bag.length <= 3}
                        onClick={() => {
                          mutate((f) => removeSymbol(f, p.uid));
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
        </>
      ) : screen === 'pause' ? (
        <section className="paper">
          <span className="eyebrow">THE NIGHT WATCH HAS IT</span>
          <h2>
            Tools down.
            <br />
            Take a breather.
          </h2>
          <button className="lime" data-testid="resume" onClick={() => go('game')}>
            Resume production
          </button>
          <button data-testid="restart" onClick={restart}>
            Rebuild this seed
          </button>
          <button data-testid="settings" onClick={settings}>
            Settings
          </button>
          <button onClick={() => go('menu')}>Front door</button>
        </section>
      ) : screen === 'settings' ? (
        <section className="paper">
          <span className="eyebrow">TUNE THE CABINET</span>
          <h2>Your workshop.</h2>
          {(['music', 'sfx', 'reducedMotion'] as const).map((k) => (
            <label className="toggle" key={k}>
              {k === 'music'
                ? 'Factory tune'
                : k === 'sfx'
                  ? 'Mechanical sounds'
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
          <span className="eyebrow">A TIGHT BAG IS A STRONG ENGINE</span>
          <h2>Keep the good parts.</h2>
          <p>
            {r.removals} removal tokens. Each paid contract earns one. No fewer than three parts.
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
                  onClick={() => mutate((f) => removeSymbol(f, p.uid))}
                >
                  −
                </button>
              </article>
            ))}
          </div>
          <button data-testid="back" onClick={() => go('game')}>
            Back to the reels
          </button>
        </section>
      ) : screen === 'almanac' ? (
        <section className="paper">
          <span className="eyebrow">THE FACTORY ALMANAC</span>
          <h2>Know your machine.</h2>
          <p>
            {s.wins} complete factories · {s.losses} missed contracts · best contract {s.best}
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
          <span className="eyebrow">ORIGINAL PARTS, ORIGINAL FACTORY</span>
          <h2>Lucky Factory</h2>
          <p>
            A portrait economic roguelite inspired by Luck be a Landlord’s vivid orange, black and
            white slot cabinet presentation. Original symbols, factory fiction and production rules.
          </p>
          <p>
            React powers the interface. All SVG artwork and square-wave tones were made for this
            game. No ads, purchases or account. Installed games play offline.
          </p>
          {backButton}
        </section>
      )}
    </main>
  );
}
createRoot(document.getElementById('app')!).render(<App />);
registerPWA();
