<!--
  Pick one of a few: a title, an optional line under it, and the choices side by
  side. Settings had this written out by hand six times before round 24.

  Generic over the value's type, so `onpick` hands back a ThemeChoice or a
  SortMode rather than a bare string.
-->
<script lang="ts" generics="T extends string">
  let {
    title,
    hint = null,
    options,
    value,
    columns = options.length,
    onpick,
  }: {
    title: string
    hint?: string | null
    options: readonly { id: T; label: string }[]
    value: T
    /** Four long labels don't fit on one line at 412px; two by two does. */
    columns?: number
    onpick: (id: T) => void
  } = $props()
</script>

<div class="field">
  <h3>{title}</h3>
  {#if hint}<p>{hint}</p>{/if}
  <div class="segmented" role="group" aria-label={title} style="--columns: {columns}">
    {#each options as option (option.id)}
      <button
        class="segment"
        class:on={value === option.id}
        aria-pressed={value === option.id}
        onclick={() => onpick(option.id)}
      >
        {option.label}
      </button>
    {/each}
  </div>
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  h3 {
    font-size: var(--text-base);
    font-weight: var(--weight-medium);
  }

  p {
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(var(--columns), 1fr);
    gap: var(--space-1);
    margin-top: var(--space-2);
    padding: var(--space-1);
    /* Not a pill: two rows of choices in a pill-shaped box clip at the corners. */
    border-radius: var(--radius-lg);
    background: var(--color-surface-sunken);
  }

  .segment {
    min-height: var(--tap-min);
    border-radius: var(--radius-full);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    transition:
      background var(--dur-fast) var(--ease),
      color var(--dur-fast) var(--ease);
  }

  .segment.on {
    background: var(--color-accent);
    color: var(--color-accent-ink);
  }
</style>
