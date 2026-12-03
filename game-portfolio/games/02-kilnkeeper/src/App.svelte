<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    fresh,
    act,
    choose,
    commissions,
    recipeNeeds,
    weather,
    valid,
    type State,
    type Action,
  } from './rules';
  import { readStored, writeStored, defaultAudio, Sound, type AudioSettings } from './platform';
  type Profile = {
    version: 4;
    state: State;
    started: boolean;
    settings: AudioSettings;
    wins: number;
    best: number;
    seasons: number;
  };
  const empty = (): Profile => ({
    version: 4,
    state: fresh(),
    started: false,
    settings: defaultAudio(),
    wins: 0,
    best: 0,
    seasons: 0,
  });
  function check(v: unknown): v is Profile {
    if (!v || typeof v !== 'object') return false;
    const p = v as Profile;
    return (
      p.version === 4 &&
      valid(p.state) &&
      typeof p.started === 'boolean' &&
      ['wins', 'best', 'seasons'].every(
        (k) => Number.isInteger(p[k as keyof Profile]) && Number(p[k as keyof Profile]) >= 0,
      ) &&
      !!p.settings &&
      ['music', 'sfx', 'reducedMotion'].every(
        (k) => typeof p.settings[k as keyof AudioSettings] === 'boolean',
      )
    );
  }
  let profile = readStored('kilnkeeper-save', empty, check, (v) =>
    v && typeof v === 'object' && (v as { version?: number }).version !== 4 && 'settings' in v
      ? {
          ...empty(),
          settings: (v as Profile).settings,
          wins: Number((v as Profile).wins) || 0,
          best: Number((v as Profile).best) || 0,
          seasons: Number((v as Profile).seasons) || 0,
        }
      : v,
  );
  let screen: 'menu' | 'tutorial' | 'game' | 'settings' | 'credits' = 'menu';
  let state = profile.state;
  let settings = profile.settings;
  let paused = false;
  let practice = false;
  let sound = new Sound(settings, [146.83, 196, 220, 293.66], 'triangle');
  const seasons = ['SPRING', 'SUMMER', 'AUTUMN', 'FESTIVAL'];
  function persist() {
    profile = { ...profile, state, settings };
    writeStored('kilnkeeper-save', profile);
  }
  function start() {
    state = fresh(83491 + profile.seasons * 977);
    profile.started = true;
    profile.seasons++;
    screen = 'tutorial';
    paused = false;
    practice = false;
    sound.resume();
    persist();
  }
  function doAct(a: Action) {
    if (paused) return;
    const was = state.ended;
    state = act(state, a);
    if (state.ended && !was) {
      profile.best = Math.max(profile.best, state.renown);
      if (state.ended === 'won') profile.wins++;
      sound.stop();
    } else sound.tone(a === 'fire' ? 294 : 196, 0.15);
    persist();
  }
  function resume() {
    screen = 'game';
    paused = false;
    sound.resume();
    persist();
    void tick().then(() => window.scrollTo(0, 0));
  }
  function setting(k: keyof AudioSettings, e: Event) {
    settings = { ...settings, [k]: (e.target as HTMLInputElement).checked };
    sound.settings = settings;
    persist();
  }
  onMount(() => {
    const hidden = () => {
      if (document.hidden) {
        if (screen === 'game' || screen === 'tutorial') {
          screen = 'game';
          paused = true;
        }
        sound.stop();
        persist();
      }
    };
    const leave = () => {
      sound.stop();
      persist();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leave);
      sound.dispose();
    };
  });
</script>

