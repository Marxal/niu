<!--
  A row in Settings that opens a page: a name, what it is set to now, and a
  chevron. The second line is the point — most visits to Settings are to check
  something, and this answers without going in.

  A real link, so Android's back button comes back out of the page.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import Chevron from './Chevron.svelte'

  let {
    href,
    title,
    detail = null,
    lead,
  }: {
    href: string
    title: string
    detail?: string | null
    /** An icon or a face, before the words. */
    lead?: Snippet
  } = $props()
</script>

<a class="row" {href}>
  {#if lead}<span class="lead">{@render lead()}</span>{/if}
  <span class="text">
    <span class="title">{title}</span>
    {#if detail}<span class="detail">{detail}</span>{/if}
  </span>
  <Chevron />
</a>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--nav-height);
    padding: var(--space-2) var(--space-4);
    color: var(--color-text);
    text-decoration: none;
  }

  .row:active {
    background: var(--color-surface-sunken);
  }

  .lead {
    flex: none;
    display: flex;
    color: var(--color-text-muted);
  }

  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .title {
    font-weight: var(--weight-medium);
  }

  .detail {
    overflow: hidden;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
