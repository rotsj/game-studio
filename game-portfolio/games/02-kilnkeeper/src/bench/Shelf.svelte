<script lang="ts">
  import { stages, type State, type Pot } from '../sim/rules';
  import {
    glazeNames,
    gradeName,
    pieceName,
    firingGrade,
    type Finish,
  } from './catalog';
  import Icon from './Icon.svelte';
  import Vessel from './Vessel.svelte';
  export let state: State;
  export let selected: readonly number[];
  export let heat: number;
  export let grades: Record<number, Finish>;
  export let hint: boolean;
  export let paused: boolean;
  export let tilt: number;
  export let pressed: number | null;
  export let onpress: (event: PointerEvent, pot: Pot) => void;
  export let onleave: (event: PointerEvent) => void;
  export let onpick: (event: MouseEvent, id: number) => void;
</script>

<div class="shelf-heading">
  <h3>Glaze shelf</h3>
  <span>{selected.length} / 3 loaded</span>
</div>
<div class="pottery-shelf" data-testid="pottery-shelf">
  {#each stages[state.stage].pots as pot (pot.id)}
    {@const spent = !state.remaining.includes(pot.id)}
    {@const chosen = selected.includes(pot.id)}
    {@const finish = state.cracked.includes(pot.id)
      ? 'cracked'
      : (grades[pot.id] ?? (spent ? 'finished' : 'raw'))}
    <button
      class="pot-tile"
      class:spent
      class:chosen
      class:hinted={hint && pot.id < 2}
      class:pressed={pressed === pot.id}
      style:--tilt={tilt + 'deg'}
      data-outcome={chosen ? firingGrade(pot, heat) : undefined}
      data-testid={'pot-' + pot.id}
      data-pressed={pressed === pot.id}
      data-glaze={pot.glaze}
      aria-label={pieceName(pot) +
        ', heat ' +
        pot.heat +
        (spent ? ', ' + gradeName[finish] : '')}
      aria-pressed={chosen}
      disabled={spent || state.status !== 'playing' || paused}
      on:pointerdown={(e) => onpress(e, pot)}
      on:pointerleave={onleave}
      on:click={(e) => onpick(e, pot.id)}
    >
      <span class="tile-heat"><Icon name="heat" />{pot.heat}</span>
      {#if chosen || spent}<span class="tile-mark">
          <Icon
            name={chosen
              ? firingGrade(pot, heat)
              : finish === 'cracked'
                ? 'cracked'
                : 'exact'}
          />
        </span>{/if}
      <span class="piece-image">
        <Vessel stage={state.stage} {pot} {finish} />
      </span>
      <span class="pot-label">
        {glazeNames[pot.glaze]}<small>
          {spent ? gradeName[finish] : pot.shape}
        </small>
      </span>
      {#if !spent}<span class="pot-tip" aria-hidden="true">
          {gradeName[firingGrade(pot, heat)]} at {heat}
        </span>{/if}
      {#if hint && pot.id === 0}<span
          class="ghost-gesture"
          data-testid="ghost-gesture"
          aria-hidden="true"
        >
          <Icon name="arrow" />
        </span>{/if}
    </button>
  {/each}
</div>
