import { createRoot } from 'react-dom/client';
import { useState, useEffect } from 'react';
import {
  fresh,
  play,
  endTurn,
  reward,
  route,
  cards,
  intent,
  boss,
  bossPattern,
  encounterType,
  ENCOUNTERS,
  enemyRule,
  valid,
  type Run,
} from './rules';
import {
  readStored,
  writeStored,
  defaultAudio,
  Sound,
  registerPWA,
  type AudioSettings,
} from './platform';
import './style.css';
type Profile = {
  version: 4;
  run: Run | null;
  settings: AudioSettings;
  wins: number;
  best: number;
  volumes: number;
};
const blank = (): Profile => ({
  version: 4,
  run: null,
  settings: defaultAudio(),
  wins: 0,
  best: 0,
  volumes: 0,
});
function validProfile(v: unknown): v is Profile {
  if (!v || typeof v !== 'object') return false;
  const p = v as Profile;
  return (
    p.version === 4 &&
    (p.run === null || valid(p.run)) &&
    ['wins', 'best', 'volumes'].every(
      (k) => Number.isInteger(p[k as keyof Profile]) && Number(p[k as keyof Profile]) >= 0,
    ) &&
    !!p.settings &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof p.settings[k as keyof AudioSettings] === 'boolean',
    )
  );
}
const initial = readStored('bramble-atlas-profile', blank, validProfile, (v) =>
  v && typeof v === 'object' && (v as { version?: number }).version !== 4 && 'settings' in v
    ? {
        ...blank(),
        settings: (v as Profile).settings,
        wins: Number((v as Profile).wins) || 0,
        best: Number((v as Profile).best) || 0,
        volumes: Number((v as Profile).volumes) || 0,
      }
    : v,
);
const sound = new Sound(initial.settings, [174.61, 220, 261.63, 329.63], 'sine');
function Botanical({ variant = 0 }: { variant?: number }) {
  const color = ['#e94b89', '#784ad6', '#efad32', '#21b7b4'][variant % 4];
  return (
    <svg viewBox="0 0 400 270" className={'botanical plant' + variant} aria-hidden="true">
      <path d="M0 220L90 170 160 210 270 160 400 210V270H0Z" fill="#b2e9f4" />
      <ellipse cx="205" cy="234" rx="102" ry="16" fill="#1d335d" opacity=".15" />
      <g stroke="#1d335d" strokeWidth="5" strokeLinejoin="round">
        <path
          d={
            variant % 2
              ? 'M121 222L100 130 148 76 200 106 252 76 300 130 279 222Z'
              : 'M119 221L133 111Q200 35 267 111L281 221Z'
          }
          fill={color}
        />
        <path d="M132 115L97 77 112 43 169 83M270 115L303 77 288 43 231 83" fill="#ffd64a" />
        <path d="M137 211L112 237H169V211M263 211L288 237H231V211" fill="#fffaf2" />
        <path d="M120 152L84 180 99 197 143 177M280 152L316 180 301 197 257 177" fill={color} />
        <ellipse cx="169" cy="143" rx="19" ry="24" fill="white" />
        <ellipse cx="231" cy="143" rx="19" ry="24" fill="white" />
        <path d="M172 181Q200 198 228 181" fill="none" />
      </g>
      <g fill="#1d335d">
        <circle cx="174" cy="147" r="7" />
        <circle cx="226" cy="147" r="7" />
      </g>
      <path d="M183 82L200 48 217 82Z" fill="#67d2c0" stroke="#1d335d" strokeWidth="4" />
      <g fill="#fffaf2" stroke="#1d335d" strokeWidth="3">
        <rect x="23" y="186" width="55" height="68" rx="7" transform="rotate(-15 50 220)" />
        <rect x="321" y="186" width="55" height="68" rx="7" transform="rotate(15 350 220)" />
      </g>
      <path d="M40 231L61 204M338 206L359 233M338 233L359 206" stroke="#e94b89" strokeWidth="7" />
    </svg>
  );
}

