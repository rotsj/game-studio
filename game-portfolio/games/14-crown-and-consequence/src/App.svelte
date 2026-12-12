<script lang="ts">
  import { onMount, tick } from 'svelte';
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
  import { affiliation } from './art';
  import { principalPower } from './heraldry';
  import Seal from './Seal.svelte';
  import { CourtSound } from './sound';
  import { defaultAudio, readStored, writeStored, type AudioSettings } from './platform';

  type Save = {
    version: 1;
    run: Reign | null;
    dynasty: ReturnType<typeof freshDynasty>;
    tutorial: boolean;
    kernel?: string;
  };

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const sigil = (i: number) => `./court/crest-${i}.svg`;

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

  const sound = new CourtSound(() => audio);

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
  let activePointer: number | null = null;
  let heldPower = $state<number | null>(null);
  let ledgerOpen = $state(false);
  let stage = $state<HTMLDivElement>();
  let paper = $state<HTMLElement>();
  let departing: HTMLElement | null = null;
  let motionQuery: MediaQueryList;
  let opener: HTMLElement | null = null;
  let lastChanges = $state<number[]>([]);
  let changedSide = $state('');
  const pendingFor = (r: Reign, index: number) =>
    r.queue.filter((q) => principalPower(q.delta) === index);

  function cancelDrag() {
    activePointer = null;
    drag = 0;
    isDragging = false;
    hoverSide = null;
  }
  function turnPage(side: 'left' | 'right') {
    departing?.remove();
    if (!stage || !paper) return;
    const outgoing = paper.cloneNode(true) as HTMLElement;
    outgoing.classList.add('departing');
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.inert = true;
    stage.append(outgoing);
    departing = outgoing;
    const direction = side === 'left' ? -1 : 1;
    const quiet = audio.reducedMotion || motionQuery?.matches;
    const motion = quiet
      ? [{ opacity: 0.6 }, { opacity: 0 }]
      : [
          { opacity: 0.9, transform: `translateX(${drag * 0.26}px) rotate(${drag / 19}deg)` },
          { opacity: 0, transform: `translateX(${direction * 38}%) rotate(${direction * 8}deg)` },
        ];
    const anim = outgoing.animate(motion, { duration: quiet ? 90 : 220, easing: 'ease-out' });
    anim.onfinish = () => {
      outgoing.remove();
      if (departing === outgoing) departing = null;
    };
  }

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
    if (to !== 'game' && document.activeElement instanceof HTMLElement)
      opener = document.activeElement;
    cancelDrag();
    heldPower = null;
    screen = to;
    window.scrollTo(0, 0);
    if (to === 'game' && run) {
      sound.audience(run.era, run.status !== 'court');
    } else sound.stop();
    void tick().then(() => {
      const selector =
        to === 'pause'
          ? '[data-testid=resume]'
          : to === 'settings'
            ? '[data-testid=music]'
            : to === 'game' && document.documentElement.matches(':has(:focus-visible)')
              ? '[data-choice=left], [data-testid=advance], #legacy'
              : '';
      if (opener?.isConnected && to !== 'pause' && to !== 'settings')
        opener.focus({ preventScroll: true });
      else if (selector)
        document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    });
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
    lastChanges = [];
    changedSide = '';
    ledgerOpen = false;
    hintActive = true;
    streak = 0;
    bestStreak = 0;
    hoverSide = null;
    drag = 0;
    persist();
    go('game');
    sound.cue('arrive');
  }

  function dismissHint() {
    if (hintActive) hintActive = false;
  }

  function decide(side: 'left' | 'right') {
    if (!run || run.status !== 'court') return;
    dismissHint();
    sound.unlock();
    const previous = run;
    const result = host.dispatch({ type: 'CHOOSE', payload: { side } });
    const nextRun = result.snapshot.entities.reign;
    if (!result.events.some((e) => e.type === 'CHOICE_MADE')) return;
    turnPage(side);
    heldPower = null;
    changedSide = side;
    lastChanges = nextRun.resources.map(
      (v, i) => Math.round((v - previous.resources[i]) * 10) / 10,
    );
    save.run = nextRun;
    save.dynasty = result.snapshot.entities.dynasty;
    save.kernel = host.save();
    if (nextRun.status === 'court') {
      const balanced = nextRun.resources.every((v) => v >= 22 && v <= 78);
      streak = balanced ? streak + 1 : 0;
      bestStreak = Math.max(bestStreak, streak);
      if (nextRun.fulfilled > previous.fulfilled) sound.cue('wax');
      else if (nextRun.promises > previous.promises) sound.cue('seal');
      else sound.cue('choice');
      sound.cue('quill', 0.06);
      sound.cue('arrive', 0.22);
    } else {
      streak = 0;
      sound.audience(nextRun.era, true);
      sound.cue(nextRun.status === 'dead' ? 'wax' : 'seal');
      void tick().then(() =>
        document
          .querySelector<HTMLElement>('[data-testid=advance], #legacy')
          ?.focus({ preventScroll: true }),
      );
    }
    persist();
    cancelDrag();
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
    lastChanges = [];
    changedSide = '';
    heldPower = null;
    const succession = result.events.some((e) => e.type === 'SUCCESSOR_CROWNED');
    sound.audience(save.run.era, false, succession && audio.sfx ? 1.9 : 0);
    sound.cue(succession ? 'crest' : 'arrive');
    void tick().then(() =>
      document.querySelector<HTMLElement>('[data-choice=left]')?.focus({ preventScroll: true }),
    );
  }

  function settings() {
    returnTo = screen;
    go('settings');
  }

  function setAudio() {
    writeStored('crown-and-consequence-audio', $state.snapshot(audio));
  }

  function resume() {
    hintActive = (run?.choices ?? 0) === 0;
    go('game');
  }

  function onDown(e: PointerEvent) {
    if (
      activePointer !== null ||
      e.button !== 0 ||
      (e.target instanceof Element && e.target.closest('button'))
    )
      return;
    dismissHint();
    sound.unlock();
    heldPower = null;
    activePointer = e.pointerId;
    pointerX = e.clientX;
    isDragging = true;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* Synthetic or expired pointer. */
    }
  }

  function onMove(e: PointerEvent) {
    if (activePointer !== e.pointerId) return;
    drag = Math.max(-100, Math.min(100, e.clientX - pointerX));
  }

  function onUp(e: PointerEvent) {
    if (activePointer !== e.pointerId) return;
    const shift = drag;
    activePointer = null;
    if (Math.abs(shift) > 65) decide(shift < 0 ? 'left' : 'right');
    cancelDrag();
  }

  onMount(() => {
    motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
    const key = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (event.key === 'Escape' && screen === 'pause') {
        resume();
        return;
      }
      if (screen !== 'game') return;
      if (event.key === 'Escape') {
        if (heldPower !== null) heldPower = null;
        else go('pause');
      } else if (
        run?.status === 'court' &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        event.preventDefault();
        const side = event.key === 'ArrowLeft' ? 'left' : 'right';
        document
          .querySelector<HTMLElement>(`[data-choice=${side}]`)
          ?.focus({ preventScroll: true });
        decide(side);
      }
    };
    document.addEventListener('keydown', key);
    window.addEventListener('blur', cancelDrag);
    const hide = () => {
      if (document.hidden && screen === 'game') {
        persist();
        go('pause');
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('keydown', key);
      window.removeEventListener('blur', cancelDrag);
      sound.dispose();
    };
  });
