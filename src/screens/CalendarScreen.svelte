<!--
  The shared household calendar.

  ## Three ways of looking at one thing

    Month   where things are. The day you tap is written out underneath,
            followed by what comes next.
    Week    what these days look like side by side, the empty ones included.
    List    everything ahead, and a search. "When is the dentist again?"

  The view you leave it on is the one it opens on (round 24), per phone.

  ## One button to add

  There were two, Event and Task. They opened the same form with a different
  amount asked for, so choosing came before you had written a word. Now there is
  one, and the choice is a switch at the top of the form.

  Four ways to it, all landing on the right day: the button, holding a day in
  the month, tapping a day's name in the week, and the line under an empty day.

  ## Waiting on you

  Anything somebody has asked *you* to confirm sits above everything, whatever
  day it is about, until it is answered. The tab carries the count, so it shows
  from the shopping list too.

  ## Stepping through time

  The arrows, a sideways swipe (which leaves Android's back gesture at the edges
  alone, see swipe.ts), or a tap on the month's name to jump straight to one.

  ## After saving

  The calendar goes to the day the thing landed on. With typed dates it is often
  not the day you were looking at, and an event you cannot see looks like an
  event that did not save.

  Removing an ordinary event does not ask first: it goes, and the message has an
  Undo. See EventSheet for the two cases that still ask.