function App() {
  const [profile, setProfile] = useState(initial),
    [page, setPage] = useState<'menu' | 'how' | 'game' | 'settings' | 'credits'>('menu'),
    [paused, setPaused] = useState(false),
    [style, setStyle] = useState(0),
    [practiced, setPracticed] = useState(false);
  const run = profile.run;
  const persist = (p: Profile) => {
    setProfile(p);
    writeStored('bramble-atlas-profile', p);
  };
  const put = (n: Run) => {
    let wins = profile.wins;
    if (n.phase === 'won' && run?.phase !== 'won') wins++;
    persist({ ...profile, run: n, wins, best: Math.max(profile.best, n.specimens) });
    sound.tone(n.phase === 'lost' ? 110 : n.phase === 'reward' ? 660 : 330, 0.16);
  };
  const begin = () => {
    const p = {
      ...profile,
      run: fresh(83491 + profile.volumes * 97, style),
      volumes: profile.volumes + 1,
    };
    persist(p);
    setPaused(false);
    setPracticed(false);
    setPage('how');
    sound.resume();
  };
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        if (page === 'game') setPaused(true);
        sound.stop();
        writeStored('bramble-atlas-profile', profile);
      }
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', hidden);
    };
  }, [profile, page]);
  const settings = (key: keyof AudioSettings, checked: boolean) => {
    const s = { ...profile.settings, [key]: checked };
    sound.settings = s;
    persist({ ...profile, settings: s });
  };
  const back = () => {
    setPage('menu');
    setPaused(false);
    sound.stop();
  };
  const frame = (content: React.ReactNode, className = 'folio') => (
    <main
      data-testid={className === 'expedition' ? 'game-board' : undefined}
      className={className + (profile.settings.reducedMotion ? ' reduced' : '')}
    >
      {content}
    </main>
  );
  if (page === 'menu')
    return frame(
      <>
        <header>
          <span className="wordmark">b / a</span>
          <span className="micro">TWELVE STOPS · FOUR GUARDIANS</span>
        </header>
        <div className="cover-title">
          <p className="micro">BUILD A DECK. CHANGE YOUR ROUTE.</p>
          <h1>
            Bramble
            <br />
            <i>Atlas.</i>
          </h1>
        </div>
        <Botanical />
        <p className="intro">
          Choose cards to explore the forest and fight enemies. Build your deck and defeat the
          guardians to finish the journey.
        </p>
        <div className="style-choice">
          <span className="micro">STARTING FOLIO</span>
          {['Keeper', 'Wayfarer', 'Herbalist'].map((s, i) => (
            <button
              key={s}
              aria-pressed={style === i}
              className={style === i ? 'chosen' : ''}
              onClick={() => setStyle(i)}
            >
              {s}
              <small>{['Strike + guard', 'Travel + tempo', 'Healing + thorns'][i]}</small>
            </button>
          ))}
        </div>
        <button data-testid="new-game" onClick={begin}>
          Start a card adventure
        </button>
        {run && !['won', 'lost'].includes(run.phase) && (
          <button
            data-testid="continue"
            className="line"
            onClick={() => {
              setPage('game');
              sound.resume();
            }}
          >
            Continue expedition
          </button>
        )}
        <nav>
          <button data-testid="settings" onClick={() => setPage('settings')}>
            Field settings
          </button>
          <button data-testid="credits" onClick={() => setPage('credits')}>
            Colophon
          </button>
        </nav>
        <p className="micro tally">
          {profile.wins} complete volumes · best {profile.best}/{ENCOUNTERS} specimens
        </p>
      </>,
      'cover',
    );
  if (page === 'how')
    return frame(
      <>
        <p className="micro">YOUR FIRST LIVING PAGE</p>
        <h2>
          Read the next move.
          <br />
          Read the intent.
        </h2>
        <p>
          Spend three trail-light each turn on cards. Thorn cards strike; seed cards restore and
          guard; trail cards let you escape ordinary guardians after eight leagues.
        </p>
        <p>
          End turn to draw five cards and resolve the guardian’s visible strike. Bosses must be
          defeated. After each encounter, add a card or keep a smaller deck, then choose your route.
        </p>
        <div className="teaching-leaf">
          <Botanical />
        </div>
        <button
          data-action="lesson"
          onClick={() => {
            setPracticed(true);
            sound.tone(392);
          }}
        >
          {practiced
            ? 'Guard 3 · one light spent. The next strike is softened.'
            : 'Play a practice seed · gain 3 guard'}
        </button>
        <button
          data-testid="tutorial-start"
          disabled={!practiced}
          onClick={() => {
            setPage('game');
            window.scrollTo(0, 0);
          }}
        >
          Press the first leaf
        </button>
      </>,
    );
  if (page === 'settings' || page === 'credits')
    return frame(
      <>
        <p className="micro">TWELVE STOPS · FOUR GUARDIANS</p>
        <h2>{page === 'settings' ? 'Field settings.' : 'Colophon.'}</h2>
        {page === 'settings' ? (
          (['music', 'sfx', 'reducedMotion'] as const).map((k) => (
            <label key={k}>
              {k === 'music' ? 'Woodland music' : k === 'sfx' ? 'Page sounds' : 'Reduced motion'}
              <input
                data-testid={k}
                type="checkbox"
                checked={profile.settings[k]}
                onChange={(e) => settings(k, e.target.checked)}
              />
            </label>
          ))
        ) : (
          <>
            <p>
              An original botanical deck expedition from Ten Small Worlds. Thirty living cards,
              twelve encounters and four biomes. Original botanical drawings, text and synthesized
              tones.
            </p>
            <p>
              Built with React and a deterministic card reducer. No external art, accounts or
              tracking.
            </p>
          </>
        )}
        <button data-testid="back" onClick={back}>
          Close folio
        </button>
      </>,
    );
  if (!run) return null;
  const count = run.hand.length + run.deck.length + run.discard.length + run.resting.length;
  return frame(
    <>
      <header>
        <button
          data-testid="pause"
          onClick={() => {
            setPaused(true);
            sound.stop();
          }}
        >
          Ⅱ
        </button>
        <span>
          {['MOSSWOOD', 'BRIAR REACH', 'GLASS CANOPY', 'MOON ORCHARD'][run.biome]}
          <b>
            ENCOUNTER {run.encounter + 1}/{ENCOUNTERS}
          </b>
        </span>
        <span className="energy">
          {run.energy}
          <small>LIGHT</small>
        </span>
      </header>
      <section className="scene">
        <Botanical
          variant={
            boss(run) ? (run.seed + Math.floor(run.encounter / 3)) % 4 : encounterType(run) % 4
          }
        />
        <div className="enemy">
          <span className="micro">
            {boss(run)
              ? bossPattern(run)
              : [
                  'AMBUSH',
                  'STALKER',
                  'VOLLEY',
                  'BULWARK',
                  'SPORE',
                  'CHASE',
                  'MIRAGE',
                  'HOWLER',
                  'BRISTLE',
                  'SIPHON',
                  'ECLIPSE',
                  'WARDEN',
                ][encounterType(run)]}
          </span>
          <b>{run.foe}</b>
          <small>
            Next strike: {intent(run)}
            {run.poison ? ' · poison ' + run.poison : ''}
          </small>
        </div>
        <div className="vitals">
          <span>
            SPIRIT <b>{run.spirit}/32</b>
          </span>
          <span>
            GUARD <b>{run.guard}</b>
          </span>
        </div>
        <div className="trail">
          <i style={{ width: `${Math.min(100, (run.league / 8) * 100)}%` }} />
        </div>
        <p className="enemy-rule">{enemyRule(run)}</p>
        <p className="route-info">
          {boss(run)
            ? 'The guardian seals this route. Defeat it.'
            : `${run.league}/8 leagues to a peaceful route`}
        </p>
      </section>
      <div className="deck-status">
        <span>
          DRAW {run.deck.length} · PRESS {run.discard.length}
        </span>
        <span>
          {count} PAGES · TURN {run.turn}
        </span>
      </div>
      {run.phase === 'battle' && (
        <>
          <section className="hand">
            {run.hand.map((id, i) => {
              const c = cards.find((x) => x.id === id)!;
              return (
                <button
                  key={id + i}
                  data-card={id}
                  disabled={c.cost > run.energy || paused}
                  onClick={() => put(play(run, id))}
                  className={c.kind}
                >
                  <span className="card-cost">{c.cost}</span>
                  <svg viewBox="0 0 70 60" aria-hidden="true">
                    <path
                      d={`M35 55Q${15 + i * 4} 30 35 5M35 40Q5 40 15 17Q36 20 35 40M35 30Q65 25 56 10Q35 13 35 30`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                  <b>{c.name}</b>
                  <small>{c.text}</small>
                </button>
              );
            })}
          </section>
          <button
            className="endturn"
            data-action="end-turn"
            disabled={paused}
            onClick={() => put(endTurn(run))}
          >
            End turn · strike {intent(run)}
          </button>
        </>
      )}
      {run.phase === 'reward' && (
        <section className="choice-panel">
          <p className="micro">A LIVING PAGE / CHOOSE ONE</p>
          <h2>A new leaf.</h2>
          {run.offered.map((id) => {
            const c = cards.find((x) => x.id === id)!;
            return (
              <button key={id} data-reward={id} onClick={() => put(reward(run, id))}>
                <b>{c.name}</b>
                <small>
                  {c.cost} light · {c.text}
                </small>
              </button>
            );
          })}
          <button className="plain" onClick={() => put(reward(run, 'skip'))}>
            Keep a smaller atlas
          </button>
        </section>
      )}
      {run.phase === 'route' && (
        <section className="choice-panel">
          <p className="micro">THE ATLAS BRANCHES</p>
          <h2>Which way?</h2>
          <button onClick={() => put(route(run, 'shelter'))}>
            <b>Under the canopy</b>
            <small>Restore 5 spirit · full-strength guardian</small>
          </button>
          <button onClick={() => put(route(run, 'ridge'))}>
            <b>Over the ridge</b>
            <small>Guardian −4 health · strikes +1</small>
          </button>
        </section>
      )}
      <aside role="status">{run.log[0]}</aside>
      {(run.phase === 'won' || run.phase === 'lost') && (
        <section className="end">
          <p className="micro">{run.phase === 'won' ? 'HERBARIUM RESTORED' : 'EXPEDITION ENDED'}</p>
          <h2>
            {run.phase === 'won' ? (
              <>
                A living
                <br />
                volume.
              </>
            ) : (
              <>
                The trail
                <br />
                grows quiet.
              </>
            )}
          </h2>
          <p>
            {run.specimens}/{ENCOUNTERS} specimens · {run.collection.length} pages
            <br />
            {run.phase === 'won'
              ? 'Try another starting folio, route or reward build.'
              : 'The next atlas offers another route.'}
          </p>
          <button data-testid="restart" onClick={begin}>
            Begin another volume
          </button>
          <button data-testid="back" onClick={back}>
            Return to the herbarium
          </button>
        </section>
      )}
      {paused && (
        <div className="veil" role="dialog" aria-modal="true">
          <h2>
            Pressed flowers
            <br />
            wait.
          </h2>
          <button
            data-testid="resume"
            onClick={() => {
              setPaused(false);
              sound.resume();
            }}
          >
            Resume
          </button>
          <button data-testid="restart" onClick={begin}>
            New volume
          </button>
          <button data-testid="back" onClick={back}>
            Close atlas
          </button>
        </div>
      )}
    </>,
    'expedition',
  );
}
createRoot(document.getElementById('app')!).render(<App />);
registerPWA();
