<script lang="ts">
  import type { Pot } from '../sim/rules';
  import { bodyFor, workshopAsset, type Finish } from './catalog';
  export let stage: number;
  export let pot: Pot;
  export let finish: Finish = 'raw';
  export let transforming = false;
  $: body = bodyFor(stage, pot);
  $: asset = workshopAsset(body.form + '-' + pot.glaze);
  $: frame = ['raw', 'exact', 'near', 'cracked', 'finished'].indexOf(finish);
</script>

<span
  aria-hidden="true"
  class="vessel"
  class:transforming
  class:exact={finish === 'exact'}
  class:split={finish === 'cracked'}
  style:--plate={'url("' + asset + '.webp")'}
  style:--fallback={'url("' + asset + '.png")'}
  style:--frame={frame * 10 + '%'}
  style:--row={(body.row * 100) / 3 + '%'}
></span>
