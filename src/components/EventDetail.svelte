<!--
  Reading an event, before changing it.

  Round 14's rule still holds: checking what time something is happens far more
  often than changing it, so an event opens as something to read, with nothing
  on it you could nudge by accident.
-->
<script lang="ts">
  import { type CalendarEvent, isMultiDay, needsMyAnswer, spanDays } from '../lib/calendar'
  import { auth } from '../lib/auth.svelte'
  import { calendar } from '../lib/calendar.svelte'
  import { clock } from '../lib/clock.svelte'
  import { dateRange, dayName, daysBetween, longDate, shortDayName, timeLabel } from '../lib/dates'
  import { draftFrom } from '../lib/calendar'
  import { tagStyle } from '../lib/dish-tags'
  import { clashes } from '../lib/event-lookup'
  import { mapsUrl } from '../lib/maps'
  import { personById, personByUserId, personName } from '../lib/people.svelte'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import EventAnswers from './EventAnswers.svelte'
  import PersonAvatar from './PersonAvatar.svelte'

  let {
    event,
    onanswer,
  }: {
    event: CalendarEvent
    onanswer: (reply: 'yes' | 'no') => void
  } = $props()

  let myTurn = $derived(needsMyAnswer(event, auth.userId))
  let where = $derived(mapsUrl(event.location))
  let going = $derived(event.attendees.map(personById).filter((p) => p !== null))
  let time = $derived(timeLabel(event.startTime, event.endTime))

  let when = $derived(
    isMultiDay(event)
      ? dateRange(event.startsOn, event.endsOn)
      : `${shortDayName(event.startsOn)} ${longDate(event.startsOn)}`,
  )

  /** "Tomorrow", "in 12 days" — the half of a date you would otherwise count. */
  let away = $derived.by(() => {
    if (isMultiDay(event)) return strings.calendar.daysLong(spanDays(event))
    const gap = daysBetween(clock.today, event.startsOn)
    if (Math.abs(gap) <= 1) return dayName(event.startsOn, clock.today)
    return gap > 0 ? strings.calendar.inDays(gap) : strings.calendar.daysAgo(-gap)
  })

  /** Worth knowing exactly once: before you say yes. */
  let busy = $derived(myTurn ? clashes(calendar.events, draftFrom(event), event.id) : [])
</script>

<div class="top" style={tagStyle(event.colour)}>
  <h2>{event.title}</h2>
  <p class="when">{when}{time === '' ? '' : `, ${time}`}</p>
  <p class="away">{away}</p>
</div>

{#if myTurn}
  <div class="turn">
    <p class="ask">
      {strings.calendar.askedBy(personName(personByUserId(event.createdBy)))}:
      {strings.calendar.yourTurn}
    </p>
    {#if busy[0]}
      <p class="warn">
        {strings.calendar.clash([busy[0].title, busy[0].startTime].filter(Boolean).join(' '))}
      </p>
    {/if}
    <div class="replies">
      <button class="yes" onclick={() => onanswer('yes')}>{strings.calendar.yes}</button>
      <button class="no" onclick={() => onanswer('no')}>{strings.calendar.no}</button>
    </div>
  </div>
{:else if event.confirmations.length > 0}
  <EventAnswers confirmations={event.confirmations} />
{/if}

{#if going.length > 0}
  <div class="people">
    {#each going as person (person.id)}
      <span class="person"><PersonAvatar {person} size="md" />{personName(person)}</span>
    {/each}
  </div>
{/if}

<!-- Tapping the place opens Maps. See maps.ts for one that is already a link. -->
{#if where}
  <a class="fact link" href={where} target="_blank" rel="noreferrer">
    <CalIcon name="place" /><span>{event.location}</span>
  </a>
{/if}

{#if event.remindOffset}
  <p class="fact"><CalIcon name="bell" />{strings.calendar.remindNames[event.remindOffset]}</p>
{/if}

{#if event.seriesRule}
  <p class="fact">
    <CalIcon name="repeat" />{strings.calendar.seriesNote(
      strings.calendar.repeatNames[event.seriesRule],
      event.seriesIndex + 1,
      event.seriesCount,
    )}
  </p>
{/if}

{#if event.notes}<p class="notes">{event.notes}</p>{/if}

<style>
  .top {
    padding: var(--space-4);
    border-radius: var(--radius-md);
    background: var(--tag-fill);
  }

  h2 {
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    overflow-wrap: anywhere;
  }

  .when {
    margin-top: var(--space-2);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
  }

  .away {
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--tag-ink);
  }

  .turn {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .ask {
    font-weight: var(--weight-medium);
  }

  .warn {
    font-size: var(--text-sm);
    color: var(--color-warning);
  }

  .replies {
    display: flex;
    gap: var(--space-2);
  }

  .replies button {
    flex: 1;
    min-height: var(--tap-min);
    border-radius: var(--radius-full);
    font-weight: var(--weight-bold);
  }

  .yes {
    background: var(--color-success);
    color: var(--color-accent-ink);
  }

  /* Saying no is an answer, not a destructive act, so it is not red. */
  .no {
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
  }

  .people {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
  }

  .person {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }

  .fact {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    color: var(--color-text-muted);
  }

  .link {
    min-height: var(--tap-min);
    color: var(--color-accent);
    text-underline-offset: 3px;
  }

  .link span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .notes {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-surface-sunken);
    /* A note written on several lines reads back on several lines. */
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  button:active {
    transform: scale(0.97);
  }
</style>
