import { createRoot } from 'react-dom/client';
import { useState, useEffect, useRef, type ReactNode, type PointerEvent } from 'react';
import {
  play,
  cards,
  intent,
  boss,
  bossIndex,
  bossPattern,
  encounterType,
  turnLimit,
  createBrambleAtlasHost,
  type Card,
  type Run,
} from './rules';
import { readStored, writeStored, Sound, registerPWA, type AudioSettings } from './platform';
import { blank, validProfile, migrate, type Profile } from './save';
import { Icon, Plant, Woodland, type Glyph } from './art';
import './style.css';
const KEY = 'bramble-atlas-profile';
const initial = readStored(KEY, blank, validProfile, migrate);
const sound = new Sound(initial.settings, [130.81, 164.81, 196, 220], 'triangle');
const suits: Card['kind'][] = ['trail', 'thorn', 'seed'];
const biomes = ['Mosswood', 'Briar Reach', 'Glass Canopy', 'Moon Orchard'];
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
function Effects({ card }: { card: Card }) {
  const effects: [Glyph, number, string][] = [
    ['strike', card.attack ?? 0, 'strike'],
    ['guard', card.block ?? 0, 'guard'],
    ['trail', card.scout ?? 0, 'travel'],
    ['heart', card.heal ?? 0, 'spirit'],
    ['light', card.energy ?? 0, 'light'],
  ];
  return (
    <span className="effects">
      {effects
        .filter(([, n]) => n)
        .map(([name, n, label]) => (
          <span key={name} aria-label={`${n} ${label}`}>
            <Icon name={name} />
            {n}
          </span>
        ))}
      {card.poison ? <span>{card.poison} venom</span> : null}
      {card.weak ? <span>−{card.weak} strike</span> : null}
      {card.thorns ? <span>{card.thorns} thorns</span> : null}
      {card.draw ? (
        <span>
          +{card.draw} card{card.draw > 1 ? 's' : ''}
        </span>
      ) : null}
      {card.exhaust ? <span className="rest-label">once</span> : null}
    </span>
  );
}
function Dialog({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}
function App() {
  const [profile, setProfile] = useState(initial),
    [page, setPage] = useState<'cover' | 'game'>('cover'),
    [panel, setPanel] = useState<'pause' | 'settings' | 'credits' | null>(null),
    [style, setStyle] = useState(0),
    [guide, setGuide] = useState(false),
    [held, setHeld] = useState<{ id: string; index: number } | null>(null),
    [announcement, setAnnouncement] = useState(''),
    [burst, setBurst] = useState(0);
  const run = profile.run;
  const hostRef = useRef<ReturnType<typeof createBrambleAtlasHost> | null>(null);
  if (!hostRef.current) {
    hostRef.current = createBrambleAtlasHost(initial.run ? { run: initial.run } : {});
  }
  const persist = (p: Profile) => {
    setProfile(p);
    writeStored(KEY, p);
  };
  const put = (n: Run) => {
    if (n === run) return;
    persist({
      ...profile,
      run: n,
      wins: profile.wins + Number(n.phase === 'won' && run?.phase !== 'won'),
      best: Math.max(profile.best, n.specimens),
      bestScore: Math.max(profile.bestScore, n.score),
    });
    setAnnouncement(n.log[0]);
  };
  const begin = () => {
    const seed = 83491 + profile.volumes * 97;
    const n = hostRef.current!.dispatch({
      type: 'START_RUN',
      payload: { seed, style },
    }).snapshot.entities;
    persist({ ...profile, run: n, volumes: profile.volumes + 1 });
    setPage('game');
    setPanel(null);
    setHeld(null);
    setGuide(true);
    sound.resume();
  };
  const close = () => {
    setPanel(null);
    if (page === 'game') sound.resume();
  };
  const settings = (key: keyof AudioSettings) => {
    const s = { ...profile.settings, [key]: !profile.settings[key] };
    sound.settings = s;
    persist({ ...profile, settings: s });
  };
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        setHeld(null);
        if (page === 'game') setPanel('pause');
        sound.stop();
        writeStored(KEY, profile);
      }
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', hidden);
    };
  }, [profile, page]);
  const commit = (id: string) => {
    if (!run || panel) return;
    setGuide(false);
    const result = hostRef.current!.dispatch({ type: 'PLAY_CARD', payload: { id } });
    const next = result.snapshot.entities;
    setHeld(null);
    if (next === run) return;
    sound.combo(next.lastBloom ? 2 : next.chain.length - 1);
    if (next.lastBloom) setBurst((v) => v + 1);
    put(next);
  };
  const press = (e: PointerEvent<HTMLButtonElement>, id: string, index: number) => {
    if (e.button !== 0) return;
    const c = cards.find((x) => x.id === id)!;
    if (!run || c.cost > run.energy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld({ id, index });
  };
  const release = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    const box = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= box.left &&
      e.clientX <= box.right &&
      e.clientY >= box.top &&
      e.clientY <= box.bottom;
    setHeld(null);
    if (inside) commit(id);
  };
  const cardView = (id: string, index: number, isReward = false) => {
    const c = cards.find((x) => x.id === id)!;
    const active = held?.index === index && held.id === id;
    const playable = !run || c.cost <= run.energy;
    const links = run && run.chain.length > 0 && !run.chain.includes(c.kind);
    return (
      <button
        key={`${id}-${index}`}
        className={`leaf-card ${c.kind}${active ? ' held' : ''}${links ? ' links' : ''}${guide && index === 0 ? ' beckon' : ''}`}
        data-card={isReward ? undefined : id}
        data-reward={isReward ? id : undefined}
        data-suit={c.kind}
        data-previewing={active || undefined}
        aria-label={`${c.name}. ${c.cost} light. ${c.text}${links ? '. Links your chain.' : ''}`}
        aria-disabled={!isReward && !playable}
        disabled={!!panel}
        onPointerDown={isReward ? undefined : (e) => press(e, id, index)}
        onPointerUp={isReward ? undefined : (e) => release(e, id)}
        onPointerCancel={() => setHeld(null)}
        onLostPointerCapture={() => setHeld(null)}
        onPointerMove={(e) => {
          if (active) {
            const b = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty(
              '--tilt',
              `${(e.clientX - b.left - b.width / 2) / 25}deg`,
            );
          }
        }}
        onClick={
          isReward
            ? () =>
                put(
                  hostRef.current!.dispatch({ type: 'CHOOSE_REWARD', payload: { id } }).snapshot
                    .entities,
                )
            : (e) => {
                if (e.detail === 0) commit(id);
              }
        }
        onFocus={() => {
          if (!isReward && playable) setHeld({ id, index });
        }}
        onBlur={() => setHeld(null)}
      >
        <span className="card-top">
          <span className="cost">
            <Icon name="light" />
            {c.cost}
          </span>
          <Icon name={c.kind} />
        </span>
        <Plant kind={c.kind} variant={cards.findIndex((x) => x.id === id)} />
        <b>{c.name}</b>
        <Effects card={c} />
        {links && (
          <span className="link-dot" aria-hidden="true">
            +
          </span>
        )}
      </button>
    );
  };
  const projected = run && held ? play(run, held.id) : null;
  const preview = projected && projected !== run ? projected : null;
  const remaining = run ? turnLimit(run) - run.turn + 1 : 0;
  const variant = run
    ? boss(run)
      ? bossIndex(run)
      : [0, 3, 2, 0, 2, 3, 1, 0, 0, 3, 1, 0][encounterType(run)]
    : 0;
  const rule = run
    ? boss(run)
      ? [
          '4 guard unlocks full strikes',
          'Weaken to stop reflection',
          'Immune to poison',
          'Travel 3 to land strikes',
        ][bossIndex(run)]
      : [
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
        ][encounterType(run)]
    : '';
  const breaksChain = run && held && run.chain.includes(cards.find((c) => c.id === held.id)!.kind);
  const modal = panel && (
    <Dialog close={close}>
      <span className="eyebrow">BRAMBLE ATLAS</span>
      <h2>
        {panel === 'pause'
          ? 'A moment of quiet.'
          : panel === 'settings'
            ? 'Field settings.'
            : 'Made of small wonders.'}
      </h2>
      {panel === 'pause' ? (
        <>
          <p className="muted">Your place in the forest is saved.</p>
          <button className="primary" data-testid="resume" onClick={close} autoFocus>
            Return to the trail
          </button>
          <button className="secondary" data-testid="settings" onClick={() => setPanel('settings')}>
            Sound & motion
          </button>
          <button
            className="text-button"
            data-testid="back"
            onClick={() => {
              setPanel(null);
              setPage('cover');
              sound.stop();
            }}
          >
            Close atlas
          </button>
        </>
      ) : panel === 'settings' ? (
        <>
          {(['music', 'sfx', 'reducedMotion'] as const).map((k) => (
            <label className="setting" key={k}>
              <span>
                {k === 'music'
                  ? 'Woodland ambience'
                  : k === 'sfx'
                    ? 'Card & bloom sounds'
                    : 'Reduced motion'}
              </span>
              <input
                type="checkbox"
                data-testid={k}
                checked={profile.settings[k]}
                onChange={() => settings(k)}
              />
            </label>
          ))}
          <button className="primary" data-testid="back" onClick={close}>
            Done
          </button>
        </>
      ) : (
        <>
          <p>Thirty living cards. Four ancient guardians. One forest worth finding.</p>
          <p className="muted">
            Original illustrations and synthesized sound by Small Worlds. Made for quiet adventures,
            even offline.
          </p>
          <button className="primary" data-testid="back" onClick={close}>
            Close
          </button>
        </>
      )}
    </Dialog>
  );
  return (
    <main
      className={`${page === 'cover' ? 'cover' : 'expedition'}${profile.settings.reducedMotion ? ' reduced' : ''}`}
      data-testid={page === 'game' ? 'game-board' : undefined}
      onPointerDownCapture={() => {
        if (guide) setGuide(false);
      }}
    >
      {page === 'cover' ? (
        <>
          <header className="cover-header">
            <span className="brand">
              <Icon name="seed" /> SMALL WORLDS
            </span>
            <span className="edition">FIELD NOTES / 04</span>
          </header>
          <div className="cover-title">
            <span className="eyebrow">A WILD LITTLE CARD ADVENTURE</span>
            <h1>
              Bramble
              <br />
              <em>Atlas</em>
              <span className="title-star">✦</span>
            </h1>
            <p>Let the forest change your hand.</p>
          </div>
          <div className="cover-picture">
            <Woodland cover />
            <div className="illustration-caption">
              <span>12 trails</span>
              <Icon name="bloom" />
              <span>4 guardians</span>
            </div>
          </div>
          <section className="cover-bottom">
            <div className="style-choice" aria-label="Starting folio">
              {['Keeper', 'Wayfarer', 'Herbalist'].map((s, i) => (
                <button key={s} onClick={() => setStyle(i)} aria-pressed={style === i}>
                  <Icon name={['thorn', 'trail', 'seed'][i] as Glyph} />
                  {s}
                </button>
              ))}
            </div>
            {run && (
              <button
                className="primary"
                data-testid="continue"
                onClick={() => {
                  setPage('game');
                  setGuide(false);
                  sound.resume();
                }}
              >
                Continue · trail {run.encounter + 1}
              </button>
            )}
            <button
              className={run ? 'text-button' : 'primary'}
              data-testid="new-game"
              onClick={begin}
            >
              {run ? 'Begin a new volume' : 'Open the atlas'}
              {!run && <Icon name="seed" />}
            </button>
            <footer>
              <button data-testid="settings" onClick={() => setPanel('settings')}>
                Sound & motion
              </button>
              <span className="footer-mark">
                {profile.best ? `${profile.best}/12 pressed` : 'A pocket-sized escape'}
              </span>
              <button
                aria-label="Colophon"
                data-testid="credits"
                onClick={() => setPanel('credits')}
              >
                ⓘ
              </button>
            </footer>
          </section>
        </>
      ) : (
        run && (
          <>
            <header className="game-header">
              <button
                className="icon-button"
                data-testid="pause"
                aria-label="Pause"
                onClick={() => {
                  setHeld(null);
                  setPanel('pause');
                  sound.stop();
                }}
              >
                <Icon name="pause" />
              </button>
              <div>
                <span className="eyebrow">CHAPTER {Math.floor(run.encounter / 3) + 1} / 4</span>
                <h1>{biomes[run.biome]}</h1>
              </div>
              <span className="trail-count">
                {String(run.encounter + 1).padStart(2, '0')}
                <small>/ 12</small>
              </span>
            </header>
            <div className="journey" aria-label={`Trail ${run.encounter + 1} of 12`}>
              {Array.from({ length: 12 }, (_, i) => (
                <span
                  key={i}
                  className={`${i < run.encounter ? 'done ' : ''}${i === run.encounter ? 'current ' : ''}${i % 3 === 2 ? 'guardian' : ''}`}
                >
                  {i % 3 === 2 ? <Icon name="seed" /> : null}
                </span>
              ))}
            </div>
            {run.phase === 'battle' ? (
              <>
                <section className={`scene${preview ? ' forecasting' : ''}`}>
                  <div className="scene-top">
                    <span className="scene-label">{boss(run) ? 'GUARDIAN' : 'THE WILDWOOD'}</span>
                    <span className={`dusk ${remaining <= 1 ? 'urgent' : ''}`}>
                      <Icon name="moon" />
                      {remaining} {remaining === 1 ? 'turn' : 'turns'} to dusk
                    </span>
                  </div>
                  <Woodland variant={variant} biome={run.biome} />
                  <div className="enemy-plaque">
                    <div>
                      <span>
                        {boss(run) ? bossPattern(run).toLowerCase() : names[encounterType(run)]}
                      </span>
                      <strong aria-label={`${run.foe} enemy health`}>
                        <Icon name="heart" />
                        {run.foe}
                        {preview && preview.foe !== run.foe && <em> → {preview.foe}</em>}
                      </strong>
                    </div>
                    <div className="health-track">
                      <i style={{ width: `${(run.foe / run.maxFoe) * 100}%` }} />
                      {preview && (
                        <i
                          className="forecast"
                          style={{ width: `${(preview.foe / run.maxFoe) * 100}%` }}
                        />
                      )}
                    </div>
                    <span className="enemy-intent">
                      <Icon name="strike" />
                      {intent(preview ?? run)} incoming <span className="rule">{rule}</span>
                    </span>
                    {!!(run.poison || run.thorns || run.weak) && (
                      <div className="status-tags" aria-label="Active effects">
                        {run.poison > 0 && <span>{run.poison} venom / turn</span>}
                        {run.thorns > 0 && <span>{run.thorns} thorns</span>}
                        {run.weak > 0 && <span>−{run.weak} weakened</span>}
                      </div>
                    )}
                  </div>
                  {burst > 0 && (
                    <div key={burst} className="bloom-burst" aria-hidden="true">
                      <Icon name="bloom" />
                      <span>BLOOM</span>
                    </div>
                  )}
                  {guide && (
                    <div className="ghost-gesture" data-testid="ghost-gesture" aria-hidden="true">
                      <span />
                      <svg viewBox="0 0 42 54">
                        <path d="M13 29V9q0-7 6-7t6 7v15q15-2 15 9l-3 15H16L4 33q-3-7 3-8l6 4Z" />
                      </svg>
                    </div>
                  )}
                </section>
                <div className="player-strip">
                  <div className="spirit">
                    <Icon name="heart" />
                    <strong>{preview?.spirit ?? run.spirit}</strong>
                    <small>/32</small>
                  </div>
                  <div className="guard-meter">
                    <Icon name="guard" />
                    <strong>{preview?.guard ?? run.guard}</strong>
                  </div>
                  <div className="travel-meter">
                    <Icon name="trail" />
                    <strong>{preview?.league ?? run.league}</strong>
                    <small>
                      /{boss(run) && bossIndex(run) === 3 ? '3' : boss(run) ? '—' : '8'}
                    </small>
                  </div>
                  <div className="light-meter" aria-label={`${run.energy} light`}>
                    <Icon name="light" />
                    <strong>{preview?.energy ?? run.energy}</strong>
                    <small>light</small>
                  </div>
                </div>
                <section
                  className={`weave${preview?.lastBloom ? ' will-bloom' : ''}`}
                  aria-label="Three different suits make a Bloom"
                >
                  <div className="weave-label">
                    <span className="eyebrow">
                      {preview?.lastBloom
                        ? 'BLOOM READY'
                        : breaksChain
                          ? 'CHAIN RESTARTS'
                          : run.lastBloom
                            ? 'A WILD BLOOM'
                            : 'WILD CHAIN'}
                    </span>
                    <span>
                      {preview?.lastBloom || run.lastBloom ? (
                        <>
                          <Icon name="strike" />4 <Icon name="guard" />3 <Icon name="light" />1
                        </>
                      ) : (
                        <>
                          3 suits <span className="weave-arrow">→</span> <Icon name="bloom" />
                        </>
                      )}
                    </span>
                  </div>
                  <div className="chain-sockets">
                    {suits.map((s) => (
                      <span
                        key={s}
                        data-filled={run.chain.includes(s)}
                        className={`${(preview ? preview.chain : run.chain).includes(s) ? 'filled ' : ''}${preview?.chain.includes(s) && !run.chain.includes(s) ? 'next' : ''}`}
                      >
                        <Icon name={s} />
                      </span>
                    ))}
                    <span className="bloom-seal">
                      <Icon name="bloom" />
                    </span>
                  </div>
                </section>
                <div className="hand-label">
                  <span>
                    {held
                      ? cards.find((c) => c.id === held.id)!.text
                      : `${run.hand.length} living pages`}
                  </span>
                  <span>{held ? 'Release to play' : `${run.deck.length} in deck`}</span>
                </div>
                <section className="hand" aria-label="Your cards">
                  {run.hand.map((id, i) => cardView(id, i))}
                </section>
                <button
                  className="endturn"
                  data-action="end-turn"
                  onClick={() => {
                    setHeld(null);
                    sound.tone(146.83, 0.1);
                    put(
                      hostRef.current!.dispatch({ type: 'END_TURN', payload: {} }).snapshot
                        .entities,
                    );
                  }}
                >
                  <span>{remaining === 1 ? 'Last light' : 'End turn'}</span>
                  <span>
                    <Icon name="strike" />
                    {Math.max(0, intent(run) - run.guard)} spirit lost{' '}
                    <span className="end-draw">· draw 5</span>
                  </span>
                </button>
              </>
            ) : run.phase === 'reward' ? (
              <section className="interlude">
                <span className="eyebrow">TRAIL {run.encounter + 1} PRESSED</span>
                <div className="large-seal">
                  <Icon name="bloom" />
                </div>
                <h2>A new leaf.</h2>
                <p className="reward-score">
                  +{run.lastBonus} light & daylight bonus <span>· {run.score} points</span>
                </p>
                <p className="muted">One page for your growing atlas.</p>
                <div className="rewards">{run.offered.map((id, i) => cardView(id, i, true))}</div>
                <button
                  className="text-button"
                  data-reward="skip"
                  onClick={() =>
                    put(
                      hostRef.current!.dispatch({
                        type: 'CHOOSE_REWARD',
                        payload: { id: 'skip' },
                      }).snapshot.entities,
                    )
                  }
                >
                  Keep a smaller atlas
                </button>
              </section>
            ) : run.phase === 'route' ? (
              <section className="interlude route-panel">
                <span className="eyebrow">NEXT · TRAIL {run.encounter + 2}</span>
                <h2>The forest forks.</h2>
                <Woodland variant={(variant + 1) % 4} biome={Math.floor((run.encounter + 1) / 3)} />
                <button
                  className="route-choice"
                  data-route="shelter"
                  onClick={() =>
                    put(
                      hostRef.current!.dispatch({
                        type: 'CHOOSE_ROUTE',
                        payload: { choice: 'shelter' },
                      }).snapshot.entities,
                    )
                  }
                >
                  <Icon name="seed" />
                  <span>
                    <b>Under the canopy</b>
                    <small>+5 spirit · sheltered passage</small>
                  </span>
                </button>
                <button
                  className="route-choice ridge"
                  data-route="ridge"
                  onClick={() =>
                    put(
                      hostRef.current!.dispatch({
                        type: 'CHOOSE_ROUTE',
                        payload: { choice: 'ridge' },
                      }).snapshot.entities,
                    )
                  }
                >
                  <Icon name="thorn" />
                  <span>
                    <b>Over the ridge</b>
                    <small>Foe −4 health · incoming +1</small>
                  </span>
                </button>
              </section>
            ) : (
              <section className={`ending ${run.phase}`} data-testid="ending">
                <span className="eyebrow">
                  {run.phase === 'won' ? 'ALL TWELVE LEAVES, HOME' : 'THE FOREST KEEPS ITS SECRETS'}
                </span>
                <Woodland variant={variant} biome={run.biome} />
                <h2>
                  {run.phase === 'won' ? (
                    <>
                      An atlas,
                      <br />
                      <em>alive.</em>
                    </>
                  ) : (
                    <>
                      So close
                      <br />
                      <em>to daylight.</em>
                    </>
                  )}
                </h2>
                <p className="near-miss">
                  {run.phase === 'won'
                    ? `${run.score} points · ${run.blooms} wild blooms`
                    : run.foe <= 6
                      ? `Just ${run.foe} health stood in your way.`
                      : !boss(run) && run.league >= 5
                        ? `Just ${8 - run.league} travel from the clearing.`
                        : run.spirit === 0
                          ? `The next strike took your last spirit.`
                          : `Dusk fell with ${run.foe} health remaining.`}
                </p>
                <p className="muted">
                  {run.phase === 'won'
                    ? 'A different folio. A different forest.'
                    : `Trail ${run.encounter + 1} / 12 · your collected pages are safe.`}
                </p>
                <button
                  className="primary"
                  data-testid="restart"
                  onClick={() => {
                    if (run.phase === 'won') {
                      begin();
                      return;
                    }
                    put(
                      hostRef.current!.dispatch({ type: 'RETRY_ENCOUNTER', payload: {} }).snapshot
                        .entities,
                    );
                    setHeld(null);
                    setGuide(run.encounter === 0);
                    setBurst(0);
                    sound.resume();
                  }}
                >
                  {' '}
                  {run.phase === 'won' ? 'Begin another volume' : 'Try this trail again'}
                </button>
                {run.phase === 'lost' && (
                  <small className="retry-note">Same trail. Fresh spirit.</small>
                )}
                <button
                  className="text-button"
                  data-testid="back"
                  onClick={() => {
                    setPage('cover');
                    sound.stop();
                  }}
                >
                  Close atlas
                </button>
              </section>
            )}
            <span className="sr-only" role="status" aria-live="polite">
              {announcement}
            </span>
          </>
        )
      )}
      {modal}
    </main>
  );
}
createRoot(document.getElementById('app')!).render(<App />);
registerPWA();