<main class:work={screen === 'game'} class:reduced={settings.reducedMotion}>
  <div class="safe">
    {#if screen === 'menu'}
      <section class="title">
        <p class="eyebrow">COBALT MARKET · GREENBANK POTTERY</p>
        <h1>Kiln<br /><em>keeper.</em></h1>
        <svg class="shopfront" viewBox="0 0 420 270" aria-hidden="true">
          <rect width="420" height="270" fill="#55bdf1" /><path
            d="M0 185Q80 130 170 190Q290 115 420 180V270H0Z"
            fill="#48a14e"
          /><path d="M0 231Q210 184 420 223V270H0Z" fill="#66b94f" /><g fill="#fff4d3">
            <ellipse cx="67" cy="42" rx="40" ry="10" /><ellipse cx="328" cy="72" rx="50" ry="11" />
          </g><path
            d="M102 105H325V237H102Z"
            fill="#e8b457"
            stroke="#794123"
            stroke-width="5"
          /><path
            d="M84 111L207 34 343 111Z"
            fill="#c64935"
            stroke="#794123"
            stroke-width="6"
          /><path d="M112 95L209 49 315 96" fill="none" stroke="#ed7951" stroke-width="5" /><path
            d="M282 35H304V88H282Z"
            fill="#a85732"
            stroke="#794123"
            stroke-width="4"
          /><path d="M115 123H310V152H115Z" fill="#fff0b4" stroke="#794123" stroke-width="4" /><path
            d="M124 123V151M154 123V151M184 123V151M214 123V151M244 123V151M274 123V151M304 123V151"
            stroke="#bf4735"
            stroke-width="15"
          /><path d="M126 162H216V214H126Z" fill="#204e78" stroke="#794123" stroke-width="5" /><path
            d="M238 174Q263 143 288 174V234H238Z"
            fill="#743d27"
            stroke="#f7d579"
            stroke-width="4"
          /><path d="M120 212H225V224H120Z" fill="#a85b2e" stroke="#794123" stroke-width="3" /><g
            stroke="#7d4227"
            stroke-width="3"
          >
            <path d="M137 187H155L157 205Q145 216 135 205Z" fill="#42b7cd" /><path
              d="M169 180H190L193 206Q180 216 165 206Z"
              fill="#f4bd3f"
            /><path d="M202 191H215L219 206H200Z" fill="#d44b39" />
          </g><path d="M75 240V157M353 243V160" stroke="#794123" stroke-width="8" /><g
            fill="#267d4a"
            stroke="#205b3c"
            stroke-width="4"
          >
            <path d="M40 175L75 117 110 175Z" /><path d="M321 184L353 125 387 184Z" />
          </g><path d="M239 270L250 237H277L299 270" fill="#c59c58" /><g fill="#ffdc5d">
            <circle cx="36" cy="235" r="5" /><circle cx="366" cy="243" r="5" /><circle
              cx="392"
              cy="224"
              r="4"
            />
          </g>
        </svg>
        <p class="blurb">
          Make pottery to fill customer orders. Choose what to craft and watch your clay, fuel and
          kiln heat.
        </p>
        <button data-testid="new-game" on:click={start}>
          Start the workshop
        </button>{#if profile.started && !state.ended}<button
            data-testid="continue"
            class="quiet"
            on:click={resume}
          >
            Return to the workshop
          </button>{/if}
        <nav>
          <button
            data-testid="settings"
            on:click={() => {
              screen = 'settings';
              sound.stop();
            }}
          >
            Settings
          </button><button data-testid="credits" on:click={() => (screen = 'credits')}>
            Maker’s notes
          </button>
        </nav>
        <p class="eyebrow">{profile.wins} maker’s marks · best {profile.best} renown</p>
      </section>
    {:else if screen === 'tutorial'}
      <section class="paper">
        <p class="eyebrow">FIRST FIRING</p>
        <h2>Hands, heat,<br />patience.</h2>
        <p>
          Each card is a finite contract: fire it once, then it is sealed. Bright recipes cost their
          full glaze but earn a maker’s bonus; smoke recipes save a glaze, trading prestige for
          thrift.
        </p>
        <p>
          Choose a Goldwood flue for stronger stokes or a Clay press for richer wedges. Build renown
          across three craft families before the fourth market closes.
        </p>
        <button
          class="practice"
          on:click={() => {
            practice = true;
            sound.tone(294);
          }}
        >
          Turn the practice wheel {practice ? '· ready' : ''}
        </button><button data-testid="tutorial-start" on:click={resume}>Open the workshop</button>
      </section>
    {:else if screen === 'settings'}
      <section class="paper">
        <h2>Workshop sound</h2>
        <label>
          Kiln music<input
            data-testid="music"
            type="checkbox"
            checked={settings.music}
            on:change={(e) => setting('music', e)}
          />
        </label><label>
          Wheel and fire<input
            data-testid="sfx"
            type="checkbox"
            checked={settings.sfx}
            on:change={(e) => setting('sfx', e)}
          />
        </label><label>
          Still motions<input
            type="checkbox"
            checked={settings.reducedMotion}
            on:change={(e) => setting('reducedMotion', e)}
          />
        </label><button data-testid="back" on:click={() => (screen = 'menu')}>Return</button>
      </section>
    {:else if screen === 'credits'}
      <section class="paper">
        <h2>Made at<br />the hillside.</h2>
        <p>
          An original pottery management game from Ten Small Worlds. Four rotating markets and
          twenty-four authored commissions make every year a different shopfront story.
        </p>
        <p>
          Illustrations, economic design and procedural sounds are original. Built with Svelte. No
          external assets or network gameplay.
        </p>
        <button data-testid="back" on:click={() => (screen = 'menu')}>Return</button>
      </section>
    {:else}
      <section data-testid="game-board" class="workshop">
        <header>
          <button
            data-testid="pause"
            aria-label="Pause"
            on:click={() => {
              paused = true;
              sound.stop();
              persist();
            }}
          >
            Ⅱ
          </button>
          <div>
            <b>{seasons[Math.min(3, state.season)]} · DAY {state.day}/10</b><small>
              {weather(state).toUpperCase()} · RENOWN {state.renown}/34
            </small>
          </div>
          <span>{state.coins}<small>COINS</small></span>
        </header>
        <div class="scene" aria-hidden="true">
          <div class="cloud c1"></div>
          <div class="cloud c2"></div>
          <div class="tree"></div>
          <div class="awning"></div>
        </div>
        <div class="kiln">
          <div class:hot={state.heat >= 4} class="flame">{state.heat}</div>
          <div class="pot p1"></div>
          <div class="pot p2"></div>
          <p>
            HEAT {state.heat} / 12 · {state.kiln === 'none'
              ? 'UNSPECIALIZED'
              : state.kiln.toUpperCase()}
          </p>
        </div>
        <div class="stocks">
          <span>CLAY <b>{state.clay}</b></span><span>FUEL <b>{state.fuel}</b></span><span>
            GLAZE <b>{state.glaze}</b>
          </span><span>DELIVERED <b>{state.fired}/8</b></span>
        </div>
        <div class="order">
          <label for="commission">COMMISSION</label><select
            id="commission"
            value={state.order}
            on:change={(e) => {
              state = choose(state, Number(e.currentTarget.value));
              persist();
            }}
          >
            {#each state.market as i}{@const c = commissions[i]}<option
                value={i}
                disabled={state.completed[i] === 1}
              >
                {c.name} · {c.recipe.toUpperCase()}{state.completed[i] ? ' · sealed' : ''}
              </option>{/each}
          </select>
          <p>{commissions[state.order].description}</p>
          <b>
            {commissions[state.order].clay} clay · {recipeNeeds(commissions[state.order]).glaze} glaze
            · heat {recipeNeeds(commissions[state.order]).heat}
          </b><small>
            {commissions[state.order].fee} coins · {commissions[state.order].renown} renown · {commissions[
              state.order
            ].heat}–{commissions[state.order].heat + 1} signature heat; cracks at {commissions[
              state.order
            ].heat + 3}
          </small>
        </div>
        {#if !state.ended}<div class="actions">
            <button on:click={() => doAct('dig')}>
              Wedge <b>+{3 + Number(state.kiln === 'press') * 2} clay</b>
            </button><button on:click={() => doAct('split')}>Split <b>+4 fuel</b></button><button
              on:click={() => doAct('glaze')}
            >
              Grind <b>3 glaze / 5 coins</b>
            </button><button on:click={() => doAct('stoke')}>
              Stoke <b>forecast {weather(state)}</b>
            </button><button on:click={() => doAct('cool')}>
              Cool <b>−3 heat</b>
            </button>{#if state.kiln === 'none'}<button on:click={() => doAct('flue')}>
                Goldwood flue <b>+1 stoke · 16 coins</b>
              </button><button on:click={() => doAct('press')}>
                Clay press <b>+2 wedge · 16 coins</b>
              </button>{/if}<button
              class="fire"
              disabled={state.completed[state.order] === 1}
              on:click={() => doAct('fire')}
            >
              Fire {commissions[state.order].name}
            </button>
          </div>{/if}
        <aside role="status">{state.log[0]}</aside>
        {#if state.ended}<div class="veil">
            <p class="eyebrow">THE WINTER MARKET</p>
            <h2>{state.ended === 'won' ? 'Your maker’s mark.' : 'A wiser pair of hands.'}</h2>
            <p>
              {state.renown} renown · {state.fired} commissions<br />{state.ended === 'won'
                ? 'The guild knows your work.'
                : 'Return in spring with a different plan.'}
            </p>
            <button data-testid="restart" on:click={start}>Begin another year</button><button
              data-testid="back"
              on:click={() => (screen = 'menu')}
            >
              Close the workshop
            </button>
          </div>
        {:else if paused}<div class="veil">
            <h2>Fire banked.</h2>
            <button data-testid="resume" on:click={resume}>Resume</button><button
              data-testid="restart"
              on:click={start}
            >
              Start over
            </button><button
              data-testid="back"
              on:click={() => {
                screen = 'menu';
                paused = false;
                sound.stop();
              }}
            >
              Leave workshop
            </button>
          </div>{/if}
      </section>
    {/if}
  </div>
</main>
