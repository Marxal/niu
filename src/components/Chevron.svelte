<!-- "This opens something" — or, with `back`, "this goes back". -->
<script lang="ts">
  let { back = false }: { back?: boolean } = $props()
</script>

<svg
  width="18"
  height="18"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={back ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
</svg>

<style>
  svg {
    flex: none;
    color: var(--color-text-faint);
  }
</style>
