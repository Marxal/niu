<!--
  A heading over a card, with a hairline between whatever is put inside. Every
  group in Settings is one of these, which is what makes its pages look like one
  place. Each direct child becomes a padded row of its own; `flush` leaves the
  padding to the children, for rows that are tappable from edge to edge.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    title = null,
    hint = null,
    flush = false,
    children,
  }: {
    title?: string | null
    hint?: string | null
    flush?: boolean
    children: Snippet
  } = $props()
</script>

<section>
  {#if title}<h2>{title}</h2>{/if}
  {#if hint}<p class="hint">{hint}</p>{/if}
  <div class="card" class:flush>{@render children()}</div>
</section>

<style>
  h2 {
    padding-inline: var(--space-1);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    color: var(--color-text-muted);
  }

  .hint {
    padding-inline: var(--space-1);
    margin-top: var(--space-1);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  .card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    overflow: hidden;
  }

  h2 ~ .card {
    margin-top: var(--space-2);
  }

  .card > :global(* + *) {
    border-top: 1px solid var(--color-border);
  }

  .card:not(.flush) > :global(*) {
    padding: var(--space-4);
  }
</style>