</script>

<svelte:head>
  <title>Crown &amp; Consequence</title>
  <link rel="preload" as="image" href={`./court/court-${run?.era ?? 0}.webp`} />
</svelte:head>
<main
  class:quiet={audio.reducedMotion}
  class:playing={screen === 'game'}
  class:cover={screen === 'menu'}
>
  {#if screen === 'menu'}
    <section class="title-screen">
      <div class="binding"><span>Dynasty chronicle</span><i></i><span>Volumes I–VI</span></div>
      <div class="cover-layout">
        <figure class="frontispiece">
          <picture
            ><source
              media="(max-width:360px) and (max-height:700px)"
              srcset="./court/frontispiece-short.webp"
            /><img
              src="./court/frontispiece.webp"
              alt="An illuminated crown and a river city enclosed in a gilded shield"
            /></picture
          >
        </figure>
        <div class="cover-copy">
          <h1>Crown <em>&amp;</em><br /> Consequence</h1>
          <p class="tagline">Keep four powers in balance. Your heir will inherit every promise.</p>
          <div class="menu-actions">
            {#if run}<button class="primary" data-testid="continue" onclick={resume}
                ><span
                  >Continue the dynasty<small>Year {run.year} · {ERAS[run.era].name}</small></span
                ><b>→</b></button
              >{/if}
            <button class:primary={!run} data-testid="new-game" onclick={() => start()}
              >Start ruling <b>→</b></button
            >
            <div class="duo">
              <button onclick={() => start('daily')}>Today’s throne</button><button
                onclick={() => start('endless')}>Unending dynasty</button
              >
            </div>
            <button class="chronicle-link" onclick={() => go('chronicle')}
              >The royal chronicle <small>{save.dynasty.endings.length}/16 legacies</small></button
            >
          </div>
        </div>
      </div>
      <footer class="binding">
        <span>120 petitions</span>
        <nav>
          <button data-testid="settings" onclick={settings}>Settings</button><button
            data-testid="credits"
            onclick={() => go('credits')}>Credits</button
          >
        </nav>
      </footer>
    </section>
  {:else if screen === 'game' && run && card}
    <div class="court-book">
      <header class="court-header">
        <img class="initial" src={`./court/initial-${run.era}.svg`} alt="" />
        <div class="court-meta">
          <span class="eyebrow">Era {ROMAN[run.era]} · Reign {run.ruler}</span><strong
            >{ERAS[run.era].name}</strong
          >
        </div>
        <div class="calendar"><span>Year</span><strong>{run.year}</strong></div>
        <button class="pause-btn" aria-label="Pause" data-testid="pause" onclick={() => go('pause')}
          ><i aria-hidden="true"></i></button
        >
      </header>
      <div class="era-thread" aria-hidden="true"><i style={`width:${eraProgress}%`}></i></div>
      <section class="powers" aria-label="Four powers">
        {#each AXES as name, i}
          {@const val = run.resources[i]}
          {@const delta = previewDeltas ? previewDeltas[i] : (lastChanges[i] ?? 0)}
          {@const debts = pendingFor(run, i)}
          <div
            class="pillar"
            class:danger={val < 18 || val > 82}
            class:fallen={run.status === 'dead' && (val <= 0 || val >= 100)}
          >
            <img class="sigil" src={sigil(i)} alt="" />
            <div class="power-info">
              <div class="power-row"><small>{name}</small><strong>{val}</strong></div>
              <div class="gauge"><i style={`width:${Math.max(0, Math.min(100, val))}%`}></i></div>
            </div>
            <span
              class="trend"
              class:still={delta === 0}
              class:negative={delta < 0}
              title={`${previewDeltas ? 'Choice forecast' : 'Last change'}: ${delta}`}><i></i></span
            >
            {#if debts.length}
              <button
                class="due-seal"
                aria-label={`${debts.length} pending for ${name}`}
                aria-expanded={heldPower === i}
                onpointerdown={() => (heldPower = i)}
                onfocus={() => (heldPower = i)}
                onclick={() => (heldPower = i)}
                onblur={() => (heldPower = null)}
              >
                <Seal id={debts[0].source} size={22} />
              </button>
              {#if heldPower === i}<div class="due-pop">
                  {#each debts as q}<p>Year {q.year} · {q.text}</p>{/each}<button
                    onclick={() => (heldPower = null)}>Close</button
                  >
                </div>{/if}
            {/if}
          </div>
        {/each}
      </section>
      <div data-testid="game-board" class="court" class:settlement={run.status !== 'court'}>
        {#if run.status === 'court'}
          <section class="audience">
            <div class="arc-label">
              <span>{ARCS.find((a) => a.id === card.arc)?.title}</span><small
                >Petition {card.step} / 10</small
              >
            </div>
            <div class="card-stage" bind:this={stage}>
              <article
                bind:this={paper}
                class="petition"
                class:dragging={isDragging}
                style={`--tilt:${drag / 19}deg;--shift:${drag * 0.26}px`}
                onpointerdown={onDown}
                onpointermove={onMove}
                onpointerup={onUp}
                onpointercancel={(e) => {
                  if (activePointer === e.pointerId) cancelDrag();
                }}
                onlostpointercapture={(e) => {
                  if (activePointer === e.pointerId) cancelDrag();
                }}
                role="group"
                aria-label="Petition; swipe left or right"
              >
                {#key run.card + run.year}
                  <div
                    class="portrait"
                    class:overcast={run.year % 4 === 3}
                    class:late-light={run.year % 4 === 0}
                    style={`background-image:url(./court/court-${run.era}.webp)`}
                  >
                    <img class="tapestry" src={sigil(affiliation(speaker.id))} alt="" />
                    <div class="bust-plate" aria-hidden="true">
                      <div class="bust">
                        <img
                          class="portrait-ink"
                          src={`./court/cast/${speaker.id}.svg`}
                          alt=""
                          draggable="false"
                        />
                        <svg class="expression-layer" viewBox="0 0 240 256"
                          ><use
                            class="lids"
                            href={`./court/cast/expressions.svg#${speaker.id}-lids`}
                          ></use><use
                            class="speech"
                            href={`./court/cast/expressions.svg#${speaker.id}-speech`}
                          ></use></svg
                        >
                        {#if card.conditional && run.flags.includes(card.conditional.flag)}
                          <svg class="favor" aria-hidden="true" viewBox="0 0 240 256"
                            ><use href={`./court/ledger.svg#variant-${card.id}`}></use></svg
                          >
                        {/if}
                      </div>
                    </div>
                    <div class="speaker">
                      <span>{speaker.role}</span><strong>{speaker.name}</strong>
                    </div>
                    {#if Math.abs(drag) > 65}<div class="drag-stamp">
                        <img src={sigil(affiliation(speaker.id))} alt="" />{drag < 0
                          ? '← ' + card.left.text
                          : card.right.text + ' →'}
                      </div>{/if}
                  </div>
                  <div class="writing" class:entered={!!changedSide}>
                    <p class="dialogue">{card.text}</p>
                  </div>
                {/key}
              </article>
              {#if hintActive && run.choices === 0}<span class="ghost-hand" aria-hidden="true"
                  >↔</span
                >{/if}
            </div>
            <div class="decisions">
              {#each ['left', 'right'] as side}
                {@const s = side as 'left' | 'right'}
                <button
                  data-choice={s}
                  class:previewing={previewSide === s}
                  onpointerenter={() => (hoverSide = s)}
                  onpointerleave={() => (hoverSide = null)}
                  onpointerdown={() => {
                    dismissHint();
                    hoverSide = s;
                  }}
                  onpointercancel={() => (hoverSide = null)}
                  onfocus={() => (hoverSide = s)}
                  onblur={() => (hoverSide = null)}
                  onclick={() => decide(s)}
                >
                  <div class="choice-top">
                    <b>{s === 'left' ? '←' : '→'}</b><span>{card[s].text}</span>
                  </div>
                  <small aria-label="Resource changes"
                    >{#each choiceDelta(run, card[s], card) as n, i}
                      {#if n !== 0}<i class:negative={n < 0}
                          ><img src={sigil(i)} alt={AXES[i]} />{n > 0 ? '+' : ''}{n}</i
                        >{/if}
                    {/each}</small
                  >
                </button>
              {/each}
            </div>
          </section>
          {#if run.choices === 0}<p class="court-news">
              Choose a decree. A power reaching 0 or 100 ends your reign.
            </p>{/if}
          {#if run.announcements.length && run.choices > 0}<p class="court-news" role="status">
              {run.announcements[0]}
            </p>{/if}
          <aside class="ledger" class:open={ledgerOpen}>
            <button
              class="ledger-toggle"
              aria-expanded={ledgerOpen}
              onclick={() => (ledgerOpen = !ledgerOpen)}
              >Promises &amp; accounts <span
                >{run.queue.length} pending {ledgerOpen ? '−' : '+'}</span
              ></button
            >
            <div class="ledger-content">
              <h2>Court ledger</h2>
              <div class="trait">
                <Seal id={run.trait} />
                <div>
                  <span class="eyebrow">Ruler’s trait</span><strong
                    >{TRAITS.find((t) => t.id === run?.trait)?.name}</strong
                  >
                </div>
                {#if streak >= 2}<small>Balance ×{streak}</small>{/if}
              </div>
              <p class="trait-note">{TRAITS.find((t) => t.id === run?.trait)?.description}</p>
              {#if run.announcements.length}<p class="dispatch" role="status">
                  {run.announcements[0]}
                </p>{/if}
              {#if run.queue.length}<h3>Promises due</h3>
                {#each run.queue as q}<p class="ribbon">
                    <Seal id={q.source} /><span><b>Year {q.year}</b>{q.text}</span>
                  </p>{/each}{/if}
              {#if run.history.length}<h3>Recent decrees</h3>
                <ol class="history">
                  {#each run.history.slice(-3).reverse() as entry}<li>
                      <small>Year {entry.year}</small><span>{entry.text}</span>
                    </li>{/each}
                </ol>{/if}
              <h3>Annual accounts</h3>
              <div class="accounts">
                {#each AXES as name, i}<span>{name}<b>{['−1', '−0.8', '−0.8', '+1.2'][i]}</b></span
                  >{/each}
              </div>
              <p class="footnote">
                {run.flags.length} recorded decisions · {run.fulfilled} consequences settled
              </p>
            </div>
          </aside>
          {#if changedSide}<span class="sr-only" aria-live="polite"
              >Decree entered. Year {run.year}. {run.announcements.join(' ')}</span
            >{/if}
        {:else}
          <section class="verdict" class:is-dead={run.status === 'dead'} data-testid="result">
            <span class="eyebrow">
              {run.status === 'won'
                ? 'A LEGACY WRITTEN'
                : run.status === 'era'
                  ? 'AN ERA SETTLED'
                  : 'THE CROWN FALLS'}
            </span>
            <div class="verdict-art">
              <img class="result-landscape" src={`./court/court-${run.era}.webp`} alt="" />
              {#if run.ending}
                {@const idx =
                  8 +
                  Math.max(
                    0,
                    ENDINGS.findIndex((e) => e.id === run?.ending),
                  )}
                <i
                  class="impression"
                  style={`--x:${((idx % 10) * 100) / 9}%;--y:${Math.floor(idx / 10) * 25}%`}
                ></i>
              {:else}<img
                  class="result-monogram"
                  src={`./court/initial-${run.era}.svg`}
                  alt=""
                />{/if}
            </div>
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
              {run.choices} decisions · {run.fulfilled} promises returned · {run.deaths} fallen rulers{bestStreak >=
              2
                ? ` · ${bestStreak}× equilibrium`
                : ''}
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
    </div>
  {:else if screen === 'pause'}
    <section class="paper pause">
      <span class="eyebrow">THE COURT ADJOURNS</span>
      <h2>A moment<br />of silence.</h2>
      <p>Your promises will wait.</p>
      {#if run}<img class="pause-scene" src={`./court/court-${run.era}.webp`} alt="" />{/if}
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
          <Seal id={e.id} size={40} /><strong>{e.name}</strong>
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
        120 authored petitions across six eras, hand-drawn court portraits, and six original chamber
        arrangements. Built with Svelte.
      </p>
      <p>No advertising, purchases, accounts or network requirement after installation.</p>
      <button class="primary" data-testid="back" onclick={() => go('menu')}>Back</button>
    </section>
  {/if}
</main>
