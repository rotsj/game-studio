<script lang="ts">
  import type { State, Pot } from '../sim/rules';
  import { pieceName, bandName, workshopAsset, type Receipt } from './catalog';
  import Icon from './Icon.svelte';
  import Vessel from './Vessel.svelte';
  export let state: State;
  export let displayHeat: number;
  export let selected: Pot[];
  export let receipt: Receipt | null;
  export let previewing = false;
  export let firing = false;
  export let refused = false;
  $: previewingBatch = selected.length > 0;
  $: showFiring = firing && !previewingBatch;
</script>

<div class="observation">
  <div class="scene-wrap">
    <div
      class="studio-scene"
      data-testid="kiln"
      style:--studio={'url("' +
        workshopAsset('studio-' + Math.floor(state.stage / 4) + '.avif') +
        '")'}
    >
      <img
        class="cutting"
        src={'./workshop/cuttings-' + (state.stage % 4) + '.svg'}
        alt=""
      />
      <div
        class="kiln-pots"
        class:trio={selected.length === 3 ||
          (!selected.length && receipt?.entries.length === 3)}
      >
        {#if previewingBatch}
          {#each selected as pot (pot.id)}<div class="loaded-pot">
              <Vessel stage={state.stage} {pot} />
            </div>{/each}
        {:else if receipt && state.last}
          {#key state.turn}{#each receipt.entries as e (e.pot.id)}<div
                class="settled-pot"
              >
                <Vessel
                  stage={state.stage}
                  pot={e.pot}
                  finish={e.finish}
                  transforming={showFiring}
                />
              </div>{/each}{/key}
        {:else}
          <div class="empty-plate">
            <Icon name="shelf" /><span>Shelf empty</span>
          </div>
        {/if}
      </div>
      {#key state.turn}{#if showFiring}<div
            class="door-cycle"
            aria-hidden="true"
          ></div>
          <div class="kiln-bloom" aria-hidden="true"></div>{/if}{/key}
      <img class="door-lip" src="./workshop/door-open.svg" alt="" />
      <div class="embers" aria-hidden="true"></div>
      {#if state.chain > 0}<span class="chain-badge" data-testid="combo">
          <Icon name="seal" /> Perfect ×{state.chain}
        </span>{/if}
    </div>
    <div class="gauge" class:previewing>
      <svg class="dial" viewBox="0 0 54 46" aria-hidden="true">
        <path
          d="M3 40a24 24 0 1 1 48 0Z"
          fill="#eadfc5"
          stroke="#354d44"
          stroke-width="2"
        />
        {#each Array(10) as _, n}<path
            d="M27 8v4"
            stroke="#324940"
            stroke-width="1.7"
            transform={'rotate(' + (-116 + (n * 232) / 9) + ' 27 30)'}
          />{/each}
        <g
          style:transform={'rotate(' +
            (-116 + (displayHeat * 232) / 9) +
            'deg)'}
        >
          <path d="m25 31 2-17 2 17Z" fill="#a33b27" />
        </g><circle cx="27" cy="30" r="3" fill="#374c43" />
      </svg>
      <span class="heat-text">
        <small>{previewing ? 'Heat preview' : 'Kiln heat'}</small><b>
          <span data-testid="heat">{displayHeat}</span>
          <em>{bandName(displayHeat)}</em>
        </b>
      </span>
      <div class="heat-rail" aria-label={'Heat ' + displayHeat + ' of 9'}>
        {#each Array(10) as _, n}<span
            class:active={n === displayHeat}
            class:target={selected.some((p) => p.heat === n)}
          >
            {n}
          </span>{/each}
      </div>
    </div>
  </div>
  <div
    class="slip"
    class:danger={receipt?.entries.some((e) => e.finish === 'cracked')}
    aria-live="polite"
  >
    <div class="slip-head">
      <Icon name="ledger" /><b>
        {previewingBatch
          ? 'Batch forecast'
          : state.last
            ? 'Firing receipt'
            : 'Firing ledger'}
      </b>
      {#if receipt}<strong>+{receipt.total}</strong>{/if}
    </div>
    {#if refused}<p class="receipt-help">
        Batch full. Remove one piece to make space.
      </p>
    {:else if receipt}
      <div class="receipt-lines">
        {#each receipt.entries as entry}<span class={entry.finish}>
            <Icon name={entry.finish} />{pieceName(entry.pot)}
            <b>
              {entry.finish === 'cracked'
                ? 'Crack'
                : entry.finish === 'exact'
                  ? 'Exact'
                  : 'Near'} +{entry.points}
            </b>
          </span>{/each}
      </div>
      {#if receipt.synergy || receipt.chain}<p class="extras">
          {#if receipt.synergy}<span>
              <Icon name="synergy" />Glaze match +{receipt.synergy}
            </span>{/if}
          {#if receipt.chain}<span>Chain +{receipt.chain}</span>{/if}
        </p>{/if}
    {:else if state.last}<p class="receipt-help">
        {state.last.label} · +{state.last.points} renown
      </p>
    {:else}<p class="receipt-help">
        Choose up to three vessels. Match their heat for an exact firing.
      </p>{/if}
    <div class="firing-scale">
      {#if receipt}<div class="ticket-stamp">
          <Icon
            name={receipt.entries.some((e) => e.finish === 'cracked')
              ? 'cracked'
              : receipt.synergy
                ? 'synergy'
                : receipt.entries.every((e) => e.finish === 'exact')
                  ? 'exact'
                  : 'near'}
          />{receipt.label}
        </div>{/if}
      <small>Firing scale</small><span>
        <Icon name="exact" /> Match <b>+3</b>
      </span><span><Icon name="near" /> One away <b>+2</b></span><span>
        <Icon name="cracked" /> Two or more <b>Crack</b>
      </span>
    </div>
  </div>
</div>