-->
<script lang="ts">
  import {
    type CalendarEvent,
    type EventDraft,
    eventsByDay,
    eventsOn,
    upcoming,
  } from '../lib/calendar'
  import {
    type EditScope,
    addEvent,
    answerConfirmation,
    askToConfirm,
    calendar,
    loadEvents,
    removeEvent,
    restoreEvent,
    setDone,
    setWindow,
    unaskConfirmation,
    updateEvent,
  } from '../lib/calendar.svelte'
  import { backCloses } from '../lib/back-closes'
  import { clock, watchClock } from '../lib/clock.svelte'
  import {
    addDays,
    addMonths,
    dateRange,
    dayName,
    daysInMonth,
    isoWeek,
    longDate,
    monthKey,
    monthName,
    shortDate,
    shortDayName,
    startOfWeek,
    weekdayName,
  } from '../lib/dates'
  import { google } from '../lib/google.svelte'
  import { runSync, sync, syncSoon } from '../lib/google-sync.svelte'
  import { buzz } from '../lib/haptics'
  import { household } from '../lib/household.svelte'
  import { type CalendarView, prefs, setCalendarView } from '../lib/prefs.svelte'
  import { setNavHidden } from '../lib/shell.svelte'
  import { strings } from '../lib/strings'
  import { slidePage, swipeable } from '../lib/swipe'
  import AgendaView from '../components/AgendaView.svelte'
  import AskedCard from '../components/AskedCard.svelte'
  import CalIcon from '../components/CalIcon.svelte'
  import EventRow from '../components/EventRow.svelte'
  import EventSheet from '../components/EventSheet.svelte'
  import Flash from '../components/Flash.svelte'
  import MonthGrid from '../components/MonthGrid.svelte'
  import MonthJump from '../components/MonthJump.svelte'
  import WeekView from '../components/WeekView.svelte'

  const VIEWS: readonly { id: CalendarView; label: string }[] = [
    { id: 'month', label: strings.calendar.viewMonth },
    { id: 'week', label: strings.calendar.viewWeek },
    { id: 'list', label: strings.calendar.viewList },
  ]

  /** Long enough to notice it was the wrong one. */
  const UNDO_MS = 6000

  let today = $derived(clock.today)
  let selected = $state(clock.today)
  let month = $state(monthKey(clock.today))
  let view = $derived(prefs.calendarView)
  let jumping = $state(false)
  let searching = $state(false)

  /**
   * Derived from the selected day rather than kept beside it, so switching
   * views lands where you already were: tap the 14th, switch to Week, and it is
   * the week the 14th is in.
   */
  let weekStart = $derived(startOfWeek(selected))

  /** What the sheet is showing, or null when it is closed. */
  let sheet = $state.raw<{ event: CalendarEvent | null } | null>(null)
  let sheetOpen = $derived(sheet !== null)
  let sheetRef = $state<{ tryClose: () => boolean } | null>(null)

  interface Message {
    text: string
    tone: 'good' | 'bad'
    undo: CalendarEvent | null
  }
  let message = $state.raw<Message | null>(null)

  let pagesEl = $state<HTMLDivElement | null>(null)

  let byDay = $derived(eventsByDay(calendar.events, calendar.from, calendar.to))
  let dayEvents = $derived(eventsOn(calendar.events, selected))

  /** What follows the day on show. Never something already listed above it. */
  let next = $derived.by(() => {
    const shown = new Set(dayEvents.map((event) => event.id))
    const from = selected < today ? today : addDays(selected, 1)
    return upcoming(calendar.events.filter((event) => !shown.has(event.id)), from, 3)
  })

  /** 'Thursday', but 'today' and 'tomorrow' in small letters mid-sentence. */
  let spokenDay = $derived.by(() => {
    const name = dayName(selected, today)
    return name === weekdayName(selected) ? name : name.toLowerCase()
  })

  let away = $derived(selected !== today || month !== monthKey(today))

  /**
   * Ids Google has not been told about — the small cloud on a row. Empty until
   * this phone has connected: before that it is true of everything, and a cloud
   * on every row says nothing.
   */
  let unsyncedIds = $derived(
    google.status === 'ready' || google.status === 'expired'
      ? new Set(sync.plan.push.map((event) => event.id))
      : new Set<string>(),
  )

  $effect(() => watchClock())

  // The day turning over with the app open: if you were on today, stay on it.
  let lastToday = clock.today
  $effect(() => {
    if (today === lastToday) return
    if (selected === lastToday) select(today)
    lastToday = today
  })

  // Loading and realtime live in App.svelte, because the count on the tab has
  // to be right from the shopping list too. This only widens the window when
  // you step outside it.
  $effect(() => {
    if (!household.id) return
    void setWindow(month)
  })

  // Back closes the sheet, not the screen. Keyed on open or closed, so swapping
  // what the sheet shows does not touch the history.
  $effect(() => {
    if (!sheetOpen) return
    return backCloses(() => sheetRef?.tryClose() ?? true)
  })

  $effect(() => {
    setNavHidden(searching)
    return () => setNavHidden(false)
  })

  function step(delta: number) {
    if (view === 'week') {
      selected = addDays(selected, delta * 7)
      month = monthKey(selected)
      return
    }
    goToMonth(addMonths(month, delta))
  }

  /** The same date in another month, or its last day when it has no 31st. */
  function goToMonth(to: string) {
    month = to
    const date = Math.min(Number(selected.slice(8)), daysInMonth(to))
    selected = to === monthKey(today) ? today : `${to}-${`${date}`.padStart(2, '0')}`
  }

  /** The arrows slide the page the way a swipe does, or they would read as two
   *  different features. */
  function page(delta: number) {
    jumping = false
    if (pagesEl === null) step(delta)
    else slidePage(pagesEl, delta > 0 ? 'next' : 'previous', () => step(delta))
  }

  function select(day: string) {
    selected = day
    month = monthKey(day)
  }

  function show(to: CalendarView) {
    jumping = false
    setCalendarView(to)
  }

  function pickMonth(to: string) {
    goToMonth(to)
    jumping = false
  }

  function say(text: string, tone: 'good' | 'bad' = 'good', undo: CalendarEvent | null = null) {
    message = { text, tone, undo }
  }

  /** The first day of the run an event belongs to. Changing how many times
   *  rebuilds from there, so the sheet needs it to say truthfully when a run
   *  would end. */
  function seriesStartFor(event: CalendarEvent | null): string | null {
    if (event === null || event.seriesId === null) return null
    return calendar.events
      .filter((e) => e.seriesId === event.seriesId)
      .reduce((first, e) => (e.startsOn < first ? e.startsOn : first), event.startsOn)
  }

  function open(event: CalendarEvent) {
    message = null
    sheet = { event }
  }

  function create(day: string = selected) {
    message = null
    // From the list there is no day on show, so a day left over from the month
    // view would be a surprise.
    if (view === 'list') select(today)
    else select(day)
    sheet = { event: null }
  }

  /**
   * Saves, and sends it round if asked to. Returns whether it saved; the sheet
   * stays open with everything in it when it did not.
   *
   * For a run it asks about the **first** occurrence only. A yes is about one
   * evening, and asking about all ten would put ten identical questions at the
   * top of the other phone.
   */
  async function save(
    existing: CalendarEvent | null,
    draft: EventDraft,
    reask: boolean,
    scope: EditScope,
  ): Promise<boolean> {
    let id: string | null
    if (existing === null) id = await addEvent(draft)
    else id = (await updateEvent(existing.id, draft, scope)) ? existing.id : null

    if (id === null) {
      // The sheet says so itself, right above its button.
      calendar.error = null
      return false
    }

    sheet = null
    buzz()
    select(draft.startsOn)

    const wasAsked = existing?.confirmRequested ?? false
    let asked = false
    if (!draft.askConfirm) {
      if (wasAsked) await unaskConfirmation(id)
    } else if (!wasAsked || reask) {
      // Moved, so the old answers were about a different evening.
      if (wasAsked) await unaskConfirmation(id)
      asked = await askToConfirm(id)
    }

    const title = draft.title.trim()
    const when = `${shortDayName(draft.startsOn)} ${shortDate(draft.startsOn)}`
    say(asked ? strings.calendar.addedAsked(title) : strings.calendar.addedOn(title, when))

    // Quiet: only goes through if Google's token is still live. Nothing waits.
    syncSoon()
    return true
  }

  async function remove(event: CalendarEvent, scope: EditScope) {
    sheet = null
    if (!(await removeEvent(event.id, scope))) return
    // All ten were asked about by name, and answers cannot be brought back, so
    // neither of those offers an Undo it could not keep.
    const canUndo = scope === 'one' && !event.confirmRequested
    say(strings.calendar.removed(event.title), 'good', canUndo ? event : null)
    syncSoon()
  }

  async function undo(event: CalendarEvent) {
    message = null
    await restoreEvent(event)
    syncSoon()
  }

  async function answer(event: CalendarEvent, reply: 'yes' | 'no') {
    sheet = null
    buzz()
    await answerConfirmation(event.id, reply)
    if (calendar.error === null) say(strings.calendar.answered)
    syncSoon()
  }

  async function toggleDone(event: CalendarEvent) {
    buzz()
    await setDone(event.id, event.doneAt === null)
    syncSoon()
  }
