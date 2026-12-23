<!--
  Something somebody has asked *you* to confirm.

  Sits above everything else on the calendar, whatever day it is about, until it
  is answered: the whole point of asking is that it cannot be missed. Because it
  floats free of its day, it has to say the whole date itself, and who is
  asking.

  If you are already busy then it says so here, before you answer rather than
  after.
-->
<script lang="ts">
  import { type CalendarEvent, draftFrom } from '../lib/calendar'
  import { calendar } from '../lib/calendar.svelte'
  import { dateRange, longDate, shortDayName, timeLabel } from '../lib/dates'
  import { clashes } from '../lib/event-lookup'
  import { personByUserId, personName } from '../lib/people.svelte'
  import { strings } from '../lib/strings'

  let {
    event,
    onopen,
    onanswer,
  }: {
    event: CalendarEvent
    onopen: () => void
    onanswer: (reply: 'yes' | 'no') => void
  } = $props()

  let when = $derived(
    [
      event.endsOn > event.startsOn
        ? dateRange(event.startsOn, event.endsOn)
        : `${shortDayName(event.startsOn)} ${longDate(event.startsOn)}`,
      timeLabel(event.startTime, event.endTime),
    ]
      .filter((part) => part !== '')
      .join(', '),
  )
  let busy = $derived(clashes(calendar.events, draftFrom(event), event.id)[0] ?? null)
</script>

<div class="card">
  <button class="body" onclick={onopen}>
    <span class="who">{strings.calendar.askedBy(personName(personByUserId(event.createdBy)))}</span>
    <span class="title">{event.title}</span>
    <span class="when">{when}</span>
    {#if busy}
      <span class="busy">
        {strings.calendar.clash([busy.title, busy.startTime].filter(Boolean).join(' '))}
      </span>
    {/if}
  </button>
  <div class="replies">
    <button class="yes" onclick={() => onanswer('yes')}>{strings.calendar.yes}</button>
    <button class="no" onclick={() => onanswer('no')}>{strings.calendar.no}</button>
  </div>
</div>

<style>
  .card {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin: 0 var(--space-3);
    padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
    border: 1px solid var(--color-warning);
    border-radius: var(--radius-md);
    background: var(--color-surface);
  }

  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    text-align: left;
  }

  .who,
  .busy {
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
    color: var(--color-warning);
  }

  .title {
    font-weight: var(--weight-bold);
    line-height: var(--leading-tight);
    overflow-wrap: anywhere;
  }

  .when {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .replies {
    flex: none;
    display: flex;
    gap: var(--space-2);
  }

  .replies button {
    min-width: 3.5rem;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border-radius: var(--radius-full);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
  }

  .yes {
    background: var(--color-success);
    color: var(--color-accent-ink);
  }

  .no {
    border: 1px solid var(--color-border-strong);
    color: var(--color-text-muted);
  }

  button:active {
    transform: scale(0.97);
  }
</style>
