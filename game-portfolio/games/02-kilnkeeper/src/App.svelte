<script lang="ts">
  import { onMount } from 'svelte';
  import {
    fresh,
    select as previewSelection,
    preview,
    valid,
    marksFor,
    stages,
    type State,
    type Pot,
  } from './sim/rules';
  import { restoreSimulation, validSimulationSave } from './sim';
  import { readStored, writeStored, defaultAudio, Sound, type AudioSettings } from './platform';
  import { potArt, flame, seal, glazeNames, glyphs } from './art';

  type Profile = {
    version: 5;
    state: State;
    kernel?: string;
    started: boolean;
    settings: AudioSettings;
    unlocked: number;
    marks: number[];
  };
  const empty = (): Profile => ({
    version: 5,
    state: fresh(),
    started: false,
    settings: defaultAudio(),
    unlocked: 0,
    marks: Array(12).fill(0),
  });
  const audioValid = (s: unknown): s is AudioSettings =>
    !!s &&
    typeof s === 'object' &&
    ['music', 'sfx', 'reducedMotion'].every(
      (k) => typeof (s as Record<string, unknown>)[k] === 'boolean',
    );
  function check(v: unknown): v is Profile {
    if (!v || typeof v !== 'object') return false;
    const p = v as Profile;
    return (
      p.version === 5 &&
      valid(p.state) &&
      (p.kernel === undefined || validSimulationSave(p.kernel, p.state)) &&
      typeof p.started === 'boolean' &&
      audioValid(p.settings) &&
      Number.isInteger(p.unlocked) &&
      p.unlocked >= 0 &&
      p.unlocked < stages.length &&
      Array.isArray(p.marks) &&
      p.marks.length === stages.length &&
      p.marks.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
    );
  }
  let profile = readStored('kilnkeeper-save', empty, check, (v) => {
    if (v && typeof v === 'object' && 'version' in v && v.version === 4) {
      const old = v as { settings?: unknown };
      return { ...empty(), settings: audioValid(old.settings) ? old.settings : defaultAudio() };
    }
    if (
      v &&
      typeof v === 'object' &&
      'version' in v &&
      v.version === 5 &&
      'state' in v &&
      valid(v.state) &&
      'kernel' in v &&
      !validSimulationSave(v.kernel, v.state)
    ) {
      // Keep the validated v5 journey if only its optional checkpoint is damaged.
      return { ...v, kernel: undefined };
    }
    return v;
  });
  const simulation = restoreSimulation(profile.state, profile.kernel);
  let state: Readonly<State> = simulation.getState().entities;
  let settings = profile.settings;
  let screen: 'menu' | 'game' | 'settings' | 'credits' | 'collection' = 'menu';
  let paused = false;
  let touched = false;
  let pressedPot: number | null = null;
  let pressedHeat: 'stoke' | 'vent' | null = null;
  let tilt = 0;
  const sound = new Sound(settings);
  const chapters = ['The apprentice', 'The artisan', 'The kilnkeeper'];
  $: stage = stages[state.stage];
  $: candidate = pressedPot === null ? state : previewSelection(state, pressedPot);
  $: displayHeat =
    pressedHeat === 'stoke'
      ? Math.min(9, state.heat + stage.stoke)
      : pressedHeat === 'vent'
        ? Math.max(0, state.heat - 1)
        : state.heat;
  $: forecast = preview({ ...candidate, heat: displayHeat });
  $: selectedPots = stage.pots.filter((p) => candidate.selected.includes(p.id));
  $: hasSelection = candidate.selected.length > 0;
  $: hint = !touched && state.turn === 0 && state.stage === 0;
  $: totalMarks = profile.marks.reduce((sum, n) => sum + n, 0);

  function sheet(node: HTMLDialogElement) {
    node.showModal();
  }
  function cancelSheet(event: Event) {
    event.preventDefault();
    if (paused) resume();
    else menu();
  }
  function persist() {
    profile = { ...profile, state, kernel: simulation.save(), settings };
    writeStored('kilnkeeper-save', profile);
  }
  function wake() {
    sound.unlock();
    if (screen === 'game') touched = true;
  }
  function clearPress() {
    pressedPot = null;
    pressedHeat = null;
  }
  function start(index = profile.unlocked) {
    state = simulation.dispatch({ type: 'START', payload: { stage: index } }).snapshot.entities;
    screen = 'game';
    paused = false;
    touched = index !== 0;
    clearPress();
    profile = { ...profile, started: true };
    sound.resume();
    persist();
  }
  function resume() {
    screen = 'game';
    paused = false;
    clearPress();
    sound.resume();
  }
  function pressPot(event: PointerEvent, pot: Pot) {
    if (paused || state.status !== 'playing') return;
    sound.unlock();
    sound.cue('select');
    touched = true;
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    tilt = ((event.clientX - bounds.left) / bounds.width - 0.5) * 7;
    pressedPot = pot.id;
  }
  function pick(id: number) {
    clearPress();
    if (paused) return;
    state = simulation.dispatch({ type: 'SELECT', payload: { id } }).snapshot.entities;
    persist();
  }
  function perform(action: 'stoke' | 'vent' | 'fire') {
    clearPress();
    if (paused) return;
    const next = simulation.dispatch({ type: 'ACT', payload: { action } }).snapshot.entities;
    if (next === state) return;
    state = next;
    if (state.status === 'won') {
      const marks = [...profile.marks];
      marks[state.stage] = Math.max(marks[state.stage], marksFor(state));
      profile = {
        ...profile,
        marks,
        unlocked: Math.max(profile.unlocked, Math.min(stages.length - 1, state.stage + 1)),
      };
      sound.cue('win', state.chain);
    } else if (action === 'fire')
      sound.cue(state.last?.cracked.length ? 'crack' : 'fire', state.chain);
    else sound.cue('heat');
    persist();
  }
  function pause() {
    paused = true;
    clearPress();
    sound.stop();
    persist();
  }
  function menu() {
    screen = 'menu';
    paused = false;
    sound.stop();
    persist();
  }
  function setting(key: keyof AudioSettings, event: Event) {
    settings = { ...settings, [key]: (event.target as HTMLInputElement).checked };
    sound.settings = settings;
    if (settings.music) sound.resume();
    else sound.stop();
    persist();
  }
  onMount(() => {
    const hidden = () => {
      if (document.hidden) {
        if (screen === 'game' && state.status === 'playing') pause();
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

<svelte:window
  on:pointerdown={wake}
  on:pointerup={clearPress}
  on:pointercancel={clearPress}
  on:blur={clearPress}
/>

<main class:reduced={settings.reducedMotion} class:playing={screen === 'game'}>
  {#if screen === 'menu'}
    <section class="cover">
      <div class="brandline">
        <span class="tiny-seal">{@html seal}</span><span>GREENBANK POTTERY</span><span
          class="edition"
        >
          EST. 01
        </span>
      </div>
      <div class="cover-title">
        <p class="eyebrow">A GAME OF EARTH & FIRE</p>
        <h1>Kiln<span>keeper</span><i>.</i></h1>
      </div>
      <div class="cover-art" aria-hidden="true">
        <div class="arch">
          <div class="arch-ring"></div>
          <div class="ember-bed"></div>
        </div>
        <div class="hero-pot hero-left">
          {@html potArt({ glaze: 'jade', shape: 'bowl' }, 'cover-left')}
        </div>
        <div class="hero-pot hero-center">
          {@html potArt({ glaze: 'ochre', shape: 'vase' }, 'cover-center')}
        </div>
        <div class="hero-pot hero-right">
          {@html potArt({ glaze: 'chalk', shape: 'cup' }, 'cover-right')}
        </div>
        <div class="plinth"></div>
        <div class="maker-stamp">G<br /><span>P</span></div>
        <span class="art-caption">EVERY FIRING LEAVES A MARK</span>
      </div>
      <div class="cover-bottom">
        <p class="tagline">A little heat. A lasting mark.</p>
        {#if profile.started && state.status === 'playing'}
          <button class="primary" data-testid="continue" on:click={resume}>
            Continue firing <span>{String(state.stage + 1).padStart(2, '0')}</span>
          </button>
          <button class="text-button" data-testid="new-game" on:click={() => start()}>
            New firing
          </button>
        {:else}<button class="primary" data-testid="new-game" on:click={() => start()}>
            Light the kiln <span class="button-flame">{@html flame}</span>
          </button>{/if}
        <button class="collection-link" on:click={() => (screen = 'collection')}>
          <span class="tiny-seal">{@html seal}</span> The collection <span>{totalMarks} / 36</span>
        </button>
        <nav class="cover-nav">
          <button data-testid="settings" on:click={() => (screen = 'settings')}>
            Sound & motion
          </button><span>·</span><button
            data-testid="credits"
            on:click={() => (screen = 'credits')}
          >
            Maker’s notes
          </button>
        </nav>
      </div>
    </section>
  {:else if screen === 'game'}
    <section
      class="workshop"
      data-testid="game-board"
      data-stage={state.stage}
      data-turn={state.turn}
      data-status={state.status}
    >
      <header class="game-header">
        <span class="wordmark">Kilnkeeper<span>.</span></span><button
          class="icon-button"
          data-testid="pause"
          aria-label="Pause"
          on:click={pause}
        >
          <span class="pause-icon"></span>
        </button>
      </header>
      <div class="journey">
        <div>
          <span>{chapters[Math.floor(state.stage / 4)]}</span><span>
            {String(state.stage + 1).padStart(2, '0')} / 12
          </span>
        </div>
        <div class="journey-track" aria-label={'Commission ' + (state.stage + 1) + ' of 12'}>
          {#each stages as _, i}<i
              class:complete={profile.marks[i] > 0}
              class:current={state.stage === i}
            ></i>{/each}
        </div>
      </div>
      <div class="commission-heading">
        <h2>{stage.name}</h2>
        <span class="stage-modifier">{stage.subtitle}</span>
      </div>
      <div class="scoreboard">
        <div class="goal-block">
          <div class="metric-caption"><span class="small-seal">{@html seal}</span> RENOWN</div>
          <div class="score-value">
            <strong data-testid="score">{state.score}</strong><span>
              / {stage.goal}
            </span>{#if hasSelection}<em class:danger={forecast.cracked.length > 0}>
                +{forecast.points}
              </em>{/if}
          </div>
          <div class="goal-track">
            <span style={'width:' + Math.min(100, (state.score / stage.goal) * 100) + '%'}></span><i
              style={'left:' +
                Math.min(100, (state.score / stage.goal) * 100) +
                '%;width:' +
                Math.min(
                  100 - (state.score / stage.goal) * 100,
                  (forecast.points / stage.goal) * 100,
                ) +
                '%'}
            ></i>
          </div>
        </div>
        <div class="moves-block">
          <span class="metric-caption">ACTIONS LEFT</span><strong
            class:urgent={state.moves <= 2}
            data-testid="moves"
          >
            {state.moves}<small> / {stage.moves}</small>
          </strong>
          <div class="move-pips" aria-hidden="true">
            {#each Array(stage.moves) as _, i}<i class:spent={i >= state.moves}></i>{/each}
          </div>
        </div>
      </div>
      <div
        class="kiln-scene"
        class:firing={state.last && state.turn > 0}
        class:danger={hasSelection && forecast.cracked.length > 0}
        data-testid="kiln"
      >
        <div class="brickwork" aria-hidden="true"></div>
        <div class="kiln-inner">
          <div class="heat-haze"></div>
          <div class="kiln-pots">
            {#if hasSelection}{#each selectedPots as pot}<div class="loaded-pot">
                  {@html potArt(pot, 'loaded-' + pot.id, forecast.cracked.includes(pot.id))}
                </div>{/each}{:else}<span class="empty-kiln-symbol">{@html flame}</span>{/if}
          </div>
          <div class="fire-bed"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="heat-medallion">
          <span>HEAT</span><strong data-testid="heat">{displayHeat}</strong>{#if pressedHeat}<small>
              {pressedHeat === 'stoke' ? '+' + stage.stoke : '−1'}
            </small>{/if}
        </div>
        {#if state.chain > 0}<div class="chain-badge" data-testid="combo">
            <span>PERFECT</span><strong>×{state.chain}</strong><small>STREAK</small>
          </div>{/if}
        {#key state.turn}{#if state.last}<div class="firing-glow" aria-hidden="true"></div>
            <span class="score-rise" aria-hidden="true">+{state.last.points}</span>{/if}{/key}
        <div class="kiln-caption" aria-live="polite">
          {#if hasSelection}<span class:danger={forecast.cracked.length > 0}>
              {forecast.label}
            </span><strong>+{forecast.points}</strong>{:else if state.last}<span>
              {state.last.label}
            </span><strong>+{state.last.points}</strong>{:else}<span>FIRST FIRING</span><span
              class="kiln-dots"
            >
              ● ● ●
            </span>{/if}
        </div>
      </div>
      <div class="heat-rail" aria-label={'Kiln heat ' + displayHeat + ' of 9'}>
        {#each Array(10) as _, n}<span
            class:active={displayHeat === n}
            class:target={selectedPots.some((p) => p.heat === n)}
          >
            <i></i>{n}
          </span>{/each}
      </div>
      <div class="shelf-heading">
        <span>THE GLAZE SHELF</span><span class:loaded={hasSelection}>
          BATCH <b>{candidate.selected.length}</b> / 3
        </span>
      </div>
      <div class="pottery-shelf" data-testid="pottery-shelf">
        {#each stage.pots as pot}
          {@const spent = !state.remaining.includes(pot.id)}
          {@const chosen = candidate.selected.includes(pot.id)}
          {@const cracked = state.cracked.includes(pot.id)}
          <button
            class="pot-tile"
            class:chosen
            class:spent
            class:cracked
            class:hinted={hint && pot.id < 2}
            class:pressed={pressedPot === pot.id}
            style={'--tilt:' + tilt + 'deg'}
            data-testid={'pot-' + pot.id}
            data-pressed={pressedPot === pot.id}
            data-glaze={pot.glaze}
            aria-label={glazeNames[pot.glaze] +
              ' ' +
              pot.shape +
              ', heat ' +
              pot.heat +
              (spent ? (cracked ? ', cracked' : ', fired') : '')}
            aria-pressed={chosen}
            disabled={spent || state.status !== 'playing' || paused}
            on:pointerdown={(e) => pressPot(e, pot)}
            on:pointerleave={clearPress}
            on:click={() => pick(pot.id)}
          >
            <span class="pot-marker">
              {#if spent}{cracked ? '×' : '✓'}{:else if chosen}✓{:else}{glyphs[pot.glaze]}{/if}
            </span><span class="pot-art">{@html potArt(pot, 'shelf-' + pot.id, cracked)}</span>
            <span class="pot-label">
              {glazeNames[pot.glaze]}<span
                class="pot-temperature"
                class:exact={pot.heat === displayHeat}
              >
                {@html flame}<b>{pot.heat}</b>
              </span>
            </span>
          </button>
        {/each}
        {#if hint}<div class="ghost-gesture" data-testid="ghost-gesture" aria-hidden="true">
            <i></i><span></span>
          </div>{/if}
      </div>
      <div class="action-deck">
        <div class="heat-actions">
          <button
            class="heat-button"
            data-testid="vent"
            disabled={state.heat === 0 || state.status !== 'playing' || paused}
            on:pointerdown={() => (pressedHeat = 'vent')}
            on:pointerleave={clearPress}
            on:click={() => perform('vent')}
          >
            <span class="vent-icon">≋</span><span>Vent <b>−1</b></span>
          </button><button
            class="heat-button"
            data-testid="stoke"
            disabled={state.heat === 9 || state.status !== 'playing' || paused}
            on:pointerdown={() => (pressedHeat = 'stoke')}
            on:pointerleave={clearPress}
            on:click={() => perform('stoke')}
          >
            <span class="stoke-icon">{@html flame}</span><span>Stoke <b>+{stage.stoke}</b></span>
          </button>
        </div>
        <button
          class="fire-button"
          class:ready={hasSelection}
          class:danger={forecast.cracked.length > 0}
          data-testid="fire"
          disabled={state.selected.length === 0 || state.status !== 'playing' || paused}
          on:click={() => perform('fire')}
        >
          <span class="button-flame">{@html flame}</span><span>
            {forecast.cracked.length > 0 ? 'Risk the firing' : 'Fire the batch'}<small>
              {state.selected.length
                ? state.selected.length + ' pieces · 1 action'
                : 'Choose your pieces'}
            </small>
          </span><strong>{hasSelection ? '+' + forecast.points : '—'}</strong>
        </button>
      </div>
      <footer class="workshop-footer">
        <span>GREENBANK POTTERY</span><span>
          {state.last?.perfect ? 'A steady hand. A perfect fire.' : 'Clay remembers.'}
        </span>
      </footer>
    </section>
    {#if paused && state.status === 'playing'}
      <dialog class="overlay" use:sheet on:cancel={cancelSheet} aria-label="Kiln resting">
        <div class="result resting">
          <span class="result-seal">{@html seal}</span>
          <p class="eyebrow">THE FIRE CAN WAIT</p>
          <h2>Kiln resting.</h2>
          <button class="primary" data-testid="resume" on:click={resume}>
            Return to the kiln
          </button><button
            class="secondary"
            data-testid="restart"
            on:click={() => start(state.stage)}
          >
            Retry commission
          </button><button class="text-button" on:click={menu}>Workshop door</button>
        </div>
      </dialog>
    {:else if state.status !== 'playing'}
      <dialog
        class="overlay"
        use:sheet
        on:cancel={cancelSheet}
        aria-label={state.status === 'won' ? 'Commission complete' : 'Commission missed'}
      >
        <div class="result" class:won={state.status === 'won'} data-testid="result">
          <p class="eyebrow">
            COMMISSION {String(state.stage + 1).padStart(2, '0')} · {stage.name.toUpperCase()}
          </p>
          <div class="result-art">
            {@html potArt(
              { glaze: state.status === 'won' ? 'jade' : 'ochre', shape: 'vase' },
              'result',
              state.status === 'lost' && state.cracked.length > 0,
            )}
          </div>
          <h2>
            {state.status === 'won'
              ? state.stage === 11
                ? 'A kilnkeeper’s\nmark.'
                : 'Beautifully\nfired.'
              : 'So close\nto a masterpiece.'}
          </h2>
          {#if state.status === 'won'}<div
              class="earned-marks"
              aria-label={profile.marks[state.stage] + ' of 3 marks'}
            >
              {#each [1, 2, 3] as n}<span class:earned={n <= profile.marks[state.stage]}>
                  {@html seal}
                </span>{/each}
            </div>
            <p class="result-copy">
              {state.moves} spare actions <span>+{state.bonus} finishing bonus</span>
            </p>{:else}<p class="near-miss">
              <strong>{Math.max(0, stage.goal - state.score)}</strong> renown short.
            </p>
            <p class="result-copy">
              {state.cracked.length
                ? state.cracked.length + ' pieces cracked in the heat.'
                : state.moves === 0
                  ? 'The last ember slipped away.'
                  : 'The shelf is empty.'}
            </p>{/if}
          <div class="result-score">
            <span>RENOWN</span><strong>{state.score}<small> / {stage.goal}</small></strong>
          </div>
          {#if state.status === 'won' && state.stage < stages.length - 1}<button
              class="primary"
              data-testid="next-stage"
              on:click={() => start(state.stage + 1)}
            >
              Next commission <span>{String(state.stage + 2).padStart(2, '0')}</span>
            </button>{:else}<button
              class="primary"
              data-testid="restart"
              on:click={() => start(state.stage)}
            >
              Fire again <span class="retry-icon">↻</span>
            </button>{/if}
          {#if state.status === 'won'}<button
              class="text-button"
              data-testid="replay"
              on:click={() => start(state.stage)}
            >
              Perfect this commission
            </button>{/if}<button class="text-button" on:click={menu}>Workshop door</button>
        </div>
      </dialog>
    {/if}
  {:else if screen === 'collection'}
    <section class="paper collection">
      <p class="eyebrow">TWELVE COMMISSIONS</p>
      <h2>A maker’s<br />journey.</h2>
      <p class="collection-count">{totalMarks} <span>/ 36 marks</span></p>
      <div class="commission-list">
        {#each stages as s, i}<button disabled={i > profile.unlocked} on:click={() => start(i)}>
            <span class="commission-number">{String(i + 1).padStart(2, '0')}</span><span>
              {s.name}<small>{chapters[Math.floor(i / 4)]}</small>
            </span><span class="mini-marks">
              {i > profile.unlocked ? '·' : profile.marks[i] ? '✦'.repeat(profile.marks[i]) : '○'}
            </span>
          </button>{/each}
      </div>
      <button class="secondary" data-testid="back" on:click={menu}>Workshop door</button>
    </section>
  {:else if screen === 'settings'}
    <section class="paper">
      <p class="eyebrow">MAKE YOURSELF AT HOME</p>
      <h2>The quiet<br />workshop.</h2>
      <label>
        Room tones<input
          data-testid="music"
          type="checkbox"
          checked={settings.music}
          on:change={(e) => setting('music', e)}
        />
      </label><label>
        Ceramic & fire<input
          data-testid="sfx"
          type="checkbox"
          checked={settings.sfx}
          on:change={(e) => setting('sfx', e)}
        />
      </label><label>
        Less motion<input
          data-testid="motion"
          type="checkbox"
          checked={settings.reducedMotion}
          on:change={(e) => setting('reducedMotion', e)}
        />
      </label><button class="secondary" data-testid="back" on:click={menu}>Workshop door</button>
    </section>
  {:else}
    <section class="paper">
      <span class="result-seal">{@html seal}</span>
      <p class="eyebrow">GREENBANK POTTERY</p>
      <h2>Made of<br />small things.</h2>
      <p>Twelve commissions. Three glazes. One patient pair of hands.</p>
      <p>
        Original pottery illustrations and synthesized ceramic sounds. A small world built with
        Svelte, made to travel offline.
      </p>
      <button class="secondary" data-testid="back" on:click={menu}>Workshop door</button>
    </section>
  {/if}
</main>
