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
  import {
    readStored,
    writeStored,
    defaultAudio,
    Sound,
    type AudioSettings,
  } from './platform';
  import Icon from './bench/Icon.svelte';
  import Chamber from './bench/Chamber.svelte';
  import Shelf from './bench/Shelf.svelte';
  import Result from './bench/Result.svelte';
  import Vessel from './bench/Vessel.svelte';
  import { ticket, type Finish } from './bench/catalog';
  import { restoredReceipt } from './bench/receipts';

  type Profile = {
    version: 5;
    state: State;
    kernel?: string;
    started: boolean;
    settings: AudioSettings;
    unlocked: number;
    marks: number[];
    firingHeat?: number;
    finishes?: Record<number, Finish>;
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
      return {
        ...empty(),
        settings: audioValid(old.settings) ? old.settings : defaultAudio(),
      };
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
  let firingHeat = profile.firingHeat;
  let lastReceipt = restoredReceipt(state, firingHeat);
  let grades: Record<number, Finish> = {};
  for (const id of state.fired) {
    const value = profile.finishes?.[id];
    grades[id] = value === 'exact' || value === 'near' ? value : 'finished';
  }
  let firing = false;
  let record = false;
  let chapter = false;
  let refused = false;
  let gestureId: number | null = null;
  let deniedClick = false;
  const chapters = ['The apprentice', 'The artisan', 'The kilnkeeper'];
  $: stage = stages[state.stage];
  $: candidate =
    pressedPot === null ? state : previewSelection(state, pressedPot);
  $: displayHeat =
    pressedHeat === 'stoke'
      ? Math.min(9, state.heat + stage.stoke)
      : pressedHeat === 'vent'
        ? Math.max(0, state.heat - 1)
        : state.heat;
  $: forecast = preview({ ...candidate, heat: displayHeat });
  $: selectedPots = stage.pots.filter((p) => candidate.selected.includes(p.id));
  $: hasSelection = candidate.selected.length > 0;
  $: receipt = hasSelection
    ? ticket(selectedPots, displayHeat, forecast)
    : state.last
      ? lastReceipt
      : null;
  $: sound.room(
    state.stage,
    state.selected.length > 0,
    screen === 'game' && !paused && state.status === 'playing',
  );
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
    profile = {
      ...profile,
      state,
      kernel: simulation.save(),
      settings,
      firingHeat,
      finishes: grades,
    };
    writeStored('kilnkeeper-save', profile);
  }
  function wake() {
    if (!paused) sound.unlock();
    if (screen === 'game') touched = true;
  }
  function clearPress() {
    pressedPot = null;
    pressedHeat = null;
  }
  function start(index = profile.unlocked) {
    state = simulation.dispatch({ type: 'START', payload: { stage: index } })
      .snapshot.entities;
    screen = 'game';
    paused = false;
    touched = index !== 0;
    clearPress();
    lastReceipt = null;
    firingHeat = undefined;
    grades = {};
    firing = record = chapter = refused = false;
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
  function beginGesture(event: PointerEvent) {
    if (gestureId !== null && gestureId !== event.pointerId) {
      cancelGesture();
      return false;
    }
    gestureId = event.pointerId;
    deniedClick = false;
    return true;
  }
  function cancelGesture() {
    if (gestureId !== null) deniedClick = true;
    gestureId = null;
    clearPress();
  }
  function release(event: PointerEvent) {
    if (gestureId === event.pointerId) {
      clearPress();
      gestureId = null;
    }
  }
  function leaveControl(event: PointerEvent) {
    if (gestureId === event.pointerId) cancelGesture();
  }
  function pressHeat(event: PointerEvent, which: 'stoke' | 'vent') {
    if (beginGesture(event)) pressedHeat = which;
  }
  function admitted(event: MouseEvent) {
    return event.detail === 0 || !deniedClick;
  }
  function pressPot(event: PointerEvent, pot: Pot) {
    if (!beginGesture(event)) return;
    if (paused || state.status !== 'playing') return;
    sound.unlock();
    sound.cue('clay');
    touched = true;
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    tilt = ((event.clientX - bounds.left) / bounds.width - 0.5) * 7;
    pressedPot = pot.id;
  }
  function pick(event: MouseEvent, id: number) {
    if (!admitted(event)) return;
    wake();
    sound.cue('select');
    firing = false;
    refused = !state.selected.includes(id) && state.selected.length === 3;
    clearPress();
    if (paused) return;
    state = simulation.dispatch({ type: 'SELECT', payload: { id } }).snapshot
      .entities;
    persist();
  }
  function perform(event: MouseEvent, action: 'stoke' | 'vent' | 'fire') {
    if (action !== 'fire' && !admitted(event)) return;
    wake();
    refused = false;
    clearPress();
    if (paused) return;
    const next = simulation.dispatch({ type: 'ACT', payload: { action } })
      .snapshot.entities;
    if (next === state) return;
    firing = action === 'fire';
    if (firing && next.last) {
      firingHeat = state.heat;
      lastReceipt = ticket(
        stage.pots.filter((p) => state.selected.includes(p.id)),
        state.heat,
        preview(state),
      );
      for (const e of lastReceipt.entries) grades[e.pot.id] = e.finish;
      grades = { ...grades };
      sound.cue('fire', next.chain);
      sound.cue(
        next.last.cracked.length
          ? 'crack'
          : next.last.perfect
            ? 'exact'
            : 'near',
        next.chain,
        0.11,
      );
      if (lastReceipt.synergy) sound.cue('synergy', next.chain, 0.21);
    } else {
      lastReceipt = null;
      sound.cue(action === 'vent' ? 'vent' : 'stoke');
    }
    state = next;
    if (state.status === 'won') {
      const marks = [...profile.marks];
      record = marksFor(state) > marks[state.stage];
      chapter =
        state.stage % 4 === 3 &&
        state.stage < 11 &&
        profile.unlocked <= state.stage;
      marks[state.stage] = Math.max(marks[state.stage], marksFor(state));
      profile = {
        ...profile,
        marks,
        unlocked: Math.max(
          profile.unlocked,
          Math.min(stages.length - 1, state.stage + 1),
        ),
      };
      sound.cue('win', state.chain, 0.32);
      if (chapter) sound.cue('clay', 1, 0.57);
      if (record) sound.cue('select', 1, 0.72);
    } else if (state.status === 'lost') sound.cue('fail', 1, 0.26);
    persist();
  }
  function pause() {
    paused = true;
    cancelGesture();
    sound.stop();
    persist();
  }
  function menu() {
    screen = 'menu';
    cancelGesture();
    paused = false;
    sound.stop();
    persist();
  }
  function setting(key: keyof AudioSettings, event: Event) {
    settings = {
      ...settings,
      [key]: (event.target as HTMLInputElement).checked,
    };
    sound.settings = settings;
    sound.refresh();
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
  on:pointerup={release}
  on:pointercancel={cancelGesture}
  on:blur={cancelGesture}
  on:keydown={(e) => {
    if (e.key === ' ' || e.key === 'Enter') wake();
  }}
/>

<main
  class:reduced={settings.reducedMotion}
  class:paused
  class:playing={screen === 'game'}
>
  {#if screen === 'menu'}
    <section class="cover">
      <div class="brandline">
        <span><Icon name="seal" /> Greenbank Pottery</span><span>
          Studio edition
        </span>
      </div>
      <div class="cover-title">
        <p class="eyebrow">A game of earth &amp; fire</p>
        <h1>Kilnkeeper<span>.</span></h1>
      </div>
      <div class="cover-art" aria-hidden="true">
        <div class="cover-pots">
          {#each [0, 2, 4] as id}<div>
              <Vessel stage={0} pot={stages[0].pots[id]} finish="exact" />
            </div>{/each}
        </div>
      </div>
      <div class="cover-bottom">
        <p class="tagline">
          Match the heat. Fire a glaze. Earn your maker’s mark.
        </p>
        {#if profile.started && state.status === 'playing'}
          <button class="primary" data-testid="continue" on:click={resume}>
            Continue firing <span>
              {String(state.stage + 1).padStart(2, '0')}
            </span>
          </button>
          <button
            class="text-button"
            data-testid="new-game"
            on:click={() => start()}
          >
            New firing
          </button>
        {:else}<button
            class="primary"
            data-testid="new-game"
            on:click={() => start()}
          >
            Light the kiln <Icon name="heat" />
          </button>{/if}
        <button
          class="collection-link"
          on:click={() => (screen = 'collection')}
        >
          <Icon name="seal" /> The collection <span>{totalMarks} / 36</span>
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
      <header class="bench-mast">
        <div class="studio-brand">
          <Icon name="seal" /><b>Greenbank Pottery</b>
        </div>
        <div class="work-id">
          {chapters[Math.floor(state.stage / 4)]} · {String(
            state.stage + 1,
          ).padStart(2, '0')} / 12
        </div>
        <button
          class="pause-button"
          aria-label="Pause"
          data-testid="pause"
          on:click={pause}
        >
          <Icon name="pause" />
        </button>
      </header>
      <div class="order-head">
        <div class="commission-heading">
          <span class="eyebrow">
            Commission<span class="compact-order">
              {String(state.stage + 1).padStart(2, '0')} / 12
            </span>
          </span>
          <h2>{stage.name}</h2>
        </div>
        <div class="score-box">
          <span>Renown</span><strong>
            <b data-testid="score">{state.score}</b> / {stage.goal}
          </strong>
        </div>
        <div class="moves-box">
          <span>Actions</span><strong data-testid="moves">
            {state.moves}<small> / {stage.moves}</small>
          </strong>
        </div>
      </div>
      <Chamber
        {state}
        {displayHeat}
        selected={selectedPots}
        {receipt}
        previewing={pressedHeat !== null}
        {firing}
        {refused}
      />
      <Shelf
        {state}
        selected={candidate.selected}
        heat={displayHeat}
        {grades}
        {hint}
        {paused}
        {tilt}
        pressed={pressedPot}
        onpress={pressPot}
        onleave={leaveControl}
        onpick={pick}
      />
      <div class="action-deck">
        <div class="draft">
          <span class="kiln-rule"><Icon name="heat" />{stage.subtitle}</span>
          {#each ['vent', 'stoke'] as choice}
            {@const op = choice === 'vent' ? 'vent' : 'stoke'}
            <button
              class="heat-button"
              data-testid={op}
              disabled={state.status !== 'playing' ||
                paused ||
                (op === 'stoke' ? state.heat === 9 : state.heat === 0)}
              on:pointerdown={(e) => pressHeat(e, op)}
              on:pointerleave={leaveControl}
              on:click={(e) => perform(e, op)}
            >
              <Icon name={op} />{op === 'stoke' ? 'Stoke' : 'Vent'}
              <b>{op === 'vent' ? '−1' : '+' + stage.stoke}</b>
            </button>
          {/each}
        </div>
        <button
          class="fire-button"
          class:danger={forecast.cracked.length > 0}
          data-testid="fire"
          disabled={!state.selected.length ||
            state.status !== 'playing' ||
            paused}
          on:click={(e) => perform(e, 'fire')}
        >
          <Icon name="latch" /><span>
            {forecast.cracked.length
              ? 'Risk the firing'
              : 'Fire the batch'}<small>
              {state.selected.length
                ? state.selected.length + ' pieces · 1 action'
                : 'Choose your pieces'}
            </small>
          </span><strong>{hasSelection ? '+' + forecast.points : '—'}</strong>
        </button>
      </div>
    </section>
    {#if paused && state.status === 'playing'}
      <dialog
        class="overlay"
        use:sheet
        on:cancel={cancelSheet}
        aria-label="Kiln resting"
      >
        <div class="result resting">
          <span class="result-seal"><Icon name="seal" /></span>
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
          </button><button class="text-button" on:click={menu}>
            Workshop door
          </button>
        </div>
      </dialog>
    {:else if state.status !== 'playing'}
      <dialog
        class="overlay"
        use:sheet
        on:cancel={cancelSheet}
        aria-label={state.status === 'won'
          ? 'Commission complete'
          : 'Commission missed'}
      >
        <Result
          {state}
          receipt={lastReceipt}
          marks={profile.marks[state.stage]}
          {record}
          {chapter}
          {start}
          {menu}
        />
      </dialog>
    {/if}
  {:else if screen === 'collection'}
    <section class="paper collection">
      <p class="eyebrow">TWELVE COMMISSIONS</p>
      <h2>A maker’s<br />journey.</h2>
      <p class="collection-count">{totalMarks} <span>/ 36 marks</span></p>
      <div class="commission-list">
        {#each stages as s, i}<button
            disabled={i > profile.unlocked}
            on:click={() => start(i)}
          >
            <span class="commission-number">
              {String(i + 1).padStart(2, '0')}
            </span><span>
              {s.name}<small>{chapters[Math.floor(i / 4)]}</small>
            </span><span class="mini-marks">
              {i > profile.unlocked
                ? '·'
                : profile.marks[i]
                  ? '✦'.repeat(profile.marks[i])
                  : '○'}
            </span>
          </button>{/each}
      </div>
      <button class="secondary" data-testid="back" on:click={menu}>
        Workshop door
      </button>
    </section>
  {:else if screen === 'settings'}
    <section class="paper">
      <p class="eyebrow">MAKE YOURSELF AT HOME</p>
      <h2>The quiet<br />workshop.</h2>
      <label>
        Workshop music &amp; room tones<input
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
      </label><button class="secondary" data-testid="back" on:click={menu}>
        Workshop door
      </button>
    </section>
  {:else}
    <section class="paper">
      <span class="result-seal"><Icon name="seal" /></span>
      <p class="eyebrow">GREENBANK POTTERY</p>
      <h2>Made of<br />small things.</h2>
      <p>Twelve commissions. Three glazes. One patient pair of hands.</p>
      <p>
        Original studio prints, wheel-thrown vessel studies and a 68 BPM marimba
        arrangement. A small world built with Svelte, made to travel offline.
      </p>
      <button class="secondary" data-testid="back" on:click={menu}>
        Workshop door
      </button>
    </section>
  {/if}
</main>
