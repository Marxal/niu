/*
 * The events on screen, kept live, and everything that writes one.
 *
 * ## What is loaded, and when
 *
 * A window of days rather than everything: three months back and a year forward
 * at boot, widened by whatever month you step to. It never narrows — narrowing
 * would throw away rows a step back would immediately need again, and it would
 * also hide events from the Google queue, which reads the same list. See
 * loadInitialWindow for why the boot window is as wide as it is.
 *
 * A multi-day event is caught by an *overlap* test — `starts_on <= to and
 * ends_on >= from` — not by its start date. A holiday that began last month is
 * still happening this month and has to come back.
 *
 * ## Realtime is the source of truth
 *
 * Same stance as the shopping list and the planner: every change comes back
 * through the subscription and overwrites what is here, so a change made on the
 * other phone and one made on this one take exactly the same path. Three tables
 * feed it — the events, who is going, and who has confirmed — because all three
 * change what a card looks like.
 *
 * Fail soft throughout: a failed call sets `error` and leaves the last good
 * month on screen.
 */

import type { RealtimeChannel } from '@supabase/supabase-js'
import { auth } from './auth.svelte'
import {
  type CalendarEvent,
  type Confirmation,
  type EventDraft,
  awaitingMe,
  cleanDraft,
  draftFrom,
  draftOccurrences,
  draftRule,
  isReminderOffset,
  remindInstant,
  seriesShapeChanged,
  toEventColour,
} from './calendar'
import {
  addDays,
  addMonths,
  daysBetween,
  isDayKey,
  monthGrid,
  monthKey,
  monthStart,
  todayKey,
} from './dates'
import { household } from './household.svelte'
import { isEventKind } from './calendar'
import {
  type SeriesRule,
  applyChange,
  draftChanges,
  isSeriesRule,
  occurrenceDays,
} from './recurrence'
import { strings } from './strings'
import { supabase } from './supabase'

/**
 * Which occurrences an edit or a removal touches.
 *
 * Two options rather than Google's three — §4.3 asks for exactly "this one, or
 * all of them?", and "this and everything after" is a third answer to a question
 * that already has a right one for a household calendar.
 */
export type EditScope = 'one' | 'series'

class CalendarState {
  events = $state<CalendarEvent[]>([])
  /** Ids of events deleted here, so the Google push knows to remove its copies. */
  tombstones = $state<string[]>([])
  loading = $state(false)
  /** False until the first answer arrives. An empty list before then means "not
   *  known yet", and saying "nothing on" would be a guess dressed as a fact. */
  loaded = $state(false)
  error = $state<string | null>(null)

  /** The window currently loaded, as day keys. */
  from = $state<string>(todayKey())
  to = $state<string>(todayKey())

  /** Everything still waiting on an answer from *you*. Drives the tab badge. */
  waitingOnMe = $derived(awaitingMe(this.events, auth.userId))
}

export const calendar = new CalendarState()

/* -------------------------------------------------------------------------- */
/* Reading                                                                     */
/* -------------------------------------------------------------------------- */

interface EventRow {
  id: string
  kind: string
  title: string
  starts_on: string
  ends_on: string
  start_time: string | null
  end_time: string | null
  location: string | null
  notes: string | null
  colour: string | null
  confirm_requested: boolean
  remind_offset: string | null
  done_at: string | null
  done_by: string | null
  created_by: string
  updated_at: string
  series_id: string | null
  series_index: number | null
  series_count: number | null
  series_rule: string | null
}

/** Every column an event row is read with. One place, because three queries
 *  want the same list and a column missing from one of them is a field that is
 *  silently null on some screens and not others. */
const EVENT_COLUMNS =
  'id, kind, title, starts_on, ends_on, start_time, end_time, location, notes, ' +
  'colour, confirm_requested, remind_offset, done_at, done_by, created_by, updated_at, ' +
  'series_id, series_index, series_count, series_rule'

