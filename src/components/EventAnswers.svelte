<!--
  Who has said what to "can you make this?", one pill each.

  Shown when reading an event and when changing one, so it lives on its own.
-->
<script lang="ts">
  import type { Confirmation } from '../lib/calendar'
  import { personByUserId, personName } from '../lib/people.svelte'

  let { confirmations }: { confirmations: readonly Confirmation[] } = $props()
</script>

<p class="answers">
  {#each confirmations as one (one.userId)}
    <span class="answer" class:yes={one.answer === 'yes'} class:no={one.answer === 'no'}>
      {one.answer === 'yes' ? '✓' : one.answer === 'no' ? '✕' : '…'}
      {personName(personByUserId(one.userId))}
    </span>
  {/each}
</p>

<style>
  .answers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .answer {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-3);
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .yes {
    color: var(--color-success);
  }

  .no {
    color: var(--color-danger);
  }
</style>
