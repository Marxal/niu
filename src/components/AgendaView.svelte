<!--
  Everything ahead, one day after another, and a search over the lot.

  The month says *where* things are and the week says *what this week looks
  like*. Neither answers the two questions asked most: "what is coming up?" and
  "when is the dentist again?". This does both.

  Only days with something on them appear, so there is no scrolling past empty
  Tuesdays. Something lasting several days is listed once — see agendaDays.

  The search looks at the title, the place, the note and the names of whoever is
  going, so "Pol" finds Pol's things without a filter anywhere on the screen.
  Results that have already been come after the ones ahead: "when did we last go
  to the dentist" is the same search.
-->
<script lang="ts">
  import type { CalendarEvent } from '../lib/calendar'
  import { dayName, monthKey, monthName, shortDate } from '../lib/dates'
  import { agendaDays, searchEvents } from '../lib/event-lookup'
  import { personById, personName } from '../lib/people.svelte'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import EventRow from './EventRow.svelte'

  let {
    today,
    events,
    unsyncedIds,
    onopen,
    ontoggleDone,
    onsearching,
  }: {
    today: string
    events: readonly CalendarEvent[]
    unsyncedIds: Set<string>
    onopen: (event: CalendarEvent) => void
    ontoggleDone: (event: CalendarEvent) => void
    /** The field has the keyboard up, so the screen can clear out of its way. */
    onsearching: (on: boolean) => void
  } = $props()

  let typed = $state('')
  let searching = $derived(typed.trim() !== '')
  let days = $derived(agendaDays(events, today))
  let found = $derived(
    searchEvents(events, typed, today, (id) => {
      const person = personById(id)
      return person ? personName(person) : ''
    }),
  )

  // Leaving with the keyboard up must not leave the tab bar hidden.
  $effect(() => () => onsearching(false))
</script>

{#snippet row(event: CalendarEvent, day: string | null)}
  <EventRow
    {event}
    {day}
    unsynced={unsyncedIds.has(event.id)}
    onopen={() => onopen(event)}
    ontoggleDone={() => ontoggleDone(event)}
  />
{/snippet}

<div class="agenda">
  <label class="search">
    <CalIcon name="search" />
    <input
      type="text"
      enterkeyhint="search"
      autocomplete="off"
      aria-label={strings.calendar.searchLabel}
      placeholder={strings.calendar.searchPlaceholder}
      bind:value={typed}
      onfocus={() => onsearching(true)}
      onblur={() => onsearching(false)}
      onkeydown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
    {#if typed !== ''}
      <button class="clear" aria-label={strings.calendar.searchClear} onclick={() => (typed = '')}>
        <CalIcon name="close" />
      </button>
    {/if}
  </label>

  {#if searching}
    {#if found.ahead.length + found.behind.length === 0}
      <p class="none">{strings.calendar.searchNone(typed.trim())}</p>
      <p class="hint">{strings.calendar.searchRange}</p>
    {/if}
    {#if found.ahead.length > 0}
      <h2 class="part">{strings.calendar.searchAhead}</h2>
      {#each found.ahead as event (event.id)}{@render row(event, null)}{/each}
    {/if}
    {#if found.behind.length > 0}
      <h2 class="part">{strings.calendar.searchBehind}</h2>
      {#each found.behind as event (event.id)}{@render row(event, null)}{/each}
    {/if}
  {:else}
    {#each days as { day, events: list }, i (day)}
      {@const before = days[i - 1]}
      {#if before !== undefined && monthKey(before.day) !== monthKey(day)}
        <h2 class="month">{monthName(monthKey(day), today)}</h2>
      {/if}
      <section class="day" class:today={day === today}>
        <h3>
          {dayName(day, today)} <span class="date">{shortDate(day)}</span>
        </h3>
        {#each list as event (event.id)}{@render row(event, day)}{/each}
      </section>
    {:else}
      <p class="none">{strings.calendar.nothingYet}</p>
    {/each}
  {/if}
</div>

<style>
  .agenda {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: 0 var(--space-3);
  }

  .search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    padding-left: var(--space-4);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    background: var(--color-surface);
    color: var(--color-text-muted);
  }

  .search:focus-within {
    border-color: var(--color-tab-calendar);
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: var(--tap-min);
    border: none;
    outline: none;
    background: none;
    color: var(--color-text);
    font-family: inherit;
    /* 16px, or the phone zooms the page on focus. */
    font-size: var(--text-base);
  }

  input::placeholder {
    color: var(--color-text-faint);
  }

  .clear {
    display: grid;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
  }

  .day {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  h3 {
    padding-top: var(--space-3);
    font-size: var(--text-base);
    font-weight: var(--weight-bold);
  }

  .today h3 {
    color: var(--color-tab-calendar);
  }

  .date {
    font-size: var(--text-sm);
    font-weight: var(--weight-regular);
    color: var(--color-text-muted);
  }

  .month {
    padding-top: var(--space-5);
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
  }

  .part {
    padding-top: var(--space-3);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text-muted);
  }

  .none {
    padding-top: var(--space-5);
    text-align: center;
    color: var(--color-text-muted);
  }

  .hint {
    text-align: center;
    font-size: var(--text-sm);
    color: var(--color-text-faint);
  }
</style>