function toEvent(
  row: EventRow,
  attendees: string[],
  confirmations: CalendarEvent['confirmations'],
): CalendarEvent {
  return {
    id: row.id,
    kind: isEventKind(row.kind) ? row.kind : 'event',
    title: row.title,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    // Postgres hands back HH:MM:SS; the app works in HH:MM throughout.
    startTime: row.start_time === null ? null : row.start_time.slice(0, 5),
    endTime: row.end_time === null ? null : row.end_time.slice(0, 5),
    location: row.location,
    notes: row.notes,
    colour: toEventColour(row.colour),
    confirmRequested: row.confirm_requested,
    remindOffset: isReminderOffset(row.remind_offset) ? row.remind_offset : null,
    doneAt: row.done_at,
    doneBy: row.done_by,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
    attendees,
    confirmations,
    seriesId: row.series_id,
    seriesIndex: row.series_index ?? 0,
    // A row from before 0014 has no counts. One is the truthful answer for a
    // one-off and keeps "3 of 10" from reading as "3 of 0".
    seriesCount: row.series_count ?? 1,
    seriesRule: isSeriesRule(row.series_rule) ? row.series_rule : null,
  }
}

/**
 * The window a month needs: the grid it draws — which already reaches into the
 * neighbouring months — plus a month of slack each side so stepping is instant.
 */
export function windowForMonth(month: string): { from: string; to: string } {
  const grid = monthGrid(month)
  return {
    from: monthStart(addMonths(month, -1)),
    to: grid[grid.length - 1] ?? monthStart(addMonths(month, 1)),
  }
}

/**
 * The window loaded at boot: three months back, a year forward.
 *
 * Much wider than the month on screen, and the reason is the Google queue rather
 * than the grid. What still owes Google a push is worked out from the events in
 * memory, so an event that has fallen outside the loaded window is an event the
 * queue cannot see — and the case that produces is real: write something for
 * December, never connect Google, open the app in January, and a narrow window
 * would have quietly dropped it from the queue for good.
 *
 * The cost is small. A household's calendar is a few hundred short rows a year,
 * which is less data than one screen of the shopping catalogue.
 */
export async function loadInitialWindow(): Promise<void> {
  const month = monthKey(todayKey())
  calendar.from = monthStart(addMonths(month, -3))
  calendar.to = windowForMonth(addMonths(month, 12)).to
  await loadEvents()
}

/** Widens the loaded window to cover a month, and reloads if it had to grow. */
export async function setWindow(month: string): Promise<void> {
  const want = windowForMonth(month)
  const from = want.from < calendar.from ? want.from : calendar.from
  const to = want.to > calendar.to ? want.to : calendar.to

  if (from === calendar.from && to === calendar.to && calendar.events.length > 0) return

  calendar.from = from
  calendar.to = to
  await loadEvents()
}

export async function loadEvents(): Promise<void> {
  if (!supabase || !household.id) return

  calendar.loading = true

  // Three reads rather than one nested select: PostgREST can embed the child
  // rows, but the embed makes the filter above apply to the parent only, and a
  // row with no attendees comes back with an empty array either way. Three
  // small queries are easier to read and each one is a plain index lookup.
  const [eventsResult, attendeesResult, confirmationsResult] = await Promise.all([
    supabase
      .from('events')
      .select(EVENT_COLUMNS)
      .eq('household_id', household.id)
      .lte('starts_on', calendar.to)
      .gte('ends_on', calendar.from),
    supabase
      .from('event_attendees')
      .select('event_id, person_id')
      .eq('household_id', household.id),
    supabase
      .from('event_confirmations')
      .select('event_id, user_id, answer')
      .eq('household_id', household.id),
  ])

  calendar.loading = false

  if (eventsResult.error || !eventsResult.data) {
    calendar.error = strings.calendar.loadFailed
    return
  }

  const attendees = new Map<string, string[]>()
  const attendeeRows = (attendeesResult.data ?? []) as unknown as {
    event_id: string
    person_id: string
  }[]
  for (const row of attendeeRows) {
    const list = attendees.get(row.event_id)
    if (list) list.push(row.person_id)
    else attendees.set(row.event_id, [row.person_id])
  }

  const confirmations = new Map<string, CalendarEvent['confirmations']>()
  const confirmationRows = (confirmationsResult.data ?? []) as unknown as {
    event_id: string
    user_id: string
    answer: string | null
  }[]
  for (const row of confirmationRows) {
    const entry: Confirmation = {
      userId: row.user_id,
      answer: row.answer === 'yes' || row.answer === 'no' ? row.answer : null,
    }
    const list = confirmations.get(row.event_id)
    if (list) list.push(entry)
    else confirmations.set(row.event_id, [entry])
  }

  calendar.error = null
  calendar.loaded = true
  calendar.events = (eventsResult.data as unknown as EventRow[]).map((row) =>
    toEvent(row, attendees.get(row.id) ?? [], confirmations.get(row.id) ?? []),
  )
}

