<!--
  One event or task, as a row in a list.

  ## Time first

  The hour has its own column down the left, so a day reads the way a day goes:
  run your eye down the times, stop at the one you want. Until round 24 the time
  sat mid-sentence after the whole date, and finding "what is at six" meant
  reading every card.

  ## The date is there only when nothing else says it

  Round 13 put the whole date on every card, even under a heading that already
  named the day, because the same card also turns up where there is no heading.
  That is still handled, but by asking: `day` is the day this row is listed
  under. Given one, the row trusts the heading. Given null — search results,
  "Coming up" — it writes its own date.

  It also lets something lasting several days say which one this is: "Day 2 of 6".

  ## The states

    dashed        waiting on somebody's answer. Visible, visibly not settled
    red edge      somebody cannot make it
    a "Now" tag   happening this minute
    faded         over, or ticked off

  A task has its checkbox where the time would be, because ticking it is the
  main thing you do to one.
-->
<script lang="ts">
  import { type CalendarEvent, confirmState, isMultiDay, spanDays } from '../lib/calendar'
  import { clock } from '../lib/clock.svelte'
  import { dateRange, daysBetween, minutesOfDay, shortDate, shortDayName, timeLabel } from '../lib/dates'
  import { tagStyle } from '../lib/dish-tags'
  import { personById, personByUserId, personName } from '../lib/people.svelte'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import PersonAvatar from './PersonAvatar.svelte'

  let {
    event,
    day,
    unsynced = false,
    onopen,
    ontoggleDone,
  }: {
    event: CalendarEvent
    /** The day this is listed under, or null when nothing above says it. */
    day: string | null
    /** Google has not been told about this one yet. */
    unsynced?: boolean
    onopen: () => void
    ontoggleDone: () => void
  } = $props()

  let state = $derived(confirmState(event))
  let done = $derived(event.doneAt !== null)
  let isTask = $derived(event.kind === 'reminder')
  let many = $derived(isMultiDay(event))
  let time = $derived(timeLabel(event.startTime, event.endTime))
  let going = $derived(event.attendees.map(personById).filter((p) => p !== null))

  /** Where in the day we are: only meaningful for something timed, today. */
  let moment = $derived.by((): 'now' | 'over' | null => {
    if (event.endsOn < clock.today) return 'over'
    const start = minutesOfDay(event.startTime)
    if (many || start === null || event.startsOn !== clock.today) return null
    const end = minutesOfDay(event.endTime) ?? start + 60
    if (clock.minutes >= end) return isTask ? null : 'over'
    return clock.minutes >= start && !isTask ? 'now' : null
  })

  /** What the heading above does not say. */
  let date = $derived.by(() => {
    if (many) {
      const range = dateRange(event.startsOn, event.endsOn)
      return time === '' ? range : `${range} · ${time}`
    }
    if (day === null) return `${shortDayName(event.startsOn)} ${shortDate(event.startsOn)}`
    return ''
  })

  /** Named, because "waiting" in a household of three leaves you guessing. */
  let answer = $derived.by(() => {
    if (state === 'settled') return null
    if (state === 'confirmed') return strings.calendar.confirmed
    const which = event.confirmations.filter((c) =>
      state === 'declined' ? c.answer === 'no' : c.answer === null,
    )
    const only = which.length === 1 && which[0] ? personName(personByUserId(which[0].userId)) : null
    if (state === 'declined') {
      return only ? strings.calendar.declinedBy(only) : strings.calendar.declined
    }
    return only ? strings.calendar.waitingOn(only) : strings.calendar.waiting
  })
</script>

<div
  class="row"
  class:waiting={state === 'waiting'}
  class:declined={state === 'declined'}
  class:faded={done || moment === 'over'}
  style={tagStyle(event.colour)}