</script>

{#snippet row(event: CalendarEvent, day: string | null)}
  <EventRow
    {event}
    {day}
    unsynced={unsyncedIds.has(event.id)}
    onopen={() => open(event)}
    ontoggleDone={() => toggleDone(event)}
  />
{/snippet}

<section class="calendar">
  <header class="head">
    {#if view === 'list'}
      <h1 class="name">{strings.calendar.comingUp}</h1>
    {:else}
      <h1>
        <button class="name" aria-expanded={jumping} onclick={() => (jumping = !jumping)}>
          {view === 'week'
            ? dateRange(weekStart, addDays(weekStart, 6))
            : monthName(month, today)}
          <!-- The month writes its week numbers down the side instead. -->
          {#if view === 'week' && prefs.weekNumbers}
            <span class="wk">{strings.calendar.weekAbbrev}{isoWeek(weekStart)}</span>
          {/if}
          <span class="caret" class:open={jumping}><CalIcon name="chevron" /></span>
        </button>
      </h1>
      {#if away}
        <button class="today" onclick={() => { jumping = false; select(today) }}>
          {strings.calendar.today}
        </button>
      {/if}
      <button
        class="step"
        aria-label={view === 'week' ? strings.calendar.previousWeek : strings.calendar.previousMonth}
        onclick={() => page(-1)}>‹</button
      >
      <button
        class="step"
        aria-label={view === 'week' ? strings.calendar.nextWeek : strings.calendar.nextMonth}
        onclick={() => page(1)}>›</button
      >
    {/if}
  </header>

  {#if jumping && view !== 'list'}
    <MonthJump {month} {today} onpick={pickMonth} />
  {/if}

  <div class="views" role="group" aria-label={strings.calendar.title}>
    {#each VIEWS as one (one.id)}
      <button
        class="view"
        class:on={view === one.id}
        aria-pressed={view === one.id}
        onclick={() => show(one.id)}>{one.label}</button
      >
    {/each}
  </div>

  {#if !searching}
    {#each calendar.waitingOnMe as event (event.id)}
      <AskedCard {event} onopen={() => open(event)} onanswer={(reply) => answer(event, reply)} />
    {/each}
  {/if}

  {#if calendar.error}
    <div class="error" role="alert">
      <span>{calendar.error}</span>
      <button onclick={() => void loadEvents()}>{strings.calendar.retry}</button>
    </div>
  {/if}

  {#if view === 'list'}
    <!-- Outside the swipe surface: a list has no next page to turn to. -->
    {#if calendar.loaded}
      <AgendaView
        {today}
        events={calendar.events}
        {unsyncedIds}
        onopen={open}
        ontoggleDone={toggleDone}
        onsearching={(on) => (searching = on)}
      />
    {:else if household.id && !calendar.error}
      <p class="loading">{strings.calendar.loading}</p>
    {/if}
  {:else}
    <!-- One swipe surface over whichever view is showing. `touch-action: pan-y`
         below is what stops Android claiming the gesture — see swipe.ts. -->
    <div
      class="pages"
      bind:this={pagesEl}
      use:swipeable={{
        onNext: () => step(1),
        onPrevious: () => step(-1),
        enabled: !sheetOpen,
      }}
    >
      {#if view === 'week'}
        <WeekView
          {weekStart}
          {today}
          events={calendar.events}
          {unsyncedIds}
          onopen={open}
          ontoggleDone={toggleDone}
          onadd={create}
          onnext={() => page(1)}
        />
      {:else}
        <MonthGrid
          {month}
          {selected}
          {today}
          events={calendar.events}
          {byDay}
          weekNumbers={prefs.weekNumbers}
          onselect={select}
          onhold={create}
        />

        <div class="day">
          <h2>
            {dayName(selected, today)} <span class="date">{longDate(selected)}</span>
          </h2>

          {#each dayEvents as event (event.id)}{@render row(event, selected)}{/each}

          {#if !calendar.loaded && household.id && !calendar.error}
            <p class="loading">{strings.calendar.loading}</p>
          {:else if dayEvents.length === 0}
            <button class="blank" onclick={() => create()}>
              <CalIcon name="plus" />{strings.calendar.addOnDay(spokenDay)}
            </button>
          {/if}

          {#if next.length > 0}
            <div class="next-head">
              <h2>{strings.calendar.comingUp}</h2>
              <button class="all" onclick={() => show('list')}>{strings.calendar.seeAll} ›</button>
            </div>
            {#each next as event (event.id)}{@render row(event, null)}{/each}
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if !searching}
    <div class="dock">
      {#if google.available && sync.pending > 0}
        <button class="sync" disabled={sync.running} onclick={() => runSync(true)}>
          {sync.running ? strings.google.syncing : strings.google.syncCount(sync.pending)}
        </button>
      {/if}
      <button class="add" onclick={() => create()}>
        <CalIcon name="plus" />{strings.calendar.addButton}
      </button>
    </div>
  {/if}

  {#if sync.error}<p class="dock-error">{sync.error}</p>{/if}
</section>

{#if sheet}
  {#key sheet}
    <EventSheet
      bind:this={sheetRef}
      event={sheet.event}
      day={selected}
      seriesStart={seriesStartFor(sheet.event)}
      onsave={save}
      onremove={remove}
      onanswer={answer}
      onsay={say}
      onclose={() => (sheet = null)}
    />
  {/key}
{/if}

{#if message}
  {#key message}
    {@const undoing = message.undo}
    <Flash
      message={message.text}
      tone={message.tone}
      showMs={undoing ? UNDO_MS : 2800}
      action={undoing ? strings.calendar.undo : undefined}
      onAction={undoing ? () => void undo(undoing) : undefined}
      onDone={() => (message = null)}
    />
  {/key}
{/if}

<style>
  .calendar {
    display: flex;
    flex-direction: column;
    align-content: start;
    gap: var(--space-3);
    /* Clears the floating button, or the last event of a busy day would sit
       permanently under it. */
    padding-bottom: calc(var(--space-8) + var(--space-6));
  }

  .head {
    display: flex;
    align-items: center;
    min-height: var(--tap-min);
    padding: var(--space-2) var(--space-2) 0 var(--space-3);
  }

  h1 {
    flex: 1;
    min-width: 0;
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: var(--tap-min);
    font-weight: var(--weight-bold);
    white-space: nowrap;
  }

  .caret {
    display: grid;
    color: var(--color-text-muted);
    transition: transform var(--dur-fast) var(--ease);
  }

  .caret.open {
    transform: rotate(180deg);
  }

  .wk {
    padding-left: var(--space-1);
    font-size: var(--text-sm);
    font-weight: var(--weight-regular);
    font-variant-numeric: tabular-nums;
    color: var(--color-text-muted);
  }

  .step {
    width: var(--tap-min);
    height: var(--tap-min);
    color: var(--color-text-muted);
    font-size: var(--text-2xl);
    line-height: 1;
  }

  .today {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    color: var(--color-tab-calendar);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
  }

  /* One control with three positions, so it reads as a way of looking at this
     screen rather than as three places to go. */
  .views {
    display: flex;
    margin: 0 var(--space-3);
    padding: var(--space-1);
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
  }

  .view {
    flex: 1;
    min-height: 2.5rem;
    border-radius: var(--radius-full);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .view.on {
    background: var(--color-surface);
    color: var(--color-tab-calendar);
    font-weight: var(--weight-bold);
    box-shadow: var(--shadow-1);
  }

  /* Vertical panning stays the browser's, horizontal is ours. Without this the
     compositor takes a sideways drag for a pan and cancels it half way. */
  .pages {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    touch-action: pan-y;
  }

  .day {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3) 0;
  }

  h2 {
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
  }

  .date {
    font-size: var(--text-sm);
    font-weight: var(--weight-regular);
    color: var(--color-text-muted);
  }

  .blank {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 3.5rem;
    border: 1px dashed var(--color-border-strong);
    border-radius: var(--radius-md);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .next-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: var(--space-3);
  }

  .next-head h2 {
    font-size: var(--text-base);
    color: var(--color-text-muted);
  }

  .all {
    min-height: var(--tap-min);
    padding-left: var(--space-3);
    color: var(--color-tab-calendar);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .loading {
    padding: var(--space-4);
    text-align: center;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 0 var(--space-3);
    font-size: var(--text-sm);
    color: var(--color-danger);
  }

  .error button {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    font-weight: var(--weight-bold);
  }

  /* Floating over the content with a fade behind it, the way the planner's
     buttons and the shopping search do. */
  .dock {
    position: fixed;
    inset: auto 0 0 0;
    z-index: calc(var(--z-nav) - 1);
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    max-width: var(--content-max);
    margin: 0 auto;
    padding: var(--space-5) var(--space-3)
      calc(var(--nav-height) + env(safe-area-inset-bottom, 0px) + var(--space-3));
    background: linear-gradient(to top, var(--color-bg) 55%, transparent);
    pointer-events: none;
  }

  .add,
  .sync {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 3.25rem;
    border-radius: var(--radius-full);
    box-shadow: var(--shadow-2);
    pointer-events: auto;
  }

  .add {
    padding: 0 var(--space-5) 0 var(--space-4);
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
    font-weight: var(--weight-bold);
  }

  .sync {
    margin-right: auto;
    padding: 0 var(--space-4);
    border: 1px solid var(--color-warning);
    background: var(--color-surface);
    color: var(--color-warning);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .sync:disabled {
    opacity: 0.5;
  }

  .dock-error {
    position: fixed;
    inset: auto var(--space-3)
      calc(var(--nav-height) + env(safe-area-inset-bottom, 0px) + var(--space-8)) var(--space-3);
    z-index: calc(var(--z-nav) - 1);
    max-width: var(--content-max);
    margin: 0 auto;
    text-align: center;
    font-size: var(--text-sm);
    color: var(--color-danger);
  }

  button:active:not(:disabled) {
    transform: scale(0.97);
  }
</style>
