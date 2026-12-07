import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { CARDS, CARD, SCHOOLS, HOUSES, ENCOUNTERS, cardText, type School } from './content';
import {
  freshCareer,
  copy,
  hash,
  houseOf,
  intent,
  cost,
  previewCard,
  validCareer,
  validRun,
  type Career,
  type Run,
  type Mode,
} from './rules';
import { createVellumHost, type VellumAction } from './sim/kernel';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';

type Save = {
  version: 1;
  career: Career;
  run: Run | null;
  settings: AudioSettings;
  seen: boolean;
  checkpoint?: string;
};
const KEY = 'vellum-oath-save';

const initial = (): Save => ({
  version: 1 as const,
  career: freshCareer(),
  run: null,
  settings: defaultAudio(),
  seen: false,
});

const valid = (v: unknown): v is Save => {
  const s = v as Save;
  return (
    !!s &&
    s.version === 1 &&
    validCareer(s.career) &&
    (s.run === null || validRun(s.run)) &&
    !!s.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof s.settings[k as keyof AudioSettings] === 'boolean',
    ) &&
    typeof s.seen === 'boolean' &&
    (s.checkpoint === undefined || typeof s.checkpoint === 'string')
  );
};

const sound = new Sound(defaultAudio(), [146.83, 220, 293.66, 261.63, 174.61, 220], 'triangle');

function Sigil({ school }: { school: School }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="27" />
      <path
        d={
          {
            ember: 'M33 8Q46 27 42 36Q52 32 49 24Q65 54 33 56Q7 54 15 33Q17 44 24 40Q19 27 33 8Z',
            jade: 'M13 50Q10 10 51 12Q58 48 13 50ZM15 48L43 21M30 33L23 22M30 33L44 36',
            iron: 'M13 16L32 8L51 16V35Q46 49 32 56Q18 49 13 35ZM32 17V45M22 30H42',
            echo: 'M12 38Q21 12 33 32T53 25M12 49Q21 23 33 43T53 36M14 15H49',
          }[school]
        }
      />
    </svg>
  );
}

function Portrait({ house, className = '' }: { house: number; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`portrait ${className}`}
      style={{ backgroundPosition: `${((house % 4) * 100) / 3}% ${house < 4 ? 0 : 100}%` }}
    />
  );
}

type DragState = {
  index: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  zone: 'none' | 'write' | 'seal';
};

