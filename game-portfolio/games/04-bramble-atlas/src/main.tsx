import { createRoot } from 'react-dom/client';
import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  play,
  endTurn,
  cards,
  turnLimit,
  createBrambleAtlasHost,
  type BrambleAtlasAction,
} from './rules';
import { readStored, writeStored, Sound, registerPWA, type AudioSettings } from './platform';
import { blank, validProfile, migrate, type Profile } from './save';
import { Icon, type Glyph } from './art';
import { CardPages, type Selection } from './cards';
import { Landscape } from './field-art';
import { Encounter, TrailMap, type Impression } from './encounter';
import { Results } from './results';
import './style.css';
const KEY = 'bramble-atlas-profile';
const initial = readStored(KEY, blank, validProfile, migrate);
const sound = new Sound(initial.settings);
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
    [held, setHeld] = useState<Selection>(null),
    [impression, setImpression] = useState<Impression | null>(null),
    [announcement, setAnnouncement] = useState(''),
    [turnPreview, setTurnPreview] = useState(false);
  const serial = useRef(0),
    handDesk = useRef<HTMLDivElement>(null),
    consumedPointer = useRef(false),
    run = profile.run;
  const [handStart, setHandStart] = useState(0);
  function pageHand() {
    const hand = handDesk.current?.querySelector<HTMLElement>('.hand');
    if (!hand) return;
    const pos =
      hand.scrollLeft + hand.clientWidth >= hand.scrollWidth - 3
        ? 0
        : hand.scrollLeft + hand.clientWidth;
    hand.scrollTo({ left: pos });
  }
  const host = useRef<ReturnType<typeof createBrambleAtlasHost> | null>(null);
  if (!host.current) host.current = createBrambleAtlasHost(initial.run ? { run: initial.run } : {});
  function persist(p: Profile) {
    setProfile(p);
    writeStored(KEY, p);
  }
  function begin() {
    const n = host.current!.dispatch({
      type: 'START_RUN',
      payload: { seed: 83491 + profile.volumes * 97, style },
    }).snapshot.entities;
    persist({ ...profile, run: n, volumes: profile.volumes + 1 });
    setPage('game');
    setPanel(null);
    setHeld(null);
    setTurnPreview(false);
    setImpression(null);
    setAnnouncement('');
    setGuide(true);
    sound.scene(n.biome, true);
    sound.resume();
    void sound.cue('open');
  }
  function act(action: BrambleAtlasAction) {
    if (!run || panel) return;
    const id = action.type === 'PLAY_CARD' ? action.payload.id : undefined;
    const n = host.current!.dispatch(action).snapshot.entities;
    if (n === run) return;
    setHeld(null);
    setTurnPreview(false);
    setGuide(false);
    persist({
      ...profile,
      run: n,
      wins: profile.wins + Number(n.phase === 'won' && run.phase !== 'won'),
      best: Math.max(profile.best, n.specimens),
      bestScore: Math.max(profile.bestScore, n.score),
    });
    sound.scene(n.biome, n.phase === 'battle');
    sound.resolved(run, n, id);
    if (n.phase === 'battle' && n.turn !== run.turn && turnLimit(n) - n.turn === 1)
      void sound.cue('dusk');
    if (action.type === 'RETRY_ENCOUNTER') {
      setImpression(null);
      setAnnouncement(n.log[0]);
      return;
    }
    const attack = action.type === 'END_TURN',
      hit = n.foe < run.foe;
    const mark = n.lastBloom ? 'bloom' : hit ? 'impact' : 'card-play';
    const caption = n.lastBloom
      ? 'Bloom'
      : hit
        ? '−' + (run.foe - n.foe) + ' HP'
        : attack
          ? n.spirit < run.spirit
            ? '−' + (run.spirit - n.spirit) + ' spirit'
            : 'Guard held'
          : '';
    setImpression({
      serial: ++serial.current,
      pose: attack ? 'attack' : hit ? 'hurt' : 'idle',
      mark,
      caption,
    });
    setAnnouncement(n.log[0]);
  }
  useEffect(() => {
    if (!impression) return;
    const timer = setTimeout(() => setImpression(null), 390);
    return () => clearTimeout(timer);
  }, [impression]);
  const close = () => {
    setPanel(null);
    if (page === 'game') {
      sound.resume();
      void sound.cue('resume');
    }
  };
  const pause = () => {
    setHeld(null);
    setTurnPreview(false);
    setImpression(null);
    setPanel('pause');
    sound.stop();
  };
  const settings = (key: keyof AudioSettings) => {
    const s = { ...profile.settings, [key]: !profile.settings[key] };
    sound.settings = s;
    sound.mix();
    persist({ ...profile, settings: s });
  };
  useEffect(() => {
    function hidden() {
      if (document.hidden) {
        setHeld(null);
        setTurnPreview(false);
        if (page === 'game') setPanel('pause');
        sound.stop();
      }
    }
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', hidden);
    };
  }, [page]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [run?.phase, page]);
  const selected = held ? cards.find((c) => c.id === held.id) : undefined;
  const preview = run && held ? play(run, held.id) : null;
  const turnResult = run && run.phase === 'battle' ? endTurn(run) : null;
  const turnText =
    run && turnResult
      ? turnResult.phase === 'lost'
        ? turnResult.spirit === 0
          ? 'Last spirit spent'
          : 'Dusk closes the trail'
        : turnResult.phase !== 'battle'
          ? 'Clear this trail'
          : Math.max(0, run.spirit - turnResult.spirit) + ' spirit lost · draw 5'
      : '';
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
      className={`${page === 'cover' ? 'cover' : 'expedition'}${profile.settings.reducedMotion ? ' reduced' : ''}${panel ? ' paused' : ''}`}
      data-testid={page === 'game' ? 'game-board' : undefined}
      onPointerDownCapture={() => {
        consumedPointer.current = false;
        if (guide) setGuide(false);
      }}
      onPointerUpCapture={(e) => {
        // A release can replace the hand with the reward or result under the finger.
        // Consume its compatibility click even if the browser retargets it there.
        if (e.target instanceof Element && e.target.closest('[data-card]'))
          consumedPointer.current = true;
      }}
      onClickCapture={(e) => {
        if (consumedPointer.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
          consumedPointer.current = false;
        }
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
            <span className="eyebrow">A woodland deck-building adventure</span>
            <h1>
              Bramble
              <br />
              <em>Atlas</em>
              <span className="title-star">✦</span>
            </h1>
          </div>
          <div className="cover-picture">
            <Landscape creature="howler" still />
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
                  sound.scene(run.biome, run.phase === 'battle');
                  sound.resume();
                  void sound.cue('resume');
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
                {profile.best ? `${profile.best}/12 pressed` : '30 specimens'}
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
            <TrailMap run={run} pause={pause} />
            {run.phase === 'battle' ? (
              <>
                <Encounter
                  run={run}
                  preview={preview}
                  selected={held}
                  still={profile.settings.reducedMotion || !!panel}
                  impression={impression}
                />
                <div
                  className="hand-desk"
                  ref={handDesk}
                  onScrollCapture={(e) => {
                    if (e.target instanceof HTMLElement && e.target.classList.contains('hand'))
                      setHandStart(e.target.scrollLeft);
                  }}
                >
                  <div className="hand-label" aria-live="polite">
                    <div>
                      {selected ? (
                        <>
                          <b className="selected-mobile">{selected.name}</b>
                          <b className="hand-heading">Your hand</b>
                          <small>{selected.text}</small>
                        </>
                      ) : (
                        <>
                          <b>Your hand</b>
                          <small>
                            {run.hand.length} pages · {run.deck.length} in deck
                          </small>
                        </>
                      )}
                    </div>
                    <span>
                      {held
                        ? 'Release to play'
                        : turnPreview
                          ? turnText
                          : announcement || 'Hold a page to forecast'}
                    </span>
                  </div>
                  <CardPages
                    run={run}
                    selected={held}
                    select={setHeld}
                    guide={guide}
                    disabled={!!panel}
                    deny={(cost) => {
                      setAnnouncement('Needs ' + cost + ' light');
                      void sound.cue('denied');
                    }}
                    choose={(id) => act({ type: 'PLAY_CARD', payload: { id } })}
                  />
                  <div className="turn-dock">
                    <div className="page-controls">
                      <span className="turn-count">
                        <Icon name="moon" />
                        Turn {run.turn} / {turnLimit(run)}
                      </span>
                      {run.hand.length > 3 && (
                        <button
                          className={'page-hand' + (run.hand.length > 5 ? ' many' : '')}
                          aria-label="Page through your hand"
                          onClick={pageHand}
                        >
                          {handStart > 3 ? 'Page hand' : 'More pages'} <i>↔</i>
                        </button>
                      )}
                    </div>
                    <button
                      className="endturn"
                      data-action="end-turn"
                      onPointerDown={() => setTurnPreview(true)}
                      onPointerUp={() => setTurnPreview(false)}
                      onPointerCancel={() => setTurnPreview(false)}
                      onBlur={() => setTurnPreview(false)}
                      onClick={() => act({ type: 'END_TURN', payload: {} })}
                    >
                      <span>{run.turn === turnLimit(run) ? 'Last light' : 'End turn'}</span>
                      <small>{turnText}</small>
                      <i aria-hidden="true">→</i>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <Results
                run={run}
                reward={(id) => act({ type: 'CHOOSE_REWARD', payload: { id } })}
                route={(choice) => act({ type: 'CHOOSE_ROUTE', payload: { choice } })}
                back={() => {
                  setPage('cover');
                  sound.stop();
                }}
                retry={() => {
                  if (run.phase === 'won') begin();
                  else {
                    act({ type: 'RETRY_ENCOUNTER', payload: {} });
                    setGuide(run.encounter === 0);
                  }
                }}
              />
            )}
            <span className="sr-only" role="status">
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
