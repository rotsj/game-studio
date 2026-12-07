<script lang="ts">
  import { onMount } from 'svelte';
  import { ARCS, CHARACTERS, ERAS, TRAITS, ENDINGS } from './content';
  import {
    AXES,
    eligibleEndings,
    currentCard,
    freshDynasty,
    validDynasty,
    validReign,
    choiceDelta,
    type Mode,
    type Reign,
  } from './rules';
  import { createCrownHost } from './sim/kernel';
  import { crown, portrait } from './art';
  import { defaultAudio, readStored, writeStored, Sound, type AudioSettings } from './platform';

  type Save = {
    version: 1;
    run: Reign | null;
    dynasty: ReturnType<typeof freshDynasty>;
    tutorial: boolean;
    kernel?: string;
  };

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const SIGILS = ['✦', '♟', '⚑', '◆'];

  const valid = (v: unknown): v is Save => {
    const x = v as Save;
    return (
      !!x &&
      x.version === 1 &&
      (x.run === null || validReign(x.run)) &&
      validDynasty(x.dynasty) &&
      typeof x.tutorial === 'boolean'
    );
  };

  let save = $state(
    readStored<Save>(
      'crown-and-consequence-save',
      () => ({ version: 1, run: null, dynasty: freshDynasty(), tutorial: true }),
      valid,
    ),
  );

  const host = createCrownHost();
  function syncHostFromSave() {
    if (typeof save.kernel === 'string') {
      try {
        const loaded = host.load(save.kernel);
        save.run = loaded.entities.reign;
        save.dynasty = loaded.entities.dynasty;
        return;
      } catch {
        /* Fall back to hydrating from legacy run/dynasty fields. */
      }
    }
    if (save.run) {
      host.boot(save.run.seed);
      const hydrated = host.dispatch({
        type: 'HYDRATE_REIGN',
        payload: {
          reign: $state.snapshot(save.run),
          dynasty: $state.snapshot(save.dynasty),
        },
      });
      save.run = hydrated.snapshot.entities.reign;
      save.dynasty = hydrated.snapshot.entities.dynasty;
      save.kernel = host.save();
    }
  }
  syncHostFromSave();

  let audio = $state(
    readStored<AudioSettings>(
      'crown-and-consequence-audio',
      defaultAudio,
      (v): v is AudioSettings =>
        !!v &&
        typeof v === 'object' &&
        ['music', 'sfx', 'reducedMotion'].every(
          (k) => typeof (v as Record<string, unknown>)[k] === 'boolean',
        ),
    ),
  );

  const sound = new Sound(audio, [130.81, 146.83, 174.61, 196, 164.81, 146.83], 'triangle');

  let screen = $state('menu'),
    returnTo = $state('menu'),
    selectedTrait = $state('listener'),
    drag = $state(0),
    isDragging = $state(false),
    hoverSide = $state<'left' | 'right' | null>(null),
    hintActive = $state(true),
    streak = $state(0),
    bestStreak = $state(0),
    pointerX = 0;

  let run = $derived(save.run),
    card = $derived(run ? currentCard(run) : null),
    speaker = $derived(CHARACTERS.find((c) => c.id === card?.character) ?? CHARACTERS[0]),
    previewSide = $derived<'left' | 'right' | null>(
      Math.abs(drag) > 16 ? (drag < 0 ? 'left' : 'right') : hoverSide,
    ),
    previewDeltas = $derived(
      run && card && previewSide ? choiceDelta(run, card[previewSide], card) : null,
    ),
    eraChoices = $derived(run ? run.choices % 20 : 0),
    eraProgress = $derived(
      !run
        ? 0
        : run.status === 'era' || run.status === 'won'
          ? 100
          : Math.max(4, Math.round((eraChoices / 20) * 100)),
    );

  function persist() {
    writeStored('crown-and-consequence-save', $state.snapshot(save));
  }

  function go(to: string) {
    screen = to;
    window.scrollTo(0, 0);
    if (to === 'game') sound.resume();
    else sound.stop();
  }

  function start(mode: Mode = 'campaign', era = 0) {
    sound.unlock();
    const seed =
      mode === 'daily'
        ? Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
        : Math.floor(Math.random() * 999999);
    host.boot(seed);
    const result = host.dispatch({
      type: 'START_REIGN',
      payload: { mode, trait: selectedTrait, era, dynasty: $state.snapshot(save.dynasty) },
    });
    save.run = result.snapshot.entities.reign;
    save.dynasty = result.snapshot.entities.dynasty;
    save.kernel = host.save();
    save.tutorial = true;
    hintActive = true;
    streak = 0;
    bestStreak = 0;
    hoverSide = null;
    drag = 0;
    persist();
    go('game');
  }

  function dismissHint() {
    if (hintActive) hintActive = false;
  }

  function decide(side: 'left' | 'right') {
    if (!run || run.status !== 'court') return;
    dismissHint();
    sound.unlock();
    const result = host.dispatch({ type: 'CHOOSE', payload: { side } });
    const nextRun = result.snapshot.entities.reign;
    save.run = nextRun;
    save.dynasty = result.snapshot.entities.dynasty;
    save.kernel = host.save();
    if (nextRun.status === 'court') {
      const balanced = nextRun.resources.every((v) => v >= 22 && v <= 78);
      streak = balanced ? streak + 1 : 0;
      bestStreak = Math.max(bestStreak, streak);
      const base = side === 'left' ? 196 : 164.81;
      const semitone = Math.min(streak, 12);
      sound.tone(base * Math.pow(2, semitone / 12), 0.18);
    } else if (nextRun.status === 'dead') {
      streak = 0;
      sound.tone(110, 0.35);
    } else {
      sound.tone(293.66, 0.25);
    }
    persist();
    drag = 0;
    isDragging = false;
    hoverSide = null;
  }

  function advance() {
    if (!run) return;
    sound.unlock();
    const result = host.dispatch({ type: 'ADVANCE', payload: { trait: selectedTrait } });
    save.run = result.snapshot.entities.reign;
    save.dynasty = result.snapshot.entities.dynasty;
    save.kernel = host.save();
    streak = 0;
    persist();
    sound.tone(220, 0.2);
  }

  function settings() {
    returnTo = screen;
    go('settings');
  }

  function setAudio() {
    sound.settings = $state.snapshot(audio);
    writeStored('crown-and-consequence-audio', $state.snapshot(audio));
    sound.unlock();
    sound.tone(220);
  }

  function resume() {
    hintActive = (run?.choices ?? 0) === 0;
    go('game');
  }

  function onDown(e: PointerEvent) {
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    dismissHint();
    sound.unlock();
    pointerX = e.clientX;
    isDragging = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onMove(e: PointerEvent) {
    if (
      e.buttons ||
      (e.pointerType === 'touch' && (e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId))
    ) {
      drag = Math.max(-100, Math.min(100, e.clientX - pointerX));
    }
  }

  function onUp() {
    if (Math.abs(drag) > 65) decide(drag < 0 ? 'left' : 'right');
    drag = 0;
    isDragging = false;
  }

  onMount(() => {
    const hide = () => {
      if (document.hidden && screen === 'game') {
        persist();
        go('pause');
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      sound.dispose();
    };
  });
</script>

<svelte:head><title>Crown &amp; Consequence</title></svelte:head>
<main class:quiet={audio.reducedMotion}>
  {#if screen === 'menu'}
    <section class="title-screen">
      <div class="edition">A CHRONICLE OF TWELVE PROMISES</div>
      <h1>CROWN<span>&amp;</span>CONSEQUENCE</h1>
      <div class="city-art">{@html crown}</div>
      <p class="tagline">
        Keep four royal pillars in balance. Every promise returns years after it is spoken.
      </p>
      <div class="menu-actions">
        {#if run}<button class="primary" data-testid="continue" onclick={resume}>
            <span>
              Continue the dynasty
              <small>Year {run.year} · {ERAS[run.era].name}</small>
            </span>
            <span>↗</span>
          </button>{/if}
        <button class:primary={!run} data-testid="new-game" onclick={() => start()}>
          <span>Start ruling</span>
          <span>↗</span>
        </button>
        <div class="duo">
          <button onclick={() => start('daily')}>Today’s throne</button><button
            onclick={() => start('endless')}
          >
            Unending dynasty
          </button>
        </div>
        <button onclick={() => go('chronicle')}>
          <span>
            The royal chronicle
            <small>{save.dynasty.endings.length}/16 legacies</small>
          </span>
          <span>↗</span>
        </button>
        <div class="duo">
          <button data-testid="settings" onclick={settings}>Settings</button><button
            data-testid="credits"
            onclick={() => go('credits')}
          >
            Credits
          </button>
        </div>
      </div>
      <p class="footer">120 petitions · 6 eras · offline ready</p>
    </section>
  {:else if screen === 'game' && run && card}
    <header class="court-header">
      <div class="court-meta">
        <span class="eyebrow">ERA {ROMAN[run.era]} · {ERAS[run.era].name}</span>
        <strong>
          YEAR {run.year} <small>REIGN {run.ruler}</small>
        </strong>
      </div>
      <div class="header-right">
        {#if streak >= 2}
          <span class="streak-badge" aria-label="Equilibrium streak">✦ ×{streak}</span>
        {/if}
        <button class="pause-btn" aria-label="Pause" data-testid="pause" onclick={() => go('pause')}
          >Ⅱ</button
        >
      </div>
    </header>

    <div class="era-thread" aria-hidden="true">
      <i style={`width:${eraProgress}%`}></i>
    </div>

    <section class="powers" aria-label="Four powers">
      {#each AXES as name, i}
        {@const val = Math.round(run.resources[i])}
        {@const delta = previewDeltas ? previewDeltas[i] : 0}
        <div class="pillar" class:danger={run.resources[i] < 18 || run.resources[i] > 82}>
          {#if delta !== 0}
            <span
              class="preview-pip"
              class:negative={delta < 0}
              class:major={Math.abs(delta) >= 8}
              aria-hidden="true"
            ></span>
          {/if}
          <div class="pillar-head">
            <span class="sigil">{SIGILS[i]}</span>
            <strong>{val}</strong>
          </div>
          <div class="pillar-gauge">
            <div class="pillar-fill" style={`height:${Math.max(0, Math.min(100, val))}%`}></div>
          </div>
          <small>{name}</small>
        </div>
      {/each}
    </section>

    <div data-testid="game-board" class="court">
      {#if run.status === 'court'}
        <div class="arc-label">
          <span>{ARCS.find((a) => a.id === card.arc)?.title}</span>
          <span class="arc-badges">
            {#if run.queue.length > 0}
              <span class="pending-pill" aria-label="{run.queue.length} pending promises">
                <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M3 1h10v2.5L9.5 8 13 12.5V15H3v-2.5L6.5 8 3 3.5V1Z" />
                </svg>
                {run.queue.length}
              </span>
            {/if}
            <span>{card.step}/10</span>
          </span>
        </div>

        <div class="card-stage">
          <article
            class="petition"
            class:dragging={isDragging}
            class:onboarding-glow={hintActive && run.choices === 0}
            style={`--tilt:${drag / 14}deg;--shift:${drag * 0.45}px;--scale:${isDragging ? 1.03 : 1}`}
            onpointerdown={onDown}
            onpointermove={onMove}
            onpointerup={onUp}
            onpointercancel={() => {
              drag = 0;
              isDragging = false;
            }}
            role="group"
            aria-label="Petition; swipe left or right"
          >
            {#if Math.abs(drag) > 20}
              <div class="drag-stamp" class:left={drag < 0} class:right={drag > 0}>
                {drag < 0 ? `← ${card.left.text}` : `${card.right.text} →`}
              </div>
            {/if}
            <div class="portrait">
              {@html portrait(speaker.id)}
              <div class="speaker">
                <strong>{speaker.name}</strong>
                <span>{speaker.role}</span>
              </div>
            </div>
            <p class="dialogue">{card.text}</p>
          </article>

          {#if hintActive && run.choices === 0}
            <div class="ghost-hand" aria-hidden="true">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M12 2a2 2 0 0 1 2 2v6.5l1.4-.7a2 2 0 0 1 2.7.9l.4.8a2 2 0 0 1-.2 2.1l-3.4 4.8A3 3 0 0 1 12.4 20H9a3 3 0 0 1-2.8-2l-1.9-5a1.8 1.8 0 0 1 2.8-2l1.9 1.3V4a2 2 0 0 1 2-2Z"
                />
              </svg>
            </div>
          {/if}
        </div>

        <div class="decisions">
          {#each ['left', 'right'] as side}
            {@const s = side as 'left' | 'right'}
            <button
              data-choice={s}
              class:previewing={previewSide === s}
              class:onboarding-pulse={hintActive && run.choices === 0}
              onpointerdown={() => {
                dismissHint();
                hoverSide = s;
              }}
              onpointerenter={() => (hoverSide = s)}
              onpointerleave={() => {
                if (hoverSide === s) hoverSide = null;
              }}
              onclick={() => decide(s)}
            >
              <div class="choice-top">
                <span class="decision-arrow">{s === 'left' ? '←' : '→'}</span>
                <span>{card[s].text}</span>
              </div>
              <small aria-label="Resource changes">
                {#each choiceDelta(run, card[s], card) as n, i}
                  {#if n !== 0}
                    <i class:negative={n < 0}>
                      {SIGILS[i]}
                      {n > 0 ? '+' : ''}{n}
                    </i>
                  {/if}
                {/each}
              </small>
            </button>
          {/each}
        </div>

        {#if run.announcements.length}
          <aside class="dispatch">{run.announcements[0]}</aside>
        {/if}

        <details class="ledger">
          <summary>
            <span>Promises &amp; accounts</span>
            <span>{run.queue.length} pending</span>
          </summary>
          <p>Each year: Rites −1, People −0.8, Guard −0.8, Treasury +1.2 through trade.</p>
          {#each run.queue as q}<p>Year {q.year}: {q.text}</p>{/each}
          <p>
            Ruler’s trait: {TRAITS.find((t) => t.id === run.trait)?.name}. {TRAITS.find(
              (t) => t.id === run.trait,
            )?.description}
          </p>
          <p>{run.flags.length} recorded decisions · {run.fulfilled} consequences settled.</p>
        </details>
      {:else}
        <section class="verdict" class:is-dead={run.status === 'dead'} data-testid="result">
          <span class="eyebrow">
            {run.status === 'won'
              ? 'A LEGACY WRITTEN'
              : run.status === 'era'
                ? 'AN ERA SETTLED'
                : 'THE CROWN FALLS'}
          </span>
          <div class="verdict-crown">{@html crown}</div>
          <h2>
            {run.status === 'won'
              ? ENDINGS.find((e) => e.id === run.ending)?.name
              : run.status === 'era'
                ? `${ERAS[run.era].name} ends`
                : 'Long live the heir.'}
          </h2>
          {#if run.status === 'dead'}
            <div class="near-miss">
              Fell at Year {run.year} · {20 - eraChoices}
              {20 - eraChoices === 1 ? 'decision' : 'decisions'} from
              {run.era < 5 ? ERAS[run.era + 1].name : 'the Final Festival'}
            </div>
          {/if}
          <p>
            {run.status === 'won'
              ? ENDINGS.find((e) => e.id === run.ending)?.epilogue
              : run.cause ||
                'The next generation inherits your bargains, loyalties and unfinished promises.'}
          </p>
          <p>
            {run.choices} decisions · {run.fulfilled} promises returned · {run.deaths} fallen
            rulers{bestStreak >= 2 ? ` · ${bestStreak}× equilibrium` : ''}
          </p>
          {#if run.status !== 'won'}
            <label for="heir">Choose the next ruler</label>
            <select id="heir" bind:value={selectedTrait}>
              {#each TRAITS.filter((t) => save.dynasty.unlockedTraits.includes(t.id)) as t}
                <option value={t.id}>
                  {t.name} — {t.description}
                </option>
              {/each}
            </select>
            <button class="primary" data-testid="advance" onclick={advance}>
              <span>{run.status === 'dead' ? 'Crown a successor' : 'Enter the next era'}</span>
              <span>↗</span>
            </button>
          {:else}
            <label for="legacy">Which earned legacy should the city remember?</label>
            <select
              id="legacy"
              value={run.ending ?? ''}
              onchange={(e) => {
                const result = host.dispatch({
                  type: 'CHOOSE_LEGACY',
                  payload: { endingId: e.currentTarget.value },
                });
                save.run = result.snapshot.entities.reign;
                save.dynasty = result.snapshot.entities.dynasty;
                save.kernel = host.save();
                persist();
              }}
            >
              {#each eligibleEndings(run) as id}
                <option value={id}>
                  {ENDINGS.find((e) => e.id === id)?.name}
                </option>
              {/each}
            </select>
            <button class="primary" onclick={() => go('chronicle')}>
              <span>Read the royal chronicle</span>
              <span>↗</span>
            </button>
          {/if}
          <button data-testid="restart" onclick={() => start(run!.mode)}>
            <span>Begin a new dynasty</span>
            <span>↻</span>
          </button>
          <button onclick={() => go('menu')}>Return to the city</button>
        </section>
      {/if}
    </div>
  {:else if screen === 'pause'}
    <section class="paper pause">
      <span class="eyebrow">THE COURT ADJOURNS</span>
      <h2>A moment<br />of silence.</h2>
      <p>Your promises will wait.</p>
      <button class="primary" data-testid="resume" onclick={resume}>Return to court</button>
      <button data-testid="restart" onclick={() => start(run?.mode ?? 'campaign')}>
        Begin a new dynasty
      </button>
      <button data-testid="settings" onclick={settings}>Settings</button>
      <button onclick={() => go('menu')}>City gates</button>
    </section>
  {:else if screen === 'settings'}
    <section class="paper">
      <span class="eyebrow">ROYAL PREFERENCES</span>
      <h2>Set the room.</h2>
      <label class="toggle">
        <span>Chamber music</span>
        <input type="checkbox" data-testid="music" bind:checked={audio.music} onchange={setAudio} />
      </label>
      <label class="toggle">
        <span>Decision sounds</span>
        <input type="checkbox" data-testid="sfx" bind:checked={audio.sfx} onchange={setAudio} />
      </label>
      <label class="toggle">
        <span>Reduced motion</span>
        <input type="checkbox" bind:checked={audio.reducedMotion} onchange={setAudio} />
      </label>
      <p>
        Progress saves after every decision. Offline play becomes available after your first full
        visit.
      </p>
      <button class="primary" data-testid="back" onclick={() => go(returnTo)}>Back</button>
    </section>
  {:else if screen === 'chronicle'}
    <section class="paper">
      <span class="eyebrow">THE ROYAL CHRONICLE</span>
      <h2>What survives<br />a ruler?</h2>
      <p>
        {save.dynasty.completed} completed dynasties · {save.dynasty.bestYears} longest years · {save
          .dynasty.reigns} rulers
      </p>
      <h3>Revisit an unlocked era</h3>
      {#each ERAS as era, i}
        <button disabled={i > save.dynasty.unlockedEra} onclick={() => start('campaign', i)}>
          <span>{i + 1}. {era.name}</span>
          <span>{i > save.dynasty.unlockedEra ? 'Locked' : '↗'}</span>
        </button>
      {/each}
      <h3>Sixteen legacies</h3>
      {#each ENDINGS as e}
        <article class="ending">
          <strong>{save.dynasty.endings.includes(e.id) ? '✦' : '◇'} {e.name}</strong>
          <p>{save.dynasty.endings.includes(e.id) ? e.epilogue : e.requirement}</p>
        </article>
      {/each}
      <h3>Recent reigns</h3>
      {#each [...save.dynasty.chronicle].reverse().slice(0, 12) as entry}
        <p>Year {entry.year} · Ruler {entry.ruler}: {entry.cause}</p>
      {/each}
      <button data-testid="back" onclick={() => go('menu')}>Back to the city</button>
    </section>
  {:else if screen === 'credits'}
    <section class="paper">
      <span class="eyebrow">THE SCRIBES</span>
      <h2>Crown &amp;<br />Consequence</h2>
      <p>
        An illuminated portrait chronicle of twelve promises, twelve returning characters, and
        sixteen civic legacies.
      </p>
      <p>
        120 authored petitions across six eras, original vector portraits, and pitch-escalating
        chamber tones. Built with Svelte.
      </p>
      <p>No advertising, purchases, accounts or network requirement after installation.</p>
      <button class="primary" data-testid="back" onclick={() => go('menu')}>Back</button>
    </section>
  {/if}
</main>
