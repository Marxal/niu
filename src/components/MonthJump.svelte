<!--
  Twelve months and a year, for getting to next July without seven swipes.

  Opens under the month's name when you tap it, in the flow of the page rather
  than as another sheet: it is a longer version of the heading, and it goes away
  as soon as it has been used.
-->
<script lang="ts">
  import { monthKey, shortMonth } from '../lib/dates'
  import { strings } from '../lib/strings'

  let {
    month,
    today,
    onpick,
  }: {
    /** 'YYYY-MM', the month on show. */
    month: string
    today: string
    onpick: (month: string) => void
  } = $props()

  // Follows its own arrows once open, so it only starts from the month on show.
  // svelte-ignore state_referenced_locally
  let year = $state(Number(month.slice(0, 4)))

  let months = $derived(
    Array.from({ length: 12 }, (_, i) => `${year}-${`${i + 1}`.padStart(2, '0')}`),
  )
</script>

<div class="jump" role="group" aria-label={strings.calendar.pickMonth}>
  <div class="year">
    <button class="arrow" aria-label={strings.calendar.previousYear} onclick={() => (year -= 1)}>‹</button>
    <span>{year}</span>
    <button class="arrow" aria-label={strings.calendar.nextYear} onclick={() => (year += 1)}>›</button>
  </div>
  <div class="months">
    {#each months as one (one)}
      <button
        class="month"
        class:on={one === month}
        class:this={one === monthKey(today)}
        aria-pressed={one === month}
        onclick={() => onpick(one)}>{shortMonth(one)}</button
      >
    {/each}
  </div>
</div>

<style>
  .jump {
    margin: 0 var(--space-3);
    padding: var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    box-shadow: var(--shadow-1);
  }

  .year {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: var(--weight-bold);
    font-variant-numeric: tabular-nums;
  }

  .arrow {
    width: var(--tap-min);
    height: var(--tap-min);
    font-size: var(--text-xl);
    color: var(--color-text-muted);
  }

  .months {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1);
  }

  .month {
    min-height: var(--tap-min);
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .this {
    color: var(--color-tab-calendar);
    font-weight: var(--weight-bold);
  }

  .on {
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
  }

  button:active {
    transform: scale(0.96);
  }
</style>