function App() {
  const [save, setSave] = useState<Save>(() => readStored(KEY, initial, valid));
  const [screen, setScreen] = useState('menu');
  const [school, setSchool] = useState<School>('ember');
  const [chapter, setChapter] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [route, setRoute] = useState<Run['route']>('open');
  const [seedText, setSeedText] = useState('');
  const [ascension, setAscension] = useState(0);
  const [filter, setFilter] = useState<School>('ember');
  const [back, setBack] = useState('menu');
  const [drag, setDrag] = useState<DragState | null>(null);
  const [pressing, setPressing] = useState<number | null>(null);

  const lawsRef = useRef<HTMLDivElement | null>(null);
  const arenaRef = useRef<HTMLElement | null>(null);
  const hostRef = useRef<ReturnType<typeof createVellumHost> | null>(null);
  const live = useRef(save);
  live.current = save;
  sound.settings = save.settings;

  const getHost = () => {
    if (hostRef.current) return hostRef.current;
    const initialSave = live.current;
    const host = createVellumHost(initialSave.run?.seed ?? 1);
    let loaded = false;
    if (initialSave.checkpoint) {
      try {
        const restored = host.load(initialSave.checkpoint);
        if (
          validCareer(restored.entities.career) &&
          (restored.entities.run === null || validRun(restored.entities.run))
        ) {
          loaded = true;
        }
      } catch {
        /* Corrupt or stale checkpoint falls back to hydrating validated save fields. */
      }
    }
    if (!loaded) {
      host.boot(initialSave.run?.seed ?? 1);
      host.dispatch({
        type: 'HYDRATE_STATE',
        payload: { career: initialSave.career, run: initialSave.run },
      });
    }
    hostRef.current = host;
    return host;
  };

  const persist = (s: Save) => {
    setSave(s);
    writeStored(KEY, s);
  };

  const markSeen = () => {
    if (live.current.seen) return;
    const s = copy(live.current);
    s.seen = true;
    persist(s);
  };

  const change = (s: string) => {
    sound.unlock();
    sound.stop();
    setScreen(s);
    setSelected(null);
    setDrag(null);
    setPressing(null);
    window.scrollTo(0, 0);
    if (s === 'play') sound.resume();
  };

  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        writeStored(KEY, live.current);
        sound.stop();
        setScreen((s) => (s === 'play' ? 'pause' : s));
      }
    };
    document.addEventListener('visibilitychange', hidden);
    const pagehide = () => {
      sound.stop();
      writeStored(KEY, live.current);
    };
    window.addEventListener('pagehide', pagehide);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', pagehide);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('quiet', save.settings.reducedMotion);
    (window as unknown as { __vellum: { state: () => Run | null } }).__vellum = {
      state: () => copy(live.current.run),
    };
  }, [save.settings.reducedMotion]);

  function action(act: VellumAction, cue?: 'write' | 'seal' | 'break' | 'beat') {
    const before = live.current.run?.status;
    if (!live.current.run) return;
    const host = getHost();
    const { snapshot, events } = host.dispatch(act);
    if (events.some((e) => e.type === 'ACTION_REJECTED')) {
      sound.tone(110, 0.09, 0.06);
      return;
    }
    const nextRun = copy(snapshot.entities.run);
    const s: Save = {
      ...live.current,
      career: copy(snapshot.entities.career),
      run: nextRun,
      seen: true,
      checkpoint: host.save(),
    };
    persist(s);
    setSelected(null);
    setDrag(null);
    if (nextRun && nextRun.status !== before) {
      sound.comboTone(nextRun.status === 'lost' ? 0 : 7, 293.66, 0.22, 0.09);
    } else if (cue === 'write' && nextRun) {
      sound.comboTone(Math.max(0, nextRun.played - 1));
    } else if (cue === 'seal') {
      sound.tone(329.63, 0.14, 0.08);
      setTimeout(() => sound.tone(493.88, 0.16, 0.07), 55);
    } else if (cue === 'break') {
      sound.tone(196, 0.18, 0.09);
    } else {
      sound.tone(220, 0.12, 0.06);
    }
  }

  function startRunWith(
    runSchool: School,
    mode: Mode,
    seed: number,
    startStage: number,
    runAscension: number,
    day: string,
  ) {
    const host = getHost();
    host.boot(seed >>> 0);
    host.dispatch({
      type: 'HYDRATE_STATE',
      payload: { career: live.current.career, run: null },
    });
    const { snapshot } = host.dispatch({
      type: 'START_RUN',
      payload: {
        school: runSchool,
        mode,
        seed: seed >>> 0,
        start: startStage,
        ascension: runAscension,
        day,
      },
    });
    const s: Save = {
      ...live.current,
      career: copy(snapshot.entities.career),
      run: copy(snapshot.entities.run),
      checkpoint: host.save(),
    };
    persist(s);
    change('play');
  }

  function start(mode: Mode) {
    const day = new Date().toISOString().slice(0, 10),
      seed =
        mode === 'daily'
          ? hash(day)
          : /^\d{1,10}$/.test(seedText.trim())
            ? Number(seedText) >>> 0
            : hash(seedText.trim() || `${Date.now()}-${save.career.duels}`);
    startRunWith(
      mode === 'daily' ? SCHOOLS[seed % 4].id : school,
      mode,
      seed,
      mode === 'campaign' ? chapter * 6 : 0,
      mode === 'daily' ? 0 : ascension,
      mode === 'daily' ? day : '',
    );
  }

  function settings() {
    setBack(screen);
    change('settings');
  }

  const r = save.run,
    c = save.career;

  const label = (
    t: string,
    fn: () => void,
    props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
      'data-testid'?: string;
      'data-action'?: string;
    } = {},
  ) => (
    <button {...props} onClick={fn}>
      {t}
    </button>
  );

  const heading = (title: string, fn = () => change('menu')) => (
    <header>
      <button className="back" onClick={fn} aria-label="Back">
        ‹
      </button>
      <span>{title}</span>
      <span className="seal-mark">V</span>
    </header>
  );

  const detectZone = (clientY: number, dy: number): DragState['zone'] => {
    const lawsRect = lawsRef.current?.getBoundingClientRect();
    if (lawsRect && clientY <= lawsRect.bottom + 14) return 'seal';
    const arenaRect = arenaRef.current?.getBoundingClientRect();
    if (arenaRect && clientY <= arenaRect.bottom + 18 && dy < -50) return 'write';
    if (dy < -75) return 'write';
    return 'none';
  };

  function startCardPointer(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    sound.unlock();
    markSeen();
    setPressing(index);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({
      index,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      zone: 'none',
    });
  }

  function moveCardPointer(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    if (!drag || drag.index !== index) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const zone = detectZone(e.clientY, dy);
    setDrag({ ...drag, dx, dy, zone });
  }

  function endCardPointer(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    setPressing(null);
    if (!drag || drag.index !== index) return;
    const dist = Math.hypot(drag.dx, drag.dy);
    const zone = detectZone(e.clientY, drag.dy);
    setDrag(null);
    if (zone === 'write') {
      action({ type: 'PLAY_CARD', payload: { index } }, 'write');
    } else if (zone === 'seal') {
      action({ type: 'SEAL_CARD', payload: { index } }, 'seal');
    } else if (dist < 14) {
      setSelected(index);
      sound.tone(261.63, 0.05, 0.04);
    }
  }

  const showOnboarding =
    !!r &&
    r.status === 'battle' &&
    !save.seen &&
    r.turns === 0 &&
    r.played === 0 &&
    r.laws.length === 0;

  const firstPlayableIdx = r ? r.hand.findIndex((id) => cost(r, id) <= r.energy) : -1;

  function card(id: string, opts: { index?: number; reward?: boolean; book?: boolean } = {}) {
    const x = CARD[id],
      up = r?.upgrades.includes(id),
      idx = opts.index;
    const isBattleCard = !opts.reward && !opts.book && idx !== undefined && !!r;
    const isDragging = isBattleCard && drag?.index === idx && Math.hypot(drag.dx, drag.dy) > 10;
    const isResonant =
      isBattleCard && r.laws.some((l) => CARD[l.id].school === x.school);
    const isOnboardingTarget = showOnboarding && idx === firstPlayableIdx;
    const unaffordable = isBattleCard && cost(r, id) > r.energy;

    return (
      <button
        key={`${id}-${idx ?? ''}`}
        className={`clause ${x.school} ${selected === idx && !opts.book ? 'chosen' : ''} ${
          pressing === idx ? 'pressing' : ''
        } ${isDragging ? 'dragging' : ''} ${isResonant ? 'resonant' : ''} ${
          isOnboardingTarget ? 'onboarding-target' : ''
        } ${unaffordable ? 'unaffordable' : ''}`}
        style={
          isDragging && drag
            ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.06) rotate(${drag.dx * 0.03}deg)` }
            : undefined
        }
        data-card={id}
        data-hand={idx}
        onPointerDown={isBattleCard ? (e) => startCardPointer(idx, e) : undefined}
        onPointerMove={isBattleCard ? (e) => moveCardPointer(idx, e) : undefined}
        onPointerUp={isBattleCard ? (e) => endCardPointer(idx, e) : undefined}
        onPointerCancel={() => {
          setPressing(null);
          setDrag(null);
        }}
        onClick={() => {
          if (opts.reward) action({ type: 'REVISE', payload: { choice: id, route } });
          else if (!opts.book && idx !== undefined) setSelected(idx);
        }}
        aria-label={`${x.name}. ${cardText(x, up)}. Cost ${r ? cost(r, id) : x.cost}`}
        disabled={opts.reward && (r?.deck.length ?? 0) >= 36}
      >
        <span className="card-cost">{r && isBattleCard ? cost(r, id) : x.cost}</span>
        {isResonant && <span className="card-res">RES</span>}
        <Sigil school={x.school} />
        <b>
          {x.name}
          {up ? ' +' : ''}
        </b>
        <small>{cardText(x, up)}</small>
        <span className="card-school">{x.school.toUpperCase()}</span>
        {isOnboardingTarget && (
          <span className="ghost-hand" aria-hidden="true">
            <svg viewBox="0 0 36 36">
              <path d="M18 6v14M12 12l6-6 6 6" />
              <circle cx="18" cy="26" r="5" />
            </svg>
          </span>
        )}
      </button>
    );
  }

  const winCopy = r ? HOUSES[Math.floor(r.stage / 6)].ending : '';
  const activePreview =
    r && r.status === 'battle' && (drag?.index ?? selected) !== null
      ? previewCard(r, (drag?.index ?? selected)!)
      : null;

  return (
    <main className={`screen-${screen}`}>
      {screen === 'menu' && (
        <section className="title-page">
          <div className="masthead">
            <span>AN UNWRITTEN WORLD</span>
            <button aria-label="Settings" data-testid="settings" onClick={settings}>
              ⚙
            </button>
          </div>
          <div className="cover-art">
            <Portrait house={7} />
            <span className="vertical-label">THE LAST TESTAMENT</span>
            <div className="book-title">
              <small>THE BOOK OF</small>
              <h1>
                VELLUM
                <br />
                <em>OATH</em>
              </h1>
            </div>
          </div>
          <p className="tagline">
            Write clauses to strike and guard. Seal laws for three beats—or break them at a price.
          </p>
          <div className="oath-picker" aria-label="Choose an oath">
            {SCHOOLS.map((s) => (
              <button
                key={s.id}
                aria-pressed={school === s.id}
                onClick={() => setSchool(s.id)}
                className={s.id}
              >
                <Sigil school={s.id} />
                <b>{s.name}</b>
              </button>
            ))}
          </div>
          <p className="oath-detail">{SCHOOLS.find((s) => s.id === school)!.detail}</p>
          {r &&
            label(
              `${r.status === 'lost' ? 'Last testament' : r.status === 'won' ? 'Completed journey' : 'Continue'} · ${ENCOUNTERS[r.stage].name}`,
              () => change('play'),
              { 'data-testid': 'continue', className: 'continue' },
            )}
          <button className="primary" data-testid="new-game" onClick={() => start('campaign')}>
            Start chapter {chapter + 1} <span>→</span>
          </button>
          <button className="chapter-link" onClick={() => change('chapters')}>
            {HOUSES[chapter].name} · choose chapter
          </button>
          <label className="seed-field">
            EXPEDITION SEED
            <input
              value={seedText}
              maxLength={40}
              placeholder="Optional · repeat any signature"
              onChange={(e) => setSeedText(e.target.value)}
            />
          </label>
          {c.ascension > 0 && (
            <label className="seed-field">
              ASCENSION
              <select value={ascension} onChange={(e) => setAscension(Number(e.target.value))}>
                {Array.from({ length: Math.min(8, c.ascension) + 1 }, (_, n) => (
                  <option key={n} value={n}>
                    {n === 0 ? 'Original covenant' : `Ascension ${n} · stronger rivals`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mode-links">
            {label('Seeded expedition', () => start('expedition'))}
            {label('Daily covenant', () => start('daily'))}
            {label('Endless chronicle', () => start('endless'))}
          </div>
          <footer>
            {label('The 72 clauses', () => change('codex'))}
            {label('Chronicle', () => change('stats'))}
            {label('Credits', () => change('credits'))}
          </footer>
        </section>
      )}

      {screen === 'chapters' && (
        <>
          {heading('EIGHT HOUSES. FORTY-EIGHT DUELS.')}
          <h1 className="page-title">
            The unbound
            <br />
            <em>chapters.</em>
          </h1>
          <div className="house-map">
            {HOUSES.map((h, i) => (
              <button
                key={h.name}
                data-chapter={i}
                disabled={i * 6 > c.unlocked}
                onClick={() => {
                  setChapter(i);
                  change('menu');
                }}
              >
                <Portrait house={i} />
                <b>
                  {i + 1}. {h.name}
                </b>
                <span>
                  {i * 6 > c.unlocked
                    ? 'Defeat the previous house'
                    : c.medals
                        .slice(i * 6, i * 6 + 6)
                        .map((x) => (x ? '◆' : '◇'))
                        .join(' ')}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {screen === 'play' && r && (
        <div className="battle-shell">
          <header className="duel-header">
            <button data-testid="pause" aria-label="Pause" onClick={() => change('pause')}>
              Ⅱ
            </button>
            <div className="header-meta">
              <span>
                {r.mode === 'campaign'
                  ? `CH.${Math.floor(r.stage / 6) + 1} · DUEL ${(r.stage % 6) + 1}/6`
                  : `${r.mode.toUpperCase()} · ${r.depth + 1}${r.mode === 'endless' ? '' : '/12'}`}
              </span>
              {r.played > 0 && r.status === 'battle' && (
                <em className="cadence-pill">CADENCE +{r.played}</em>
              )}
            </div>
            <div className="header-right">
              {r.status === 'battle' && <span className="ink-pill">INK {r.energy}</span>}
              <button aria-label="View deck" onClick={() => change('deck')}>
                ▤ <small>{r.deck.length}</small>
              </button>
            </div>
          </header>

          {r.status === 'battle' && (
            <>
              <div
                ref={lawsRef}
                className={`laws ${drag?.zone === 'seal' ? 'drop-active' : ''}`}
                aria-label="Sealed laws"
              >
                {[0, 1].map((i) =>
                  r.laws[i] ? (
                    <button
                      key={i}
                      data-break={i}
                      onClick={() => action({ type: 'BREAK_LAW', payload: { index: i } }, 'break')}
                    >
                      <Sigil school={CARD[r.laws[i].id].school} />
                      <span>
                        <b>{CARD[r.laws[i].id].name}</b>
                        <small>
                          {r.laws[i].charges}B · +{7 + r.laws[i].charges * 2} DMG
                          {r.laws[i].charges >= 2 ? ' +1 INK' : ''}
                        </small>
                      </span>
                      <em>BREAK</em>
                    </button>
                  ) : (
                    <div key={i} className="empty-law">
                      EMPTY SEAL
                      <br />
                      <small>
                        {drag?.zone === 'seal' && activePreview
                          ? activePreview.sealLaw
                          : '2 INK · 3 BEATS'}
                      </small>
                    </div>
                  ),
                )}
              </div>

              <section
                ref={arenaRef}
                className={`duel-arena ${drag?.zone === 'write' ? 'drop-active' : ''}`}
                data-testid="game-board"
              >
                <div className={`rival ${intent(r).enraged ? 'awakened' : ''}`}>
                  <Portrait house={Math.floor(r.stage / 6)} />
                  <div className="rival-name">
                    <small>{houseOf(r).name}</small>
                    <h2>{ENCOUNTERS[r.stage].name}</h2>
                  </div>
                  <div className="afflictions">
                    {r.enemy.guard > 0 && <b>GUARD {r.enemy.guard}</b>}
                    {r.enemy.burn > 0 && <b>BURN {r.enemy.burn}</b>}
                    {r.enemy.poison > 0 && <b>VENOM {r.enemy.poison}</b>}
                    {r.enemy.weak > 0 && <b>WEAK {r.enemy.weak}</b>}
                    {r.enemy.expose > 0 && <b>EXPOSED {r.enemy.expose}</b>}
                  </div>
                  <div className="enemy-life">
                    <span>
                      {r.enemy.hp} / {r.enemy.maxHp}
                    </span>
                    <meter
                      min={0}
                      max={r.enemy.maxHp}
                      value={r.enemy.hp}
                      aria-label="Rival health"
                    />
                  </div>
                </div>

                {drag?.zone === 'write' && activePreview && (
                  <div className="drop-preview" role="status">
                    WRITE ·{' '}
                    {[
                      activePreview.estimatedDamage > 0 ? `-${activePreview.estimatedDamage} HP` : '',
                      activePreview.guard > 0 ? `+${activePreview.guard} GUARD` : '',
                      activePreview.cadence > 0 ? `CADENCE +${activePreview.cadence}` : '',
                      activePreview.resonance ? 'RESONANCE +2' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || CARD[r.hand[drag.index]].name}
                  </div>
                )}

                <p className="house-rule">{houseOf(r).text}</p>

                <div className="intent" aria-label="Telegraphed next three beats">
                  {[0, 1, 2].map((n) => {
                    const i = intent(r, n);
                    return (
                      <div className={n === 0 ? 'now' : ''} key={n}>
                        <small>{i.beat}</small>
                        <b>
                          {i.damage} <span>ATK</span>
                          {i.guard ? ` / ${i.guard} GRD` : ''}
                        </b>
                        {(i.special || i.rankRule) && (
                          <em>{[i.special, i.rankRule].filter(Boolean).join(' · ')}</em>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="player-strip">
                  <span>
                    HEART{' '}
                    <b>
                      {r.hp}/{r.maxHp}
                    </b>
                  </span>
                  <span>
                    GUARD <b>{r.guard}</b>
                  </span>
                  <span>
                    INK <b>{r.energy}</b>
                  </span>
                  {r.poison > 0 && <span className="danger">POISON {r.poison}</span>}
                  {r.debt > 0 && <span className="danger">DEBT +{r.debt}</span>}
                </div>
              </section>

              <div className="hand-zone">
                <div className="hand-label">
                  <span>CLAUSES · DRAG UP OR TAP</span>
                  <span>{r.played}/8 WRITTEN</span>
                </div>
                <div className="hand" aria-label="Hand">
                  {r.hand.map((id, i) => card(id, { index: i }))}
                </div>
                <div className="writing-desk">
                  {selected !== null && r.hand[selected] && activePreview ? (
                    <>
                      <div className="selected-text">
                        <b>
                          {CARD[r.hand[selected]].name}
                          {activePreview.resonance ? ' · RESONANCE +2' : ''}
                          {activePreview.cadence > 0 ? ` · CADENCE +${activePreview.cadence}` : ''}
                        </b>
                        <span>
                          {cardText(CARD[r.hand[selected]], r.upgrades.includes(r.hand[selected]))}
                          {activePreview.estimatedDamage > 0
                            ? ` (→ ${activePreview.estimatedDamage} dmg)`
                            : ''}
                        </span>
                        <small>Sealed: {CARD[r.hand[selected]].law}</small>
                      </div>
                      <div className="desk-actions">
                        <button
                          className="primary"
                          data-testid="write"
                          disabled={r.energy < cost(r, r.hand[selected]) || r.played >= 8}
                          onClick={() => action({ type: 'PLAY_CARD', payload: { index: selected } }, 'write')}
                        >
                          Write · {cost(r, r.hand[selected])} ink
                        </button>
                        <button
                          data-testid="seal"
                          disabled={r.energy < 2 || r.laws.length >= 2 || r.played >= 8}
                          onClick={() => action({ type: 'SEAL_CARD', payload: { index: selected } }, 'seal')}
                        >
                          Seal · 2 ink
                        </button>
                      </div>
                    </>
                  ) : null}
                  <button
                    className="end-beat"
                    data-testid="end-beat"
                    onClick={() => action({ type: 'END_BEAT', payload: {} }, 'beat')}
                  >
                    End {intent(r).beat}{' '}
                    <span>{Math.max(0, intent(r).damage + r.debt - r.guard)} incoming →</span>
                  </button>
                </div>
              </div>
              <p className="dispatch" role="status">
                {r.log[0]}
              </p>
            </>
          )}

          {r.status === 'reward' && (
            <section className="revision" data-testid="result" data-outcome="won">
              <small>THE RIVAL YIELDS</small>
              <h1>
                A better
                <br />
                <em>sentence.</em>
              </h1>
              <p>
                {r.hp}/{r.maxHp} heart · {r.coins} seals · {r.beat + 1} beats
              </p>
              <p>
                Choose one clause, rest, refine, or remove a clause. Every choice also restores 3
                heart.
              </p>
              <div className="route-choice" aria-label="Next route">
                {(['open', 'bold', 'sheltered'] as const).map((x) => (
                  <button key={x} aria-pressed={route === x} onClick={() => setRoute(x)}>
                    {x}
                    <small>
                      {x === 'bold'
                        ? '+2 enemy strike / +5 seals'
                        : x === 'sheltered'
                          ? '-1 enemy strike / -3 health'
                          : 'standard opponent'}
                    </small>
                  </button>
                ))}
              </div>
              <div className="rewards">{r.offers.map((id) => card(id, { reward: true }))}</div>
              <button
                className="primary"
                data-revise="rest"
                onClick={() => action({ type: 'REVISE', payload: { choice: 'rest', route } })}
              >
                Rest · restore 13 heart
              </button>
              <div className="revision-list">
                <h3>
                  Refine a clause <small>+2 to its force and protection</small>
                </h3>
                {[...new Set(r.deck)]
                  .filter((id) => !r.upgrades.includes(id))
                  .map((id) => (
                    <button
                      key={id}
                      data-refine={id}
                      onClick={() => action({ type: 'REVISE', payload: { choice: `refine:${id}`, route } })}
                    >
                      {CARD[id].name} +
                    </button>
                  ))}
                <h3>
                  Remove a clause <small>Minimum deck: 8</small>
                </h3>
                {[...new Set(r.deck)].map((id) => (
                  <button
                    key={id}
                    disabled={r.deck.length <= 8}
                    data-purge={id}
                    onClick={() => action({ type: 'REVISE', payload: { choice: `purge:${id}`, route } })}
                  >
                    Remove {CARD[id].name}
                  </button>
                ))}
              </div>
              <button disabled={r.coins < 12 || r.hp === r.maxHp} onClick={() => action({ type: 'BUY_REST', payload: {} })}>
                Spend 12 seals · restore 14 heart ({r.coins} held)
              </button>
            </section>
          )}

          {r.status === 'chapter' && (
            <section className="chapter-end" data-testid="chapter-complete">
              <Portrait house={Math.floor(r.stage / 6)} />
              <small>CHAPTER {Math.floor(r.stage / 6) + 1} UNBOUND</small>
              <h1>
                The seal
                <br />
                <em>is broken.</em>
              </h1>
              <p>{winCopy}</p>
              <p>
                Your deck and upgrades carry forward. This chapter is now a permanent starting
                point.
              </p>
              {label('Continue into the next house', () => action({ type: 'CONTINUE_CHAPTER', payload: {} }), {
                'data-testid': 'next-chapter',
                className: 'primary',
              })}
              {label('Return to the cover', () => change('menu'))}
            </section>
          )}

          {(r.status === 'won' || r.status === 'lost') && (
            <section className="ending" data-testid="result" data-outcome={r.status}>
              <Portrait house={r.status === 'won' ? 7 : Math.floor(r.stage / 6)} />
              <small>{r.status === 'won' ? 'A COVENANT COMPLETE' : 'THE INK RUNS DRY'}</small>
              <h1>{r.status === 'won' ? 'The page is yours.' : 'Leave a margin.'}</h1>
              {r.status === 'lost' && (
                <div className="near-miss">
                  Rival survived with <b>{r.enemy.hp}</b> / {r.enemy.maxHp} HP
                </div>
              )}
              <p>
                {r.status === 'won'
                  ? HOUSES[7].ending
                  : 'A different clause, an earlier seal, one less broken promise. Your discoveries and unlocked chapters are safe.'}
              </p>
              <p className="ending-stats">
                {r.depth} duels · {r.turns} beats · {r.breaks} broken laws
              </p>
              {label(r.status === 'lost' ? 'Instant retry' : 'Begin another journey', () => start(r.mode), {
                'data-testid': 'restart',
                className: 'primary',
              })}
              {label('Return to the cover', () => change('menu'))}
            </section>
          )}
        </div>
      )}

      {screen === 'pause' && (
        <section className="pause">
          {heading('A MOMENT BETWEEN WORDS')}
          <h1>
            The house
            <br />
            <em>can wait.</em>
          </h1>
          {label('Continue the duel', () => change('play'), {
            'data-testid': 'resume',
            className: 'primary',
          })}
          {label(
            'Restart this journey',
            () => {
              if (r) {
                startRunWith(r.school, r.mode, r.seed, r.start, r.ascension, r.day);
              }
            },
            { 'data-testid': 'restart' },
          )}
          {label('Settings', settings, { 'data-testid': 'settings' })}
          {label('Return to the cover', () => change('menu'), { 'data-action': 'home' })}
        </section>
      )}

      {screen === 'settings' && (
        <section className="settings">
          {heading('THE QUIETER PAGE', () => change(back))}
          <h1>
            Make room
            <br />
            <em>to think.</em>
          </h1>
          {(['music', 'sfx', 'reducedMotion'] as const).map((k) => (
            <label key={k}>
              <span>
                {k === 'music'
                  ? 'Chamber music'
                  : k === 'sfx'
                    ? 'Ink & wax sounds'
                    : 'Reduced motion'}
              </span>
              <input
                type="checkbox"
                data-testid={k}
                checked={save.settings[k]}
                onChange={(e) => {
                  const s = copy(save);
                  s.settings[k] = e.target.checked;
                  persist(s);
                  sound.settings = s.settings;
                  sound.unlock();
                  sound.tone(220);
                }}
              />
            </label>
          ))}
          <p>Music and effects start only after your touch. Progress stays on this device.</p>
          {label('Return', () => change(back), { 'data-testid': 'back', className: 'primary' })}
        </section>
      )}

      {(screen === 'codex' || screen === 'deck') && (
        <>
          {heading(screen === 'deck' ? 'YOUR LIVING TESTAMENT' : 'THE SEVENTY-TWO CLAUSES', () =>
            change(screen === 'deck' ? 'play' : 'menu'),
          )}
          <div className="school-tabs">
            {SCHOOLS.map((s) => (
              <button key={s.id} onClick={() => setFilter(s.id)} aria-pressed={filter === s.id}>
                {s.name}
              </button>
            ))}
          </div>
          <p className="book-note">
            {screen === 'deck'
              ? `${r!.deck.length} clauses · ${r!.upgrades.length} refined. Select a clause during battle to see its seal.`
              : `${c.discovered.length}/72 encountered. Every clause is earned through play. Four schools can be combined in any deck.`}
          </p>
          <div className="card-book">
            {(screen === 'deck' ? r!.deck : CARDS.map((c) => c.id))
              .filter((id) => CARD[id].school === filter)
              .map((id, i) => card(id, { book: true, index: i }))}
          </div>
        </>
      )}

      {screen === 'stats' && (
        <section className="chronicle">
          {heading('THE CHRONICLE')}
          <h1>
            What your
            <br />
            <em>ink remembers.</em>
          </h1>
          <dl>
            <div>
              <dt>Duels won</dt>
              <dd>{c.duels}</dd>
            </div>
            <div>
              <dt>Campaign seals</dt>
              <dd>{c.medals.reduce((a, b) => a + b, 0)}/144</dd>
            </div>
            <div>
              <dt>Clauses found</dt>
              <dd>{c.discovered.length}/72</dd>
            </div>
            <div>
              <dt>Completed journeys</dt>
              <dd>{c.wins}</dd>
            </div>
            <div>
              <dt>Longest journey</dt>
              <dd>{c.best}</dd>
            </div>
            <div>
              <dt>Lost covenants</dt>
              <dd>{c.losses}</dd>
            </div>
          </dl>
          <h3>Daily signatures</h3>
          {Object.entries(c.daily)
            .slice(-12)
            .map(([d, n]) => (
              <p key={d}>
                {d} · {n}
              </p>
            ))}
        </section>
      )}

      {screen === 'credits' && (
        <section className="credits">
          {heading('MADE OF INK AND INTENT')}
          <h1>
            Vellum
            <br />
            <em>Oath.</em>
          </h1>
          <p>
            An original tactical card game. React and TypeScript handle a deterministic rules engine
            and a portrait writing table.
          </p>
          <p>
            The eight rival-house illustrations were created specifically for this game with OpenAI
            image generation. Clauses, houses, rules, writing, sigils and procedural chamber music
            are original. No reference-game assets are used.
          </p>
          <p>
            Visual research: Dawncaster's illustrated portrait framing and vivid combat hierarchy.
            No ads, purchases, accounts or online dependency.
          </p>
          <p>
            72 clauses · 48 duels · four oath schools · eight rival edicts · daily, seeded and
            endless covenants.
          </p>
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
registerPWA();
