<!--
  "Milk added  − 1 +  Undo" — what appears above the field after adding.

  Three problems, one bar:

   - Adding was silent. From a category near the bottom of the page, the tile
     simply vanished; the list it went to was off the top of the screen.
   - "How many" was only reachable by holding a tile down, which nobody finds
     by accident. The moment after adding is when you know you want two.
   - A wrong tap had to be hunted down in the list to be put right.

  It never asks for anything. Ignore it and it goes, which keeps NIU.md §4.1's
  rule intact: quantity is an optional edit afterwards, not a step in adding.

  Also shown for something that was *already* on the list, without Undo — it
  wasn't this tap that put it there, so taking it off isn't undoing anything.
-->
<script lang="ts">
  import type { DisplayItem } from '../lib/list-view'
  import { strings } from '../lib/strings'

  let {
    row,
    fresh,
    onQuantity,
    onUndo,
    onDone,
  }: {
    row: DisplayItem
    /** False when it was on the list already. */
    fresh: boolean
    onQuantity: (quantity: number | null) => void
    onUndo: () => void
    onDone: () => void
  } = $props()

  /** Longer than a Flash: there is something to do here, not just to read. */
  const SHOW_MS = 5000
  const MAX = 99

  let count = $derived(row.quantity ?? 1)

  $effect(() => {
    // Reading the count restarts the clock on every tap of the stepper.
    void count
    const timer = setTimeout(onDone, SHOW_MS)
    return () => clearTimeout(timer)
  })

  function step(by: number) {
    const next = Math.min(MAX, Math.max(1, count + by))
    onQuantity(next === 1 ? null : next)
  }
</script>

<div class="bar">
  <span class="text" role="status">
    {fresh ? strings.shopping.added(row.name) : strings.shopping.alreadyOnList(row.name)}
  </span>

  <div class="stepper" role="group" aria-label={strings.shopping.quantity}>
    <button onclick={() => step(-1)} disabled={count <= 1} aria-label={strings.shopping.fewer}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
        stroke-linecap="round" aria-hidden="true"><path d="M6 12h12" /></svg>
    </button>
    <span class="count">{count}</span>
    <button onclick={() => step(1)} disabled={count >= MAX} aria-label={strings.shopping.more}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
        stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12" /></svg>
    </button>
  </div>

  {#if fresh}
    <button class="undo" onclick={onUndo}>{strings.shopping.undo}</button>
  {/if}
</div>

<style>
  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    margin: 0 var(--space-4);
    padding: 0 var(--space-2) 0 var(--space-4);
    border: 1px solid var(--color-pick-border);
    border-radius: var(--radius-full);
    background: var(--color-pick-soft);
    color: var(--color-pick);
    box-shadow: var(--shadow-2);
    animation: rise var(--dur-base) var(--ease);
  }

  .text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .text::first-letter {
    text-transform: uppercase;
  }

  .stepper {
    display: flex;
    flex: none;
    align-items: center;
  }

  .stepper button {
    display: grid;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
    border-radius: var(--radius-full);
  }

  .stepper button:disabled {
    opacity: 0.35;
  }

  .stepper button:active:not(:disabled) {
    background: var(--color-pick-border);
  }

  .stepper svg {
    width: 1.25rem;
    height: 1.25rem;
  }

  .count {
    min-width: 1.5rem;
    text-align: center;
    font-weight: var(--weight-bold);
    font-variant-numeric: tabular-nums;
  }

  .undo {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(var(--space-2));
    }
  }
</style>
