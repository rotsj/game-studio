<script lang="ts">
  import { onMount } from 'svelte';
  import { ARCS, CHARACTERS, ERAS, TRAITS, ENDINGS } from './content';
  import {
    AXES,
    choose,
    chooseLegacy,
    eligibleEndings,
    currentCard,
    newReign,
    nextEra,
    successor,
    record,
    freshDynasty,
    validDynasty,
    validReign,
    choiceDelta,
    type Mode,
    type Reign,
  } from './rules';
  import { crown, portrait } from './art';
  import { defaultAudio, readStored, writeStored, Sound, type AudioSettings } from './platform';
  type Save = {
    version: 1;
    run: Reign | null;
    dynasty: ReturnType<typeof freshDynasty>;
    tutorial: boolean;
  };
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
      () => ({ version: 1, run: null, dynasty: freshDynasty(), tutorial: false }),
      valid,
    ),
  );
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
    lesson = $state(false),
    selectedTrait = $state('listener'),
    drag = $state(0),
    pointerX = 0;
  let run = $derived(save.run),
    card = $derived(run ? currentCard(run) : null),
    speaker = $derived(CHARACTERS.find((c) => c.id === card?.character) ?? CHARACTERS[0]);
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
    save.run = newReign(seed, mode, selectedTrait, era);
    persist();
    go(save.tutorial ? 'game' : 'tutorial');
  }
  function decide(side: 'left' | 'right') {
    if (!run || run.status !== 'court') return;
    sound.unlock();
    choose(run, side);
    record(save.dynasty, run);
    persist();
    drag = 0;
    sound.tone(side === 'left' ? 196 : 164.81, 0.2);
  }
  function advance() {
    if (!run) return;
    if (run.status === 'dead') successor(run, selectedTrait);
    else nextEra(run, selectedTrait);
    persist();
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
    go('game');
  }
  function beginLesson() {
    save.tutorial = true;
    persist();
    go('game');
  }
  function onDown(e: PointerEvent) {
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    pointerX = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onMove(e: PointerEvent) {
    if (
      e.buttons ||
      (e.pointerType === 'touch' && (e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId))
    )
      drag = Math.max(-100, Math.min(100, e.clientX - pointerX));
  }
  function onUp() {
    if (Math.abs(drag) > 65) decide(drag < 0 ? 'left' : 'right');
    drag = 0;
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
        Answer requests as ruler of a kingdom. Balance money, public support and rival groups to
        keep your dynasty alive.
      </p>
      <div class="menu-actions">
        {#if run}<button class="primary" data-testid="continue" onclick={resume}>
            Continue the dynasty <small>Year {run.year} · {ERAS[run.era].name}</small>
          </button>{/if}<button class:primary={!run} data-testid="new-game" onclick={() => start()}>
          Start ruling <span>↗</span>
        </button>
        <div class="duo">
          <button onclick={() => start('daily')}>Today’s throne</button><button
            onclick={() => start('endless')}
          >
            Unending dynasty
          </button>
        </div>
        <button onclick={() => go('chronicle')}>
          The royal chronicle <small>{save.dynasty.endings.length}/16 legacies</small>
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
      <p class="footer">120 petitions · 6 eras · no purchases</p>
    </section>
  {:else if screen === 'tutorial'}
    <section class="paper">
      <div class="eyebrow">BEFORE THE FIRST PETITION</div>
      <h2>Keep four powers<br />in balance.</h2>
      <p>
        Rites, people, guard and treasury must stay above 0 and below 100. Too little loyalty ends a
        reign. Too much power can do the same.
      </p>
      <div class="lesson-meter"><span style={`width:${lesson ? 62 : 50}%`}></span></div>
      <p>Mara asks for clean wells. Funding them raises the people’s trust and spends coin.</p>
      <button
        data-action="lesson"
        onclick={() => {
          lesson = true;
          sound.unlock();
          sound.tone(220);
        }}
      >
        Practice: fund the wells
      </button>{#if lesson}<p class="receipt">
          People +12 · Treasury −8. A promise can also return years later.
        </p>{/if}
      <p>
        Swipe a portrait left or right, or use its two decisions. The dots preview which powers
        change. An heir inherits your promises and relationships.
      </p>
      <button class="primary" data-testid="tutorial-start" disabled={!lesson} onclick={beginLesson}>
        Open the court
      </button>
    </section>
  {:else if screen === 'game' && run && card}
    <header class="court-header">
      <div>
        <span class="eyebrow">{ERAS[run.era].name}</span><strong>
          YEAR {run.year} <small>REIGN {run.ruler}</small>
        </strong>
      </div>
      <button aria-label="Pause" data-testid="pause" onclick={() => go('pause')}>Ⅱ</button>
    </header>
    <section class="powers" aria-label="Four powers">
      {#each AXES as name, i}<div class:danger={run.resources[i] < 18 || run.resources[i] > 82}>
          <span class="sigil">{['✦', '♟', '⚑', '◆'][i]}</span><strong>
            {Math.round(run.resources[i])}
          </strong>
          <div class="power-track">
            <i style={`width:${Math.max(0, Math.min(100, run.resources[i]))}%`}></i>
          </div>
          <small>{name}</small>
        </div>{/each}
    </section>
    <div data-testid="game-board" class="court">
      {#if run.status === 'court'}
        <div class="arc-label">
          {ARCS.find((a) => a.id === card.arc)?.title} <span>{card.step}/10</span>
        </div>
        <article
          class="petition"
          style={`--tilt:${drag / 15}deg;--shift:${drag * 0.4}px`}
          onpointerdown={onDown}
          onpointermove={onMove}
          onpointerup={onUp}
          onpointercancel={() => (drag = 0)}
          role="group"
          aria-label="Petition; swipe left or right"
        >
          <div class="portrait">
            {@html portrait(speaker.id)}
            <div class="speaker"><strong>{speaker.name}</strong><span>{speaker.role}</span></div>
          </div>
          <p class="dialogue">{card.text}</p>
        </article>
        <div class="decisions">
          {#each ['left', 'right'] as side}<button
              data-choice={side}
              onclick={() => decide(side as 'left' | 'right')}
            >
              <span class="decision-arrow">{side === 'left' ? '←' : '→'}</span><span>
                {card[side as 'left' | 'right'].text}
              </span><small aria-label="Resource changes">
                {#each choiceDelta(run, card[side as 'left' | 'right']) as n, i}{#if n !== 0}<i
                      class:negative={n < 0}
                    >
                      {['✦', '♟', '⚑', '◆'][i]}
                      {n > 0 ? '+' : ''}{n}
                    </i>{/if}{/each}
              </small>
            </button>{/each}
        </div>
        {#if run.announcements.length}<aside class="dispatch">{run.announcements[0]}</aside>{/if}
        <details class="ledger">
          <summary>Promises &amp; accounts <span>{run.queue.length} pending</span></summary>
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
        <section class="verdict" data-testid="result">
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
          <p>
            {run.status === 'won'
              ? ENDINGS.find((e) => e.id === run.ending)?.epilogue
              : run.cause ||
                'The next generation inherits your bargains, loyalties and unfinished promises.'}
          </p>
          <p>
            {run.choices} decisions · {run.fulfilled} promises returned · {run.deaths} fallen rulers
          </p>
          {#if run.status !== 'won'}<label for="heir">Choose the next ruler</label><select
              id="heir"
              bind:value={selectedTrait}
            >
              {#each TRAITS.filter((t) => save.dynasty.unlockedTraits.includes(t.id)) as t}<option
                  value={t.id}
                >
                  {t.name} — {t.description}
                </option>{/each}
            </select><button class="primary" data-testid="advance" onclick={advance}>
              {run.status === 'dead' ? 'Crown a successor' : 'Enter the next era'}
            </button>{:else}<label for="legacy">
              Which earned legacy should the city remember?
            </label><select
              id="legacy"
              value={run.ending ?? ''}
              onchange={(e) => {
                chooseLegacy(run!, e.currentTarget.value);
                record(save.dynasty, run!);
                persist();
              }}
            >
              {#each eligibleEndings(run) as id}<option value={id}>
                  {ENDINGS.find((e) => e.id === id)?.name}
                </option>{/each}
            </select><button class="primary" onclick={() => go('chronicle')}>
              Read the royal chronicle
            </button>{/if}<button data-testid="restart" onclick={() => start(run!.mode)}>
            Begin a new dynasty
          </button><button onclick={() => go('menu')}>Return to the city</button>
        </section>
      {/if}
    </div>
  {:else if screen === 'pause'}
    <section class="paper pause">
      <span class="eyebrow">THE COURT ADJOURNS</span>
      <h2>A moment<br />of silence.</h2>
      <p>Your promises will wait.</p>
      <button class="primary" data-testid="resume" onclick={resume}>Return to court</button><button
        data-testid="restart"
        onclick={() => start(run?.mode ?? 'campaign')}
      >
        Begin a new dynasty
      </button><button data-testid="settings" onclick={settings}>Settings</button><button
        onclick={() => go('menu')}
      >
        City gates
      </button>
    </section>
  {:else if screen === 'settings'}
    <section class="paper">
      <span class="eyebrow">ROYAL PREFERENCES</span>
      <h2>Set the room.</h2>
      <label class="toggle">
        <span>Chamber music</span><input
          type="checkbox"
          data-testid="music"
          bind:checked={audio.music}
          onchange={setAudio}
        />
      </label><label class="toggle">
        <span>Decision sounds</span><input
          type="checkbox"
          data-testid="sfx"
          bind:checked={audio.sfx}
          onchange={setAudio}
        />
      </label><label class="toggle">
        <span>Reduced motion</span><input
          type="checkbox"
          bind:checked={audio.reducedMotion}
          onchange={setAudio}
        />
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
      {#each ERAS as era, i}<button
          disabled={i > save.dynasty.unlockedEra}
          onclick={() => start('campaign', i)}
        >
          {i + 1}. {era.name} <span>{i > save.dynasty.unlockedEra ? 'Locked' : '↗'}</span>
        </button>{/each}
      <h3>Sixteen legacies</h3>
      {#each ENDINGS as e}<article class="ending">
          <strong>{save.dynasty.endings.includes(e.id) ? '✦' : '◇'} {e.name}</strong>
          <p>{save.dynasty.endings.includes(e.id) ? e.epilogue : e.requirement}</p>
        </article>{/each}
      <h3>Recent reigns</h3>
      {#each [...save.dynasty.chronicle].reverse().slice(0, 12) as entry}<p>
          Year {entry.year} · Ruler {entry.ruler}: {entry.cause}
        </p>{/each}<button data-testid="back" onclick={() => go('menu')}>Back to the city</button>
    </section>
  {:else if screen === 'credits'}
    <section class="paper">
      <span class="eyebrow">THE SCRIBES</span>
      <h2>Crown &amp;<br />Consequence</h2>
      <p>
        An original portrait chronicle inspired by the readable silhouettes and ochre, parchment and
        dark brown palette of Reigns.
      </p>
      <p>
        120 authored petitions, twelve returning characters, twelve civic arcs and sixteen endings.
        Original vector portraits, city silhouettes and synthesized chamber tones. Built with
        Svelte.
      </p>
      <p>No advertising, purchases, accounts or network requirement after installation.</p>
      <button class="primary" data-testid="back" onclick={() => go('menu')}>Back</button>
    </section>
  {/if}
</main>
