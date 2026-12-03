import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { CARDS, CARD, SCHOOLS, HOUSES, ENCOUNTERS, cardText, type School } from './content';
import {
  freshCareer,
  makeRun,
  copy,
  hash,
  houseOf,
  intent,
  cost,
  playCard,
  sealCard,
  breakLaw,
  endBeat,
  collect,
  revise,
  continueChapter,
  finish,
  buyRest,
  validCareer,
  validRun,
  type Career,
  type Run,
  type Mode,
} from './rules';
import {
  Sound,
  defaultAudio,
  readStored,
  writeStored,
  registerPWA,
  type AudioSettings,
} from './platform';
type Save = { version: 1; career: Career; run: Run | null; settings: AudioSettings; seen: boolean };
const KEY = 'vellum-oath-save';
const initial = () => ({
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
    typeof s.seen === 'boolean'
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
function App() {
  const [save, setSave] = useState<Save>(() => readStored(KEY, initial, valid));
  const [screen, setScreen] = useState('menu');
  const [school, setSchool] = useState<School>('ember');
  const [chapter, setChapter] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [route, setRoute] = useState<Run['route']>('open');
  const [lesson, setLesson] = useState(0);
  const [practice, setPractice] = useState(false);
  const [seedText, setSeedText] = useState('');
  const [ascension, setAscension] = useState(0);
  const [filter, setFilter] = useState<School>('ember');
  const [back, setBack] = useState('menu');
  const live = useRef(save);
  live.current = save;
  sound.settings = save.settings;
  const persist = (s: Save) => {
    setSave(s);
    writeStored(KEY, s);
  };
  const change = (s: string) => {
    sound.unlock();
    sound.stop();
    setScreen(s);
    setSelected(null);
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
  function action(fn: (r: Run, s: Save) => unknown) {
    const s = copy(save);
    if (!s.run) return;
    const before = s.run.status;
    const accepted = fn(s.run, s);
    if (accepted === false) {
      sound.tone(100, 0.08);
      return;
    }
    collect(s.run, s.career);
    finish(s.run, s.career);
    persist(s);
    setSelected(null);
    sound.tone(s.run.status !== before ? 440 : 220, 0.14);
  }
  function start(mode: Mode) {
    const day = new Date().toISOString().slice(0, 10),
      seed =
        mode === 'daily'
          ? hash(day)
          : /^\d{1,10}$/.test(seedText.trim())
            ? Number(seedText) >>> 0
            : hash(seedText.trim() || `${Date.now()}-${save.career.duels}`);
    const s = copy(save);
    s.run = makeRun(
      mode === 'daily' ? SCHOOLS[seed % 4].id : school,
      mode,
      seed,
      mode === 'campaign' ? chapter * 6 : 0,
      mode === 'daily' ? 0 : ascension,
      mode === 'daily' ? day : '',
    );
    persist(s);
    setLesson(0);
    setPractice(false);
    change(s.seen ? 'play' : 'lesson');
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
  function card(id: string, opts: { index?: number; reward?: boolean; book?: boolean } = {}) {
    const x = CARD[id],
      up = r?.upgrades.includes(id);
    return (
      <button
        key={`${id}-${opts.index ?? ''}`}
        className={`clause ${x.school} ${selected === opts.index && !opts.book ? 'chosen' : ''}`}
        data-card={id}
        data-hand={opts.index}
        onClick={() =>
          opts.reward
            ? action((g) => revise(g, id, route))
            : opts.book
              ? undefined
              : setSelected(opts.index ?? null)
        }
        aria-label={`${x.name}. ${cardText(x, up)}. Cost ${r ? cost(r, id) : x.cost}`}
        disabled={opts.reward && (r?.deck.length ?? 0) >= 36}
      >
        <span className="card-cost">{x.cost}</span>
        <Sigil school={x.school} />
        <b>
          {x.name}
          {up ? ' +' : ''}
        </b>
        <small>{cardText(x, up)}</small>
        <span className="card-school">{x.school.toUpperCase()}</span>
      </button>
    );
  }
  const winCopy = r ? HOUSES[Math.floor(r.stage / 6)].ending : '';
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
            Play cards to attack and defend. Keep or break your promises to change how each duel
            plays out.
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
      {screen === 'lesson' && (
        <section className="lesson">
          {heading('YOUR FIRST PROMISE')}
          <Sigil school={r!.school} />
          <small>LESSON {lesson + 1} / 3</small>
          <h1>{['Read the rival.', 'Write, or seal.', 'An oath has a price.'][lesson]}</h1>
          <p>
            {
              [
                'The rival announces three beats: Opening, Counter and Verdict. Guard absorbs a strike. Burn and poison resolve before the rival can attack.',
                'Tap a clause, then Write it with energy. Or seal it for 2 energy: its school grants a lasting benefit for three beats. Keep at most two laws.',
                'Break a sealed law for immediate piercing damage. You incur 2 debt on the next strike. Defeat rivals, choose revisions, and build your own deck.',
              ][lesson]
            }
          </p>
          <div className="example-intent">
            <span>
              OPENING
              <br />
              <b>5 damage</b>
            </span>
            <span>
              COUNTER
              <br />
              <b>3 + guard</b>
            </span>
            <span>
              VERDICT
              <br />
              <b>9 damage</b>
            </span>
          </div>
          <div className="lesson-practice">
            <b>
              {
                [
                  'Nine damage is coming. You have 5 guard.',
                  'You have 2 ink and an Iron clause.',
                  'A seal with 3 charges can be broken.',
                ][lesson]
              }
            </b>
            <button
              data-testid="practice"
              onClick={() => {
                setPractice(true);
                sound.unlock();
                sound.tone(330);
              }}
            >
              {['Write Shelter: gain 7 guard', 'Seal the Iron clause', 'Break the seal'][lesson]}
            </button>
            {practice && (
              <p role="status">
                {
                  [
                    '12 guard absorbs the whole strike. 3 guard remains until the beat ends.',
                    'Your clause leaves the hand. Its law grants 5 guard for each of the next three beats.',
                    'Deal 13 piercing damage now. The next strike gains 2 debt damage.',
                  ][lesson]
                }
              </p>
            )}
          </div>
          {lesson < 2
            ? label(
                'Turn the page',
                () => {
                  setLesson(lesson + 1);
                  setPractice(false);
                  sound.tone(293);
                },
                { 'data-action': 'lesson', className: 'primary', disabled: !practice },
              )
            : label(
                'Sign the first page',
                () => {
                  const s = copy(save);
                  s.seen = true;
                  persist(s);
                  change('play');
                },
                { 'data-testid': 'tutorial-start', className: 'primary', disabled: !practice },
              )}
        </section>
      )}
      {screen === 'play' && r && (
        <>
          <header className="duel-header">
            <button data-testid="pause" aria-label="Pause" onClick={() => change('pause')}>
              Ⅱ
            </button>
            <span>
              {r.mode === 'campaign'
                ? `CHAPTER ${Math.floor(r.stage / 6) + 1} · DUEL ${(r.stage % 6) + 1}/6`
                : `${r.mode.toUpperCase()} · ${r.depth + 1}${r.mode === 'endless' ? '' : '/12'}`}
            </span>
            <button aria-label="View deck" onClick={() => change('deck')}>
              ▤ <small>{r.deck.length}</small>
            </button>
          </header>
          {r.status === 'battle' && (
            <>
              <section
                className={`rival ${intent(r).enraged ? 'awakened' : ''}`}
                data-testid="game-board"
              >
                <Portrait house={Math.floor(r.stage / 6)} />
                <div className="rival-name">
                  <small>{houseOf(r).name}</small>
                  <h2>{ENCOUNTERS[r.stage].name}</h2>
                </div>
                <div className="enemy-life">
                  <span>
                    {r.enemy.hp} / {r.enemy.maxHp}
                  </span>
                  <meter min={0} max={r.enemy.maxHp} value={r.enemy.hp} aria-label="Rival health" />
                </div>
                <div className="afflictions">
                  {r.enemy.guard > 0 && <b>Guard {r.enemy.guard}</b>}
                  {r.enemy.burn > 0 && <b>Burn {r.enemy.burn}</b>}
                  {r.enemy.poison > 0 && <b>Venom {r.enemy.poison}</b>}
                  {r.enemy.weak > 0 && <b>Weak {r.enemy.weak}</b>}
                  {r.enemy.expose > 0 && <b>Exposed {r.enemy.expose}</b>}
                </div>
              </section>
              <p className="house-rule">{houseOf(r).text}</p>
              <div className="intent" aria-label="Telegraphed next three beats">
                {[0, 1, 2].map((n) => {
                  const i = intent(r, n);
                  return (
                    <div className={n === 0 ? 'now' : ''} key={n}>
                      <small>{i.beat}</small>
                      <b>
                        {i.damage} <span>strike</span>
                        {i.guard ? ` / ${i.guard} guard` : ''}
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
                {r.poison > 0 && <span className="danger">Poison {r.poison}</span>}
                {r.debt > 0 && <span className="danger">Debt +{r.debt}</span>}
              </div>
              <div className="laws" aria-label="Sealed laws">
                {[0, 1].map((i) =>
                  r.laws[i] ? (
                    <button key={i} data-break={i} onClick={() => action((g) => breakLaw(g, i))}>
                      <Sigil school={CARD[r.laws[i].id].school} />
                      <span>
                        <b>{CARD[r.laws[i].id].name}</b>
                        <small>
                          {r.laws[i].charges} beats · break for {7 + r.laws[i].charges * 2}
                        </small>
                      </span>
                      <em>BREAK</em>
                    </button>
                  ) : (
                    <div key={i} className="empty-law">
                      EMPTY SEAL
                      <br />
                      <small>2 ink · lasts 3 beats</small>
                    </div>
                  ),
                )}
              </div>
              <div className="hand-label">
                <span>YOUR CLAUSES</span>
                <span>{r.played}/8 written this beat · swipe hand</span>
              </div>
              <div className="hand" aria-label="Hand">
                {r.hand.map((id, i) => card(id, { index: i }))}
              </div>
              <div className="writing-desk">
                {selected !== null && r.hand[selected] ? (
                  <>
                    <div className="selected-text">
                      <b>{CARD[r.hand[selected]].name}</b>
                      <span>
                        {cardText(CARD[r.hand[selected]], r.upgrades.includes(r.hand[selected]))}
                      </span>
                      <small>Sealed: {CARD[r.hand[selected]].law}</small>
                    </div>
                    <div className="desk-actions">
                      <button
                        className="primary"
                        data-testid="write"
                        disabled={r.energy < cost(r, r.hand[selected]) || r.played >= 8}
                        onClick={() => action((g) => playCard(g, selected))}
                      >
                        Write · {cost(r, r.hand[selected])} ink
                      </button>
                      <button
                        data-testid="seal"
                        disabled={r.energy < 2 || r.laws.length >= 2 || r.played >= 8}
                        onClick={() => action((g) => sealCard(g, selected))}
                      >
                        Seal · 2 ink
                      </button>
                    </div>
                  </>
                ) : (
                  <p>Tap a clause to write it or bind its law.</p>
                )}
                <button className="end-beat" data-testid="end-beat" onClick={() => action(endBeat)}>
                  End {intent(r).beat}{' '}
                  <span>{Math.max(0, intent(r).damage + r.debt - r.guard)} incoming →</span>
                </button>
              </div>
              <p className="dispatch" role="status">
                {r.log[0]}
              </p>
              <small className="signature">
                Signature {r.seed} · Ascension {r.ascension}
              </small>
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
                onClick={() => action((g) => revise(g, 'rest', route))}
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
                      onClick={() => action((g) => revise(g, `refine:${id}`, route))}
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
                    onClick={() => action((g) => revise(g, `purge:${id}`, route))}
                  >
                    Remove {CARD[id].name}
                  </button>
                ))}
              </div>
              <button disabled={r.coins < 12 || r.hp === r.maxHp} onClick={() => action(buyRest)}>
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
              {label('Continue into the next house', () => action(continueChapter), {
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
              <p>
                {r.status === 'won'
                  ? HOUSES[7].ending
                  : 'A different clause, an earlier seal, one less broken promise. Your discoveries and unlocked chapters are safe.'}
              </p>
              <p>
                {r.depth} duels · {r.turns} beats · {r.breaks} broken laws
              </p>
              {label('Begin another journey', () => start(r.mode), {
                'data-testid': 'restart',
                className: 'primary',
              })}
              {label('Return to the cover', () => change('menu'))}
            </section>
          )}
        </>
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
                const s = copy(save);
                s.run = makeRun(r.school, r.mode, r.seed, r.start, r.ascension, r.day);
                persist(s);
                change('play');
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