/** Ids of events this household has deleted — the Google push's delete queue. */
export async function loadTombstones(): Promise<void> {
  if (!supabase || !household.id) return

  const { data } = await supabase
    .from('event_tombstones')
    .select('event_id')
    .eq('household_id', household.id)
    .order('deleted_at', { ascending: false })
    .limit(200)

  calendar.tombstones = ((data ?? []) as { event_id: string }[]).map((r) => r.event_id)
}

let channel: RealtimeChannel | null = null

export function watchCalendar(): () => void {
  if (!supabase || !household.id) return () => {}

  const client = supabase
  const filter = `household_id=eq.${household.id}`
  const reload = () => void loadEvents()

  channel = client
    .channel(`calendar:${household.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'events', filter }, reload)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'event_attendees', filter },
      reload,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'event_confirmations', filter },
      reload,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'event_tombstones', filter },
      () => void loadTombstones(),
    )
    .subscribe()

  return () => {
    if (channel) {
      void client.removeChannel(channel)
      channel = null
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Writing                                                                     */
/* -------------------------------------------------------------------------- */

function draftColumns(draft: EventDraft): Record<string, unknown> {
  return {
    kind: draft.kind,
    title: draft.title,
    starts_on: draft.startsOn,
    ends_on: draft.endsOn,
    start_time: draft.startTime,
    end_time: draft.endTime,
    location: draft.location === '' ? null : draft.location,
    notes: draft.notes === '' ? null : draft.notes,
    colour: draft.colour,
    remind_offset: draft.remind,
    // Recomputed on every write, whether or not the reminder itself changed.
    // The cron that fires it only re-arms when this value actually moves (see
    // the reminders migration), so a save that leaves the reminder alone is a
    // no-op there too — the same trick pensar's due reminders use.
    remind_at: remindInstant(draft),
  }
}

/**
 * The rows one draft turns into: one for an ordinary event, ten for "every
 * Sunday, ten times".
 *
 * Each occurrence keeps the draft's *length* rather than its end date — a
 * two-day thing repeated weekly is two days each week, not a bar reaching back
 * to the first one.
 */
function seriesRows(
  clean: EventDraft,
  seriesId: string | null,
  rule: SeriesRule | null,
): Record<string, unknown>[] {
  const days =
    rule === null ? [clean.startsOn] : occurrenceDays(clean.startsOn, rule, clean.repeatCount)
  const span = Math.max(0, daysBetween(clean.startsOn, clean.endsOn))

  return days.map((day, index) => ({
    ...draftColumns({ ...clean, startsOn: day, endsOn: addDays(day, span) }),
    household_id: household.id,
    created_by: auth.userId,
    series_id: seriesId,
    series_index: index,
    series_count: days.length,
    series_rule: rule,
  }))
}

/**
 * Writes a new event — or a whole series of them — and returns the first id, or
 * null if it couldn't be written.
 *
 * Not optimistic, unlike tapping a shopping tile. Adding an event is a sheet
 * you filled in and a Save you pressed, so a moment's wait is expected and
 * showing a card that might vanish would be worse than showing one a beat late.
 *
 * A series is **one insert of ten rows**, not ten inserts: on mobile data ten
 * round trips is ten chances for one of them to fail and leave half a term of
 * gym on the calendar. One statement either writes them all or writes none.
 */
export async function addEvent(draft: EventDraft): Promise<string | null> {
  if (!supabase || !household.id || !auth.userId) return null

  const clean = cleanDraft(draft)
  if (clean === null) return null

  const rule = draftRule(clean)
  // Ours, not Google's — it never leaves the database, so it needs to be
  // unique and nothing else.
  const seriesId = rule === null ? null : crypto.randomUUID()

  const { data, error } = await supabase
    .from('events')
    .insert(seriesRows(clean, seriesId, rule))
    .select('id')

  if (error || !data) {
    calendar.error = strings.calendar.saveFailed
    return null
  }

  const ids = (data as { id: string }[]).map((row) => row.id)
  await setAttendees(ids, clean.attendees)
  await loadEvents()
  return ids[0] ?? null
}

/**
 * Saves an edit, to this occurrence or to every occurrence of its series.
 *
 * The interesting half is `scope === 'series'`, and the thing to understand is
 * that it applies the **change**, not the result — see applyChange in
 * recurrence.ts. What changed is worked out against the row as it is currently
 * loaded, which is the version the person had in front of them; if the other
 * phone edited it in the same breath, last write wins (§3), as everywhere else.
 */
export async function updateEvent(
  id: string,
  draft: EventDraft,
  scope: EditScope = 'one',
): Promise<boolean> {
  if (!supabase || !household.id) return false

  const clean = cleanDraft(draft)
  if (clean === null) return false

  const existing = calendar.events.find((event) => event.id === id) ?? null
  const seriesId = existing?.seriesId ?? null

  // A changed rhythm or count is a change to how many rows there are, which no
  // amount of updating existing ones can express. It also has only one possible
  // scope, so it is checked before the scope is consulted.
  if (existing !== null && seriesShapeChanged(existing, clean)) {
    return reshapeSeries(existing, clean)
  }

  if (scope === 'series' && seriesId !== null && existing !== null) {
    return updateSeries(existing, seriesId, clean)
  }

  const { error } = await supabase
    .from('events')
    .update(draftColumns(clean))
    .eq('id', id)
    .eq('household_id', household.id)

  if (error) {
    calendar.error = strings.calendar.saveFailed
    return false
  }

  await setAttendees([id], clean.attendees)
  await loadEvents()
  return true
}

/**
 * The same edit, applied to every occurrence of a series.
 *
 * **One statement per row, always.** Until round 24 an edit that did not move
 * the day took a shortcut: the edited occurrence's columns, written across the
 * whole series at once. Those columns include the date. Renaming "all ten" put
 * all ten on the same day. Every row has its own date and its own reminder
 * moment, so there is no version of this that is one set of values — and sent
 * together, ten statements are still one round trip's wait.
 *
 * The rows are read back from the database rather than taken from what is on
 * screen: a series can easily run past the loaded window, and half a series
 * silently keeping the old time would be worse than not offering this at all.
 */
async function updateSeries(
  existing: CalendarEvent,
  seriesId: string,
  clean: EventDraft,
): Promise<boolean> {
  if (!supabase || !household.id) return false
  // Held in a local so the narrowing survives into the closure below.
  const client = supabase
  const householdId = household.id

  const before = draftFrom(existing)
  const changed = draftChanges(before, clean)
  if (changed.size === 0) return true

  const { data, error } = await client
    .from('events')
    .select(EVENT_COLUMNS)
    .eq('household_id', household.id)
    .eq('series_id', seriesId)

  if (error || !data) {
    calendar.error = strings.calendar.saveFailed
    return false
  }

  const rows = (data as unknown as EventRow[]).map((row) => toEvent(row, [], []))

  const results = await Promise.all(
    rows.map((row) => {
      const next = cleanDraft(applyChange(draftFrom(row), before, clean, changed))
      if (next === null) return Promise.resolve({ error: null })
      return client
        .from('events')
        .update(draftColumns(next))
        .eq('id', row.id)
        .eq('household_id', householdId)
    }),
  )
  const failed = results.some((result) => result.error)

  // Only touched when the faces actually changed. Leaving them alone otherwise
  // is what lets one occurrence keep an extra person the others never had.
  if (!failed && changed.has('attendees')) {
    await setAttendees(
      rows.map((row) => row.id),
      clean.attendees,
    )
  }

  if (failed) calendar.error = strings.calendar.saveFailed
  await loadEvents()
  return !failed
}

/**
 * Changes how often a run repeats, or how many times — including turning a
 * one-off into a run and a run back into a one-off.
 *
 * Round 12 did not offer this: a series is rows, so changing the rhythm means
 * writing and deleting them, which is a different operation from editing a
 * field. Marçal asked for it anyway in round 14, and he is right that a term of
 * gym that turns out to be twelve weeks is the ordinary case rather than an
 * exotic one.
 *
 * ## The two decisions in here
 *
 * **The run is rebuilt from its own first day**, not from the occurrence you
 * happen to have open. Opening the seventh session and asking for twelve gives
 * twelve from the beginning, which is what the number means; anchoring on the
 * seventh would silently throw the first six away. If the same edit also moved
 * the day, the anchor moves with it, exactly as applyChange shifts everything
 * else.
 *
 * **Rows are reconciled, not replaced.** The first N days reuse the rows that
 * already exist, so ten becoming twelve is two inserts rather than ten deletes
 * and twelve inserts. That keeps the ids — which keeps Google updating its
 * copies instead of churning them, and keeps any confirmations already given on
 * the occurrences that survive.
 *
 * What it does *not* keep is per-occurrence differences: every surviving row
 * takes the edited draft's title, time, colour, place and notes. Redefining the
 * run is a statement about all of it, and a rebuild that preserved one moved
 * Monday would put it back out of rhythm anyway.
 */
async function reshapeSeries(existing: CalendarEvent, clean: EventDraft): Promise<boolean> {
  if (!supabase || !household.id || !auth.userId) return false
  const client = supabase
  const householdId = household.id

  // Every row of the run, oldest first — or just this one, when it is a one-off
  // about to become a run.
  let rows: CalendarEvent[] = [existing]
  if (existing.seriesId !== null) {
    const { data, error } = await client
      .from('events')
      .select(EVENT_COLUMNS)
      .eq('household_id', householdId)
      .eq('series_id', existing.seriesId)

    if (error || !data) {
      calendar.error = strings.calendar.saveFailed
      return false
    }
    rows = (data as unknown as EventRow[]).map((row) => toEvent(row, [], []))
  }

  rows.sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.id.localeCompare(b.id))

  const first = rows[0] ?? existing
  const shift = daysBetween(existing.startsOn, clean.startsOn)
  const anchor = addDays(first.startsOn, shift)

  const rule = draftRule(clean)
  const days = rule === null ? [anchor] : occurrenceDays(anchor, rule, draftOccurrences(clean))
  const seriesId = rule === null ? null : (existing.seriesId ?? crypto.randomUUID())
  const span = Math.max(0, daysBetween(clean.startsOn, clean.endsOn))
  const keep = Math.min(rows.length, days.length)

  function columnsFor(day: string, index: number): Record<string, unknown> {
    return {
      ...draftColumns({ ...clean, startsOn: day, endsOn: addDays(day, span) }),
      series_id: seriesId,
      series_index: index,
      series_count: days.length,
      series_rule: rule,
    }
  }

  const writes: PromiseLike<{ error: unknown }>[] = []

  for (let i = 0; i < keep; i += 1) {
    const row = rows[i]
    const day = days[i]
    if (row === undefined || day === undefined) continue
    writes.push(
      client
        .from('events')
        .update(columnsFor(day, i))
        .eq('id', row.id)
        .eq('household_id', householdId),
    )
  }

  const extra = days.slice(keep).map((day, offset) => ({
    ...columnsFor(day, keep + offset),
    household_id: householdId,
    created_by: auth.userId,
  }))
  if (extra.length > 0) writes.push(client.from('events').insert(extra).select('id'))

  const dropped = rows.slice(keep).map((row) => row.id)
  if (dropped.length > 0) {
    writes.push(client.from('events').delete().in('id', dropped).eq('household_id', householdId))
  }

  const results = await Promise.all(writes)
  if (results.some((result) => result.error)) {
    calendar.error = strings.calendar.saveFailed
    await loadEvents()
    return false
  }

  // The ids that now make up the run: the ones kept, plus whatever was
  // inserted. Read back rather than assembled, because the inserts' ids are
  // the database's to hand out.
  const { data: after } = await client
    .from('events')
    .select('id')
    .eq('household_id', householdId)
    .eq(seriesId === null ? 'id' : 'series_id', seriesId ?? existing.id)

  await setAttendees(
    ((after ?? []) as { id: string }[]).map((row) => row.id),
    clean.attendees,
  )

  await loadEvents()
  await loadTombstones()
  return true
}

/**
 * Replaces the attendee list on one event, or on every occurrence of a series.
 *
 * The ids are *people* since round 11.2, not accounts — which is the whole
 * point of that round: a child can be on the list without having a phone.
 *
 * Delete-then-insert rather than a diff: the list is at most a handful of rows
 * and working out which two changed costs more code than rewriting all of them.
 * Two statements whatever the number of events, for the same reason the insert
 * above is one.
 */
async function setAttendees(
  eventIds: readonly string[],
  personIds: readonly string[],
): Promise<void> {
  if (!supabase || !household.id || eventIds.length === 0) return

  await supabase.from('event_attendees').delete().in('event_id', eventIds)

  if (personIds.length === 0) return

  await supabase.from('event_attendees').insert(
    eventIds.flatMap((eventId) =>
      personIds.map((personId) => ({
        event_id: eventId,
        person_id: personId,
        household_id: household.id,
      })),
    ),
  )
}

/**
 * Removes an event, or every occurrence of its series.
 *
 * §4.3: *"Deleting asks: this one, or all of them?"* — the asking happens in
 * the sheet; this is the half that does it. Every row deleted leaves a
 * tombstone by trigger, so ten occurrences leave ten, and the Google push has
 * exactly what it needs to take ten events off both phones.
 */
export async function removeEvent(id: string, scope: EditScope = 'one'): Promise<boolean> {
  if (!supabase || !household.id) return false

  const existing = calendar.events.find((event) => event.id === id) ?? null
  const seriesId = existing?.seriesId ?? null
  const wholeSeries = scope === 'series' && seriesId !== null

  const query = supabase.from('events').delete().eq('household_id', household.id)
  const { error } = await (wholeSeries ? query.eq('series_id', seriesId) : query.eq('id', id))

  if (error) {
    calendar.error = strings.calendar.deleteFailed
    return false
  }

  // Dropped locally straight away. The delete is the one write worth being
  // optimistic about: the rows are gone on the server, and waiting for realtime
  // to say so leaves the card sitting there looking like the tap missed.
  calendar.events = calendar.events.filter((event) =>
    wholeSeries ? event.seriesId !== seriesId : event.id !== id,
  )
  await loadTombstones()
  return true
}

/**
 * Puts back an event that was just removed — the Undo on the message.
 *
 * It comes back as a **new row with a new id**, not the old one. The old id has
 * already left a tombstone telling both phones to take it out of Google, and an
 * id that is both deleted and alive is a race nobody wins. To the household it
 * is the same event; to Google it is one removed and one added.
 *
 * Its place in a run is kept. A reminder whose moment has already gone is not
 * re-armed, because the server would see it as overdue and buzz straight away.
 *
 * Answers to "can you make this?" cannot come back — only the person who gave
 * one may write it — so the screen asks before removing those instead.
 */
export async function restoreEvent(event: CalendarEvent): Promise<boolean> {
  if (!supabase || !household.id || !auth.userId) return false

  const columns = draftColumns(draftFrom(event))
  const remindAt = columns.remind_at
  if (typeof remindAt === 'string' && remindAt <= new Date().toISOString()) {
    columns.remind_at = null
  }

  const { data, error } = await supabase
    .from('events')
    .insert({
      ...columns,
      household_id: household.id,
      created_by: auth.userId,
      done_at: event.doneAt,
      done_by: event.doneBy,
      series_id: event.seriesId,
      series_index: event.seriesIndex,
      series_count: event.seriesCount,
      series_rule: event.seriesRule,
    })
    .select('id')

  if (error || !data) {
    calendar.error = strings.calendar.saveFailed
    return false
  }

  await setAttendees(
    (data as { id: string }[]).map((row) => row.id),
    event.attendees,
  )
  await loadEvents()
  return true
}

/** Ticks a reminder off, or puts it back. Events have nothing to tick. */
export async function setDone(id: string, done: boolean): Promise<void> {
  if (!supabase || !household.id || !auth.userId) return

  const { error } = await supabase
    .from('events')
    .update({
      done_at: done ? new Date().toISOString() : null,
      done_by: done ? auth.userId : null,
    })
    .eq('id', id)
    .eq('household_id', household.id)

  if (error) {
    calendar.error = strings.calendar.saveFailed
    return
  }

  await loadEvents()
}

/* -------------------------------------------------------------------------- */
/* Confirmation                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Asks everyone else in the household to confirm.
 *
 * One RPC rather than "read the members, work out who isn't me, insert a row
 * each": one round trip on a phone that is usually on mobile data, and the
 * database is the thing that already knows who is in the household.
 */
export async function askToConfirm(eventId: string): Promise<boolean> {
  if (!supabase) return false

  const { error } = await supabase.rpc('ask_to_confirm', { event: eventId })

  if (error) {
    calendar.error = strings.calendar.askFailed
    return false
  }

  await loadEvents()
  return true
}

/** Answers a request. Yours only — the database refuses anyone else's row. */
export async function answerConfirmation(eventId: string, answer: 'yes' | 'no'): Promise<void> {
  if (!supabase || !auth.userId) return

  const { error } = await supabase
    .from('event_confirmations')
    .update({ answer, answered_at: new Date().toISOString() })
    .eq('event_id', eventId)
    .eq('user_id', auth.userId)

  if (error) {
    calendar.error = strings.calendar.answerFailed
    return
  }

  await loadEvents()
}

/**
 * Withdraws the question, putting the event back to plain.
 *
 * Also what an edit uses when the time or place moved: the old answers are
 * about a different evening, so they are cleared and the question re-asked
 * rather than left standing as a yes to something that is no longer true.
 */
export async function unaskConfirmation(eventId: string): Promise<void> {
  if (!supabase || !household.id) return

  await supabase.from('event_confirmations').delete().eq('event_id', eventId)
  await supabase
    .from('events')
    .update({ confirm_requested: false })
    .eq('id', eventId)
    .eq('household_id', household.id)

  await loadEvents()
}

/** Clears state on sign-out so nothing leaks into the next session. */
export function clearCalendar(): void {
  calendar.events = []
  calendar.tombstones = []
  calendar.error = null
  calendar.loading = false
  calendar.loaded = false
  calendar.from = todayKey()
  calendar.to = todayKey()
}

/** A day key from the URL, or today. Used by the screen's deep link. */
export function dayFromHash(value: string | null): string {
  return isDayKey(value) ? value : todayKey()
}
