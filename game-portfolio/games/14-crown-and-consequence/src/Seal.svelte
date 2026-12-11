<script lang="ts">
  let { id, size = 32 }: { id: string; size?: number } = $props();
</script>

<svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32"
  ><use href={`./court/ledger.svg#${id}`}></use></svg
>