>
  {#if isTask}
    <button
      class="tick"
      class:done
      aria-pressed={done}
      aria-label={`${event.title}: ${done ? strings.calendar.undone : strings.calendar.done}`}
      onclick={ontoggleDone}
    >
      <span class="box">{#if done}✓{/if}</span>
    </button>
  {/if}

  <button class="body" onclick={onopen}>
    {#if !isTask}
      <span class="time">
        {#if many && day !== null}
          <b>{strings.calendar.dayOf(daysBetween(event.startsOn, day) + 1)}</b>
          <span>{strings.calendar.ofDays(spanDays(event))}</span>
        {:else if event.startTime && !many}
          <b>{event.startTime}</b>
          {#if event.endTime}<span>{event.endTime}</span>{/if}
        {:else}
          <span>{many ? strings.calendar.daysLong(spanDays(event)) : strings.calendar.allDay}</span>
        {/if}
      </span>
      <span class="bar"></span>
    {/if}

    <span class="words">
      <span class="title">{event.title}</span>

      {#if date || (isTask && event.startTime)}
        <span class="meta">{[date, isTask && !many ? event.startTime : ''].filter(Boolean).join(' · ')}</span>
      {/if}
      {#if event.location}
        <span class="meta place"><CalIcon name="place" /><span>{event.location}</span></span>
      {/if}
      <!-- Enough to remind you what it said, not enough to be a page. -->
      {#if event.notes}<span class="meta note">{event.notes}</span>{/if}

      {#if moment === 'now' || answer || event.seriesRule || unsynced}
        <span class="tags">
          {#if moment === 'now'}<span class="tag now">{strings.calendar.now}</span>{/if}
          {#if answer}<span class="tag answer">{answer}</span>{/if}
          {#if event.seriesRule}
            <span class="tag">{event.seriesIndex + 1}/{event.seriesCount}</span>
          {/if}
          {#if unsynced}<span class="tag" title={strings.google.notSynced}>☁</span>{/if}
        </span>
      {/if}
    </span>

    {#if going.length > 0}
      <span class="faces">
        {#each going as person (person.id)}<PersonAvatar {person} size="sm" />{/each}
      </span>
    {/if}
  </button>
</div>

<style>
  .row {
    display: flex;
    align-items: stretch;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-surface);
    overflow: hidden;
  }

  .waiting {
    border-style: dashed;
    border-color: var(--color-border-strong);
    background: transparent;
  }

  .declined {
    border-color: var(--color-danger);
  }

  .faded .words,
  .faded .time,
  .faded .faces {
    opacity: 0.55;
  }

  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: stretch;
    gap: var(--space-3);
    min-height: 3.5rem;
    padding: var(--space-3) var(--space-3) var(--space-3) 0;
    text-align: left;
  }

  .body:active {
    background: var(--color-surface-sunken);
  }

  /* One width for the hour and for the checkbox, so titles line up down a day
     whatever kind of thing each row is. */
  .time,
  .tick {
    flex: none;
    width: 4rem;
  }

  .time {
    display: flex;
    flex-direction: column;
    padding-left: var(--space-3);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    line-height: var(--leading-normal);
    color: var(--color-text-muted);
  }

  .time b {
    font-size: var(--text-base);
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    color: var(--color-text);
  }

  .bar {
    flex: none;
    width: var(--space-1);
    border-radius: var(--radius-full);
    background: var(--tag-ink);
  }

  .tick {
    display: grid;
    place-items: center;
    /* The gap and the bar an event has, so the words start on the same line. */
    margin-right: calc(var(--space-3) * 2 + var(--space-1));
  }

  .box {
    display: grid;
    place-items: center;
    width: 1.625rem;
    height: 1.625rem;
    border: 2px solid var(--tag-ink);
    border-radius: var(--radius-sm);
    background: var(--tag-fill);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    line-height: 1;
  }

  .done .box {
    background: var(--tag-ink);
    color: var(--color-surface);
  }

  .tick:active .box {
    transform: scale(0.88);
  }

  .words {
    flex: 1;
    min-width: 0;
    align-self: center;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .title {
    font-weight: var(--weight-medium);
    line-height: var(--leading-tight);
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .faded:has(.done) .title {
    text-decoration: line-through;
  }

  .meta {
    font-size: var(--text-sm);
    line-height: var(--leading-normal);
    color: var(--color-text-muted);
  }

  .place {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .place > :global(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }

  .place span,
  .note {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-1);
  }

  .tag {
    padding: 1px var(--space-2);
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
  }

  .now {
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
  }

  .waiting .answer {
    color: var(--color-warning);
  }

  .declined .answer {
    color: var(--color-danger);
  }

  .faces {
    flex: none;
    align-self: center;
    display: flex;
  }

  /* Overlapped, so three faces cost the width of two. */
  .faces > :global(* + *) {
    margin-left: -0.4rem;
  }
</style>
