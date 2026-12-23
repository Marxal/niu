<!--
  A week, as seven days stacked down the screen.

  The obvious shape — seven columns and a clock down the side, the way Google
  draws it on a laptop — does not survive a 412px screen: a column is 55px, so
  every event becomes a coloured smudge you have to tap to read. The meal
  planner's week settled on the same stack for the same reason.

  What the week is *for*, and the month is not: seeing Thursday and Saturday at
  once without tapping either. So an empty day still appears, because an empty
  Wednesday is information — but as **one line**, not a heading with a box under
  it. A quiet week now fits on one screen instead of two.

  The week you are in starts at today (round 11.1). Towards its end that leaves
  very little: on a Sunday it was a single day. So the days that follow are one
  tap away at the bottom, where you run out.
-->
<script lang="ts">
  import type { CalendarEvent } from '../lib/calendar'
  import { eventsOn } from '../lib/calendar'
  import { dayName, shortDate, weekDaysFrom } from '../lib/dates'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import EventRow from './EventRow.svelte'

  let {
    weekStart,
    today,
    events,
    unsyncedIds,
    onopen,
    ontoggleDone,
    onadd,
    onnext,
  }: {
    /** The Monday. */
    weekStart: string
    today: string
    events: readonly CalendarEvent[]
    unsyncedIds: Set<string>
    onopen: (event: CalendarEvent) => void
    ontoggleDone: (event: CalendarEvent) => void
    onadd: (day: string) => void
    onnext: () => void
  } = $props()

  let days = $derived(weekDaysFrom(weekStart, today))
</script>

<div class="week">
  {#each days as day (day)}
    {@const onThisDay = eventsOn(events, day)}
    <section class="day" class:today={day === today}>
      <!-- The whole heading adds to that day. The fastest way to put something
           on Thursday is to tap Thursday. -->
      <button
        class="head"
        aria-label={strings.calendar.addOnDay(`${dayName(day, today)} ${shortDate(day)}`)}
        onclick={() => onadd(day)}
      >
        <span class="name">{dayName(day, today)}</span>
        <span class="date">{shortDate(day)}</span>
        {#if onThisDay.length === 0}<span class="none">{strings.calendar.nothingOn}</span>{/if}
        <span class="plus"><CalIcon name="plus" /></span>
      </button>

      {#each onThisDay as event (event.id)}
        <EventRow
          {event}
          {day}
          unsynced={unsyncedIds.has(event.id)}
          onopen={() => onopen(event)}
          ontoggleDone={() => ontoggleDone(event)}
        />
      {/each}
    </section>
  {/each}

  <button class="next" onclick={onnext}>{strings.calendar.nextWeek} ›</button>
</div>

<style>
  .week {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: 0 var(--space-3);
  }

  .day {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    text-align: left;
  }

  .name {
    font-weight: var(--weight-bold);
  }

  .today .name {
    color: var(--color-tab-calendar);
  }

  .date,
  .none {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .none {
    margin-left: auto;
    color: var(--color-text-faint);
  }

  .plus {
    display: grid;
    margin-left: auto;
    color: var(--color-text-muted);
  }

  .none + .plus {
    margin-left: 0;
  }

  .next {
    align-self: center;
    min-height: var(--tap-min);
    padding: 0 var(--space-5);
    color: var(--color-tab-calendar);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  button:active {
    opacity: 0.7;
  }
</style>
