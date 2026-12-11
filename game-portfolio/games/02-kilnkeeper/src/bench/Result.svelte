<script lang="ts">
  import { stages, type State } from '../sim/rules';
  import { type Receipt } from './catalog';
  import Vessel from './Vessel.svelte';
  import Icon from './Icon.svelte';
  export let state: State;
  export let receipt: Receipt | null;
  export let marks: number;
  export let record: boolean;
  export let chapter: boolean;
  export let start: (stage: number) => void;
  export let menu: () => void;
  $: stage = stages[state.stage];
  $: lastPot =
    receipt?.entries.find((e) => e.finish === 'cracked') ?? receipt?.entries[0];
</script>

<div class="result" class:won={state.status === 'won'} data-testid="result">
  <p class="eyebrow">
    <Icon name="ledger" /> Commission {String(state.stage + 1).padStart(2, '0')} ·
    {stage.name}
  </p>
  <div class="result-print">
    <div class="result-vessel">
      <Vessel
        stage={state.stage}
        pot={lastPot?.pot ?? stage.pots[0]}
        finish={lastPot?.finish ?? 'raw'}
      />
    </div>
    <span class="seal-stamp" class:record>
      <Icon name={state.status === 'won' ? 'seal' : 'cracked'} />
    </span>
  </div>
  <h2>
    {state.status === 'won'
      ? state.stage === 11
        ? 'A kilnkeeper’s mark.'
        : 'Beautifully fired.'
      : 'Commission missed.'}
  </h2>
  {#if state.status === 'won'}
    <div class="earned-marks" aria-label={marks + ' of 3 marks'}>
      {#each [1, 2, 3] as n}<span class:earned={n <= marks}>
          <Icon name="seal" />
        </span>{/each}
    </div>
    <p>{state.moves} spare actions · +{state.bonus} finishing bonus</p>
    {#if chapter || record}<p class="award-note" class:chapter>
        {chapter ? 'Next chapter unlocked' : 'New maker’s mark'}
      </p>{/if}
  {:else}
    <p class="near-miss">
      <strong>{stage.goal - state.score}</strong> renown short.
    </p>
    <p>
      {state.remaining.length === 0
        ? 'The shelf is empty.'
        : 'All actions spent.'}
      {state.cracked.length ? state.cracked.length + ' cracked.' : ''}
    </p>
  {/if}
  {#if receipt}<p class="last-batch">
      {receipt.label} · +{receipt.total} renown
    </p>{/if}
  <div class="result-score">
    <span>Commission renown</span><strong>{state.score} / {stage.goal}</strong>
  </div>
  {#if state.status === 'won' && state.stage < stages.length - 1}
    <button
      class="primary"
      data-testid="next-stage"
      on:click={() => start(state.stage + 1)}
    >
      Next commission <Icon name="arrow" />
    </button>
  {:else}<button
      class="primary"
      data-testid="restart"
      on:click={() => start(state.stage)}
    >
      Fire again <Icon name="retry" />
    </button>{/if}
  {#if state.status === 'won'}<button
      class="text-button"
      data-testid="replay"
      on:click={() => start(state.stage)}
    >
      Perfect this commission
    </button>{/if}
  <button class="text-button" on:click={menu}>Workshop door</button>
</div>
