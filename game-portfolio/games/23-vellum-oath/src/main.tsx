import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import './folio.css';
import { Leaf, Wax, LawSlot, Portrait, schoolNumber } from './leaves';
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

const sound = new Sound();
type Zone = 'none' | 'write' | 'seal';
type Gesture = {
  index: number;
  pointer: number;
  x: number;
  y: number;
  source: HTMLButtonElement;
  ghost: HTMLElement | null;
  rect: DOMRect;
  moved: boolean;
  frame: number;
  clientX: number;
  clientY: number;
  zone: Zone;
};

function App() {
  const [save, setSave] = useState<Save>(() => readStored(KEY, initial, valid));
  const [screen, setScreen] = useState('menu');
  const [school, setSchool] = useState<School>('ember');
  const [chapter, setChapter] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [route, setRoute] = useState<Run['route']>('open');
  const [seedText, setSeedText] = useState('');
  const [ascension, setAscension] = useState(0);
  const [filter, setFilter] = useState<School>('ember');
  const [back, setBack] = useState('menu');
  const [zone, setZone] = useState<Zone>('none');
  const [receipt, setReceipt] = useState('');
  const [mark, setMark] = useState({ action: '', serial: 0, slot: -1, hit: false });
  const drag = useRef<Gesture | null>(null);
  const skipClick = useRef(false);
  const handKeys = useRef<number[]>([]);
  const serial = useRef(0);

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
    live.current = s;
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
    setMark({ action: '', serial: 0, slot: -1, hit: false });
    setSelected(null);
    clearGesture();
    setReceipt('');
    window.scrollTo(0, 0);
    if (s === 'play' && live.current.run?.status === 'battle') {
      const run = live.current.run;
      sound.resume(schoolNumber(run.school), Math.floor(run.stage / 6));
    }
  };

  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        writeStored(KEY, live.current);
        clearGesture();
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
    const previous = live.current.run;
    if (!previous) return;
    const host = getHost();
    const { snapshot, events } = host.dispatch(act);
    if (events.some((e) => e.type === 'ACTION_REJECTED')) {
      setReceipt(
        previous.played >= 8
          ? 'Eight clauses already written this beat.'
          : act.type === 'SEAL_CARD' && previous.laws.length >= 2
            ? 'Both law positions are occupied.'
            : 'Insufficient ink for this clause.',
      );
      sound.cue('deny');
      clearGesture(true);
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
    if (act.type === 'PLAY_CARD' || act.type === 'SEAL_CARD')
      handKeys.current.splice(act.payload.index, 1);
    else if (act.type !== 'BREAK_LAW') handKeys.current = [];
    persist(s);
    if (cue) window.setTimeout(registerPWA, 350);
    setSelected(null);
    clearGesture();
    if (!nextRun) return;
    setRevisionNote('');
    let summary = '';
    if (cue) {
      const differences = [
        ['heart', nextRun.hp - previous.hp],
        ['rival heart', nextRun.enemy.hp - previous.enemy.hp],
        ['guard', nextRun.guard - previous.guard],
        ['ink', nextRun.energy - previous.energy],
        ['debt', nextRun.debt - previous.debt],
        ['burn', nextRun.enemy.burn - previous.enemy.burn],
        ['rival poison', nextRun.enemy.poison - previous.enemy.poison],
      ] as const;
      summary = differences
        .filter(([, delta]) => delta !== 0)
        .map(([name, delta]) => (delta > 0 ? '+' : '') + delta + ' ' + name)
        .join(' · ');
      if (cue === 'beat' && previous.laws.length) {
        const lawChanges = nextRun.laws.map(
          (law) => CARD[law.id].name + ' · ' + law.charges + ' beats',
        );
        if (previous.beat !== nextRun.beat) {
          for (const law of previous.laws) {
            if (law.charges === 1) lawChanges.push(CARD[law.id].name + ' discharged');
          }
        }
        summary = [summary, ...lawChanges].filter(Boolean).join(' / ');
      }
    }
    setReceipt(summary);
    setMark((m) => ({
      serial: m.serial + 1,
      action: cue ?? '',
      hit: nextRun.enemy.hp < previous.enemy.hp,
      slot: act.type === 'BREAK_LAW' ? act.payload.index : -1,
    }));
    if (nextRun.status !== previous.status && nextRun.status !== 'battle') {
      sound.stop();
      sound.cue(nextRun.status === 'lost' ? 'fall' : 'cadence' + Math.floor(previous.stage / 6));
    } else if (nextRun.status === 'battle' && previous.status !== 'battle') {
      sound.resume(schoolNumber(nextRun.school), Math.floor(nextRun.stage / 6));
      sound.cue('close');
    } else {
      sound.cue(
        cue === 'write'
          ? 'nib'
          : cue === 'seal'
            ? 'stamp'
            : cue === 'break'
              ? 'break'
              : cue === 'beat'
                ? 'turn'
                : 'heal',
      );
      if (nextRun.hp > previous.hp) sound.cue('heal');
      else if (cue === 'beat' && nextRun.hp < previous.hp) sound.cue('hit');
      else if (nextRun.guard > previous.guard) sound.cue('ward');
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
    handKeys.current = [];
    persist(s);
    change('play');
    sound.cue('stamp');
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

  function detectZone(x: number, y: number): Zone {
    const contains = (element: HTMLElement | null) => {
      const rect = element?.getBoundingClientRect();
      return rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    };
    return contains(lawsRef.current) ? 'seal' : contains(arenaRef.current) ? 'write' : 'none';
  }

  function clearGesture(returnLeaf = false) {
    const g = drag.current;
    drag.current = null;
    if (g?.frame) cancelAnimationFrame(g.frame);
    const ghost = g?.ghost;
    if (ghost && returnLeaf) {
      ghost.classList.replace('floating-leaf', 'returning-leaf');
      const origin = g.source.getBoundingClientRect();
      const settle = ghost.animate(
        [
          { transform: ghost.style.transform },
          { transform: `translate(${origin.left - g.rect.left}px, ${origin.top - g.rect.top}px)` },
        ],
        { duration: 90, easing: 'ease-out' },
      );
      void settle.finished.then(
        () => ghost.remove(),
        () => ghost.remove(),
      );
    } else ghost?.remove();
    if (g?.source.hasPointerCapture?.(g.pointer)) g.source.releasePointerCapture(g.pointer);
    setZone('none');
  }

  function startCardPointer(index: number, e: React.PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return;
    skipClick.current = false;
    sound.cue('lift');
    markSeen();
    const source = e.currentTarget;
    source.setPointerCapture?.(e.pointerId);
    drag.current = {
      index,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      source,
      rect: source.getBoundingClientRect(),
      ghost: null,
      moved: false,
      frame: 0,
      clientX: e.clientX,
      clientY: e.clientY,
      zone: 'none',
    };
  }

  function moveCardPointer(e: React.PointerEvent) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 10) return;
    if (!g.moved) {
      g.moved = true;
      setSelected(g.index);
      if (
        !live.current.settings.reducedMotion &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        const ghost = g.source.cloneNode(true) as HTMLButtonElement;
        ghost.removeAttribute('data-hand');
        ghost.removeAttribute('data-card');
        ghost.tabIndex = -1;
        ghost.inert = true;
        ghost.setAttribute('aria-hidden', 'true');
        ghost.className = 'clause floating-leaf';
        ghost.style.cssText =
          'left:' +
          g.rect.left +
          'px;top:' +
          g.rect.top +
          'px;width:' +
          g.rect.width +
          'px;height:' +
          g.rect.height +
          'px;';
        document.body.appendChild(ghost);
        g.ghost = ghost;
      }
    }
    g.clientX = e.clientX;
    g.clientY = e.clientY;
    if (g.frame) return;
    g.frame = requestAnimationFrame(() => {
      g.frame = 0;
      const target = detectZone(g.clientX, g.clientY);
      if (g.ghost)
        g.ghost.style.transform = `translate3d(${g.clientX - g.x}px, ${g.clientY - g.y}px, 0) rotate(-3deg)`;
      if (g.zone !== target) {
        g.zone = target;
        setZone(target);
      }
    });
  }

  function cancelPointer(pointer: number) {
    if (drag.current?.pointer !== pointer) return;
    const { index, source, moved } = drag.current;
    clearGesture(true);
    skipClick.current = true;
    if (moved) {
      setSelected(index);
      setReceipt('Clause returned to hand.');
      source.focus({ preventScroll: true });
    }
  }

  function endCardPointer(e: React.PointerEvent) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    const target = g.moved ? detectZone(e.clientX, e.clientY) : 'none';
    skipClick.current = true;
    if (target === 'write') action({ type: 'PLAY_CARD', payload: { index: g.index } }, 'write');
    else if (target === 'seal') action({ type: 'SEAL_CARD', payload: { index: g.index } }, 'seal');
    else {
      clearGesture(g.moved);
      setSelected(g.index);
      setReceipt(g.moved ? 'Clause returned to hand.' : '');
      g.source.focus({ preventScroll: true });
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
    const isResonant = isBattleCard && r.laws.some((l) => CARD[l.id].school === x.school);
    const teach = showOnboarding && idx === firstPlayableIdx && isBattleCard;
    const offerPreview = () => {
      if (opts.reward) setRevisionNote(x.name + ' adds one copy. ' + x.law);
    };
    if (isBattleCard && handKeys.current[idx] === undefined)
      handKeys.current[idx] = ++serial.current;
    return (
      <Leaf
        key={isBattleCard ? handKeys.current[idx] : id + '-' + idx}
        id={id}
        up={up}
        price={isBattleCard ? cost(r, id) : x.cost}
        teach={teach}
        resonant={isResonant}
        className={[
          'clause',
          x.school,
          selected === idx && isBattleCard ? 'chosen' : '',
          teach ? 'onboarding-target' : '',
          isBattleCard && cost(r, id) > r.energy ? 'unaffordable' : '',
        ].join(' ')}
        readOnly={opts.book}
        onFocus={opts.reward ? offerPreview : undefined}
        onPointerEnter={opts.reward ? offerPreview : undefined}
        data-hand={isBattleCard ? idx : undefined}
        aria-pressed={isBattleCard ? selected === idx : undefined}
        onPointerDown={isBattleCard ? (e) => startCardPointer(idx, e) : undefined}
        onPointerMove={isBattleCard ? moveCardPointer : undefined}
        onPointerUp={isBattleCard ? endCardPointer : undefined}
        onPointerCancel={isBattleCard ? (e) => cancelPointer(e.pointerId) : undefined}
        onLostPointerCapture={isBattleCard ? (e) => cancelPointer(e.pointerId) : undefined}
        onKeyDown={
          isBattleCard
            ? (e) => {
                if (e.key === 'Escape' && drag.current) cancelPointer(drag.current.pointer);
              }
            : undefined
        }
        onClick={(e) => {
          if (opts.reward) action({ type: 'REVISE', payload: { choice: id, route } });
          else if (isBattleCard && (!skipClick.current || e.detail === 0)) {
            markSeen();
            setSelected(idx);
            setReceipt('');
            sound.cue('lift');
          }
          skipClick.current = false;
        }}
        disabled={opts.reward && (r?.deck.length ?? 0) >= 36}
      />
    );
  }

  const projectedStrike = r
    ? Math.max(
        0,
        intent(r).damage +
          r.debt -
          (intent(r).rankRule === 'shatter guard' ? Math.floor(r.guard / 2) : r.guard),
      )
    : 0;
  const winCopy = r ? HOUSES[Math.floor(r.stage / 6)].ending : '';
  const activePreview =
    r && r.status === 'battle' && selected !== null ? previewCard(r, selected!) : null;

  return (
    <main className={`screen-${screen}`}>
      {screen === 'menu' && (
        <section className="title-page">
          <div className="masthead">
            <span>The Court of Eight</span>
            <button aria-label="Settings" data-testid="settings" onClick={settings}>
              ⚙
            </button>
          </div>
          <div className="cover-art">
            <Portrait house={7} />
            <span className="vertical-label">THE LAST TESTAMENT</span>
            <div className="book-title">
              <small>A GAME OF CLAUSES & COVENANTS</small>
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
                onClick={() => {
                  setSchool(s.id);
                  sound.cue('stamp');
                }}
                className={s.id}
              >
                <Wax school={s.id} />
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
                  sound.cue('stamp');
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
        <div className={'battle-shell state-' + r.status} data-mark={mark.action}>
          <header className="duel-header">
            <button data-testid="pause" aria-label="Pause" onClick={() => change('pause')}>
              <i className="pause-icon" aria-hidden="true" />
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
                <i className="deck-icon" aria-hidden="true" /> <small>{r.deck.length}</small>
              </button>
            </div>
          </header>

          {r.status === 'battle' && (
            <>
              <div
                ref={lawsRef}
                className={`laws ${zone === 'seal' ? 'drop-active' : ''}`}
                aria-label="Sealed laws"
              >
                {[0, 1].map((slot) => (
                  <LawSlot
                    key={slot}
                    slot={slot}
                    law={r.laws[slot]}
                    forecast={
                      zone === 'seal' && activePreview
                        ? activePreview.sealCharges + ' beats · 2 ink'
                        : undefined
                    }
                    onBreak={() => action({ type: 'BREAK_LAW', payload: { index: slot } }, 'break')}
                  />
                ))}
                {mark.action === 'break' && (
                  <span
                    key={mark.serial}
                    aria-hidden="true"
                    className={'broken-wax slot-' + mark.slot}
                  >
                    <Wax school="ember" cracked />
                  </span>
                )}
              </div>

              <section
                ref={arenaRef}
                className={`duel-arena ${zone === 'write' ? 'drop-active' : ''}`}
                data-testid="game-board"
              >
                <div className={`rival ${intent(r).enraged ? 'awakened' : ''}`}>
                  {mark.hit && <i key={mark.serial} aria-hidden="true" className="strike-ripple" />}
                  <Portrait house={Math.floor(r.stage / 6)} />
                  <div className="rival-name">
                    <small>{houseOf(r).name}</small>
                    <h2>{ENCOUNTERS[r.stage].name}</h2>
                    <p className="house-rule">{houseOf(r).text}</p>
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

                {zone === 'write' && activePreview && (
                  <div className="drop-preview" role="status">
                    WRITE ·{' '}
                    {[
                      activePreview.estimatedDamage > 0
                        ? `-${activePreview.estimatedDamage} HP`
                        : '',
                      activePreview.guard > 0 ? `+${activePreview.guard} GUARD` : '',
                      activePreview.cadence > 0 ? `CADENCE +${activePreview.cadence}` : '',
                      activePreview.resonance ? 'RESONANCE +2' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || CARD[r.hand[selected!]].name}
                  </div>
                )}

                <div className="intent" aria-label="Telegraphed next three beats">
                  {[0, 1, 2].map((n) => {
                    const i = intent(r, n);
                    return (
                      <div className={n === 0 ? 'now' : ''} key={n}>
                        <small>
                          <i className={'intent-symbol sym-' + i.beat.toLowerCase()} />
                          {i.beat}
                        </small>
                        <b>
                          {i.damage} <span>ATK</span>
                          {i.guard ? ` / ${i.guard} GRD` : ''}
                          {n === 0 && r.debt > 0 && <em>+{r.debt} debt</em>}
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
                    <i className="status-icon heart-icon" /> Heart{' '}
                    <b>
                      {r.hp}/{r.maxHp}
                    </b>
                  </span>
                  <span>
                    <i className="status-icon guard-icon" /> Guard <b>{r.guard}</b>
                  </span>
                  <span>
                    <i className="status-icon ink-icon" /> Ink <b>{r.energy}</b>
                  </span>
                  {r.poison > 0 && <span className="danger">POISON {r.poison}</span>}
                  {r.debt > 0 && (
                    <span className="danger">
                      <i className="status-icon debt-icon" /> Debt +{r.debt}
                    </span>
                  )}
                </div>
              </section>

              <div className="hand-zone">
                <div className="hand-label">
                  <span>Your hand</span>
                  <span>{r.played}/8 written</span>
                </div>
                <div key={r.turns + '-' + r.stage} className="hand" aria-label="Hand">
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
                        <small>
                          Seal for {activePreview.sealCharges} beats · {CARD[r.hand[selected]].law}
                        </small>
                      </div>
                      {(r.played >= 8 ||
                        r.energy < activePreview.cost ||
                        r.energy < 2 ||
                        r.laws.length >= 2) && (
                        <small className="eligibility">
                          {r.played >= 8
                            ? 'Eight clauses written this beat.'
                            : [
                                r.energy < activePreview.cost
                                  ? 'Write needs ' + activePreview.cost + ' ink.'
                                  : '',
                                r.laws.length >= 2
                                  ? 'Both law positions occupied.'
                                  : r.energy < 2
                                    ? 'Seal needs 2 ink.'
                                    : '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                        </small>
                      )}
                      <div className="desk-actions">
                        <button
                          className="primary"
                          data-testid="write"
                          disabled={r.energy < cost(r, r.hand[selected]) || r.played >= 8}
                          onClick={() =>
                            action({ type: 'PLAY_CARD', payload: { index: selected } }, 'write')
                          }
                        >
                          Write · {cost(r, r.hand[selected])} ink
                        </button>
                        <button
                          data-testid="seal"
                          disabled={r.energy < 2 || r.laws.length >= 2 || r.played >= 8}
                          onClick={() =>
                            action({ type: 'SEAL_CARD', payload: { index: selected } }, 'seal')
                          }
                        >
                          Seal · 2 ink
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="desk-hint">
                      Choose a clause to read its terms.
                      <small>
                        Tap a leaf, or drag to the rival to write and the law slots to seal.
                      </small>
                    </p>
                  )}
                  <button
                    className="end-beat"
                    data-testid="end-beat"
                    onClick={() => action({ type: 'END_BEAT', payload: {} }, 'beat')}
                  >
                    End {intent(r).beat} <span>{projectedStrike} incoming →</span>
                  </button>
                </div>
              </div>
              <p className="dispatch" role="status" aria-live="polite">
                <span key={mark.serial} className="signature">
                  {r.log[0]}
                </span>
                {receipt && <small>{receipt}</small>}
              </p>
              <aside className="desk-codex">
                <div className="folio-tab">Clerk’s codex</div>
                {selected !== null && r.hand[selected] ? (
                  <div className="codex-proof">
                    {card(r.hand[selected], { book: true })}
                    <p>{CARD[r.hand[selected]].law}</p>
                  </div>
                ) : (
                  <div className="bound-deck">
                    <img src="./folio/deck-back.webp" alt="" />
                    <h3>Your testament</h3>
                  </div>
                )}
                <div className="deck-counts">
                  <span>{r.draw.length} to draw</span>
                  <span>{r.discard.length} discarded</span>
                </div>
                <hr />
                <b>{SCHOOLS[schoolNumber(r.school)].name} oath</b>
                <p>{SCHOOLS[schoolNumber(r.school)].detail}</p>
                <button onClick={() => change('deck')}>Consult your deck · {r.deck.length}</button>
              </aside>
            </>
          )}

          {r.status === 'reward' && (
            <section className="revision" data-testid="result" data-outcome="won">
              <div className="revision-cover">
                <Portrait house={Math.floor(r.stage / 6)} />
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
              </div>
              <div className="revision-offer">
                <h2>Choose your revision</h2>
                <div className="route-choice" aria-label="Next route">
                  {(['open', 'bold', 'sheltered'] as const).map((x) => (
                    <button
                      key={x}
                      aria-pressed={route === x}
                      onClick={() => {
                        setRoute(x);
                        sound.cue('stamp');
                      }}
                    >
                      {x}
                      <small>
                        {x === 'bold'
                          ? '+2 strike · +6 rival heart · +5 seals'
                          : x === 'sheltered'
                            ? '−1 strike · −3 rival heart'
                            : 'standard opponent'}
                      </small>
                    </button>
                  ))}
                </div>
                <p className="revision-note" aria-live="polite">
                  {revisionNote || 'Choose an offered leaf or revise your existing deck.'}
                </p>
                <div className="rewards">{r.offers.map((id) => card(id, { reward: true }))}</div>
                <button
                  className="primary"
                  data-revise="rest"
                  onClick={() => action({ type: 'REVISE', payload: { choice: 'rest', route } })}
                >
                  Rest · {Math.min(16, r.maxHp - r.hp)} heart after revision
                </button>
              </div>
              <div className="revision-list">
                <h2>Your testament</h2>
                <p>
                  {r.deck.length} clauses · {r.upgrades.length} refined
                </p>
                <h3>
                  Refine a clause <small>+2 to its force and protection</small>
                </h3>
                {[...new Set(r.deck)]
                  .filter((id) => !r.upgrades.includes(id))
                  .map((id) => (
                    <button
                      key={id}
                      onFocus={() =>
                        setRevisionNote(
                          CARD[id].name +
                            ' refined · ' +
                            cardText(CARD[id], true) +
                            ' · four beats sealed.',
                        )
                      }
                      onPointerEnter={() =>
                        setRevisionNote(
                          CARD[id].name +
                            ' refined · ' +
                            cardText(CARD[id], true) +
                            ' · four beats sealed.',
                        )
                      }
                      data-refine={id}
                      onClick={() =>
                        action({ type: 'REVISE', payload: { choice: `refine:${id}`, route } })
                      }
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
                    onFocus={() =>
                      setRevisionNote(
                        'Remove one ' +
                          CARD[id].name +
                          ' · ' +
                          (r.deck.length - 1) +
                          ' clauses remain.',
                      )
                    }
                    onPointerEnter={() =>
                      setRevisionNote(
                        'Remove one ' +
                          CARD[id].name +
                          ' · ' +
                          (r.deck.length - 1) +
                          ' clauses remain.',
                      )
                    }
                    data-purge={id}
                    onClick={() =>
                      action({ type: 'REVISE', payload: { choice: `purge:${id}`, route } })
                    }
                  >
                    Remove {CARD[id].name}
                  </button>
                ))}
              </div>
              <button
                disabled={r.coins < 12 || r.hp === r.maxHp}
                onClick={() => action({ type: 'BUY_REST', payload: {} })}
              >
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
              {label(
                'Continue into the next house',
                () => action({ type: 'CONTINUE_CHAPTER', payload: {} }),
                {
                  'data-testid': 'next-chapter',
                  className: 'primary',
                },
              )}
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
              {label(
                r.status === 'lost' ? 'Instant retry' : 'Begin another journey',
                () => start(r.mode),
                {
                  'data-testid': 'restart',
                  className: 'primary',
                },
              )}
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
                  sound.cue('lift');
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
            are original. The illuminated leaves, wax impressions and 48 kHz desk score were
            engraved and synthesized from local recipes. Noto Serif is distributed under the SIL
            Open Font License.
          </p>
          <p>
            Visual research: Dawncaster's illustrated portrait framing and vivid combat hierarchy.
            No ads, purchases, accounts or online dependency.
          </p>
          <p>
            72 clauses · 48 duels · four oath schools · eight rival edicts · daily, seeded and
            endless covenants.
          </p>
          <a href="./folio/CREDITS.txt">Art, audio and type credits</a>
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
// Present the cover before the offline installer starts fetching the full library.
// Leave the opening desk's foreground requests ahead of the full offline edition.
requestAnimationFrame(() =>
  window.setTimeout(registerPWA, navigator.serviceWorker?.controller ? 0 : 6000),
);
