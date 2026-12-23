/*
 * What is being written in the event sheet, while it is being written.
 *
 * Three layers, and keeping them apart is the point:
 *
 *   manual   what you set yourself — the title exactly as typed, and any field
 *            you changed by hand
 *   read     what the title was understood to mean (quick-add.ts), worked out
 *            fresh on every letter
 *   draft    the second laid over the first — what the sheet shows, and what
 *            Save saves
 *
 * Because `read` is worked out rather than written into the draft, deleting the
 * word "Thursday" puts the day back where it was. Nothing has to be undone.
 *
 * `touched` is how "whatever you did last wins" is kept. Setting a field by
 * hand claims it; typing a *different* day or time afterwards gives it back.
 *
 * Titles are only read on something new. Fixing a typo in an event called
 * "Thursday club" must not move it to Thursday.
 */

import {
  type CalendarEvent,
  type EventDraft,
  type EventKind,
  defaultStart,
  draftFrom,
  isSeries,
  newDraft,
  seriesShapeChanged,
} from './calendar'
import { calendar } from './calendar.svelte'
import { clock } from './clock.svelte'
import { addDays, addMinutesToTime, daysBetween } from './dates'
import {
  type Touched,
  DEFAULT_MINUTES,
  applyQuickAdd,
  draftMinutes,
  setAllDay,
  setKind,
} from './draft-edit'
import { clashes, sameAsBefore } from './event-lookup'
import { people } from './people.svelte'
import { prefs } from './prefs.svelte'
import { parseQuickAdd } from './quick-add'
import { isNoChange } from './recurrence'

export class EventForm {
  /** Null when writing a new one. */
  readonly event: CalendarEvent | null
  readonly original: EventDraft

  manual: EventDraft
  /** Set by "keep my words": the title is a title and nothing else. */
  asTyped = $state(false)
  touched = $state.raw<ReadonlySet<Touched>>(new Set())
  /** The title a "same as last time" was taken from, so it stops offering. */
  reused = $state<string | null>(null)

  read = $derived.by(() =>
    this.event === null && !this.asTyped
      ? parseQuickAdd(this.manual.title, clock.today, people.list)
      : null,
  )

  draft = $derived.by(() =>
    this.read === null ? this.manual : applyQuickAdd(this.manual, this.read, this.touched),
  )

  /** What was typed was understood as more than a title. */
  understood = $derived(this.read?.found === true)

  suggestions = $derived.by(() => {
    if (this.event !== null || this.draft.title === this.reused) return []
    return sameAsBefore(calendar.events, this.draft.title, this.draft.kind)
  })

  busy = $derived.by(() => clashes(calendar.events, this.draft, this.event?.id ?? null))

  /** Whether closing would lose something. */
  dirty = $derived.by(() => {
    if (this.event === null) {
      // Against what it opened with, so a copy nobody has touched closes quietly.
      const { title, location, notes } = this.original
      return (
        this.manual.title.trim() !== title.trim() ||
        this.manual.location.trim() !== location.trim() ||
        this.manual.notes.trim() !== notes.trim()
      )
    }
    return (
      !isNoChange(this.original, this.draft) ||
      this.draft.askConfirm !== this.original.askConfirm ||
      this.reshapes
    )
  })

  /** Whether saving would change how many there are — which can only ever mean
   *  the whole run, so there is no "this one or all" to ask. */
  reshapes = $derived.by(() => this.event !== null && seriesShapeChanged(this.event, this.draft))

  /** Whether "this one, or all of them?" is a real question for this save. */
  asksScope = $derived.by(
    () =>
      this.event !== null &&
      isSeries(this.event) &&
      !this.reshapes &&
      !isNoChange(this.original, this.draft),
  )

  constructor(event: CalendarEvent | null, start: EventDraft) {
    this.event = event
    this.original = start
    this.manual = $state({ ...start })
  }

  static open(event: CalendarEvent): EventForm {
    return new EventForm(event, draftFrom(event))
  }

  static blank(kind: EventKind, day: string): EventForm {
    return new EventForm(null, newDraft(kind, day, prefs.askConfirm, startFor(day)))
  }

  /**
   * The same thing again, a week on — or the first such day still ahead.
   *
   * A copy on its own date is never what anyone wants, and the same weekday is
   * the likeliest next one. A copy of one of a run is a one-off.
   */
  static copyOf(event: CalendarEvent): EventForm {
    const draft = draftFrom(event)
    const behind = Math.max(0, daysBetween(event.startsOn, clock.today))
    const by = Math.max(1, Math.ceil(behind / 7)) * 7
    const form = new EventForm(null, {
      ...draft,
      startsOn: addDays(draft.startsOn, by),
      endsOn: addDays(draft.endsOn, by),
      repeat: 'none',
      askConfirm: prefs.askConfirm,
    })
    // The words are somebody's finished title, not something to read.
    form.asTyped = true
    form.reused = draft.title
    return form
  }

  type(title: string): void {
    const before = this.read
    this.manual.title = title
    if (title.trim() === '') this.asTyped = false

    const after = this.read
    if (after === null) return
    const keep = new Set(this.touched)
    if (after.day !== null && after.day !== before?.day) keep.delete('day')
    if (after.startTime !== null && after.startTime !== before?.startTime) keep.delete('time')
    if (after.repeat !== null && after.repeat !== before?.repeat) keep.delete('repeat')
    if (keep.size !== this.touched.size) this.touched = keep
  }

  /** A change made with a control. `next` is built from `draft`. */
  set(next: EventDraft, ...claimed: Touched[]): void {
    this.manual = { ...next, title: this.manual.title }
    if (claimed.length > 0) this.touched = new Set([...this.touched, ...claimed])
  }

  switchKind(kind: EventKind): void {
    const chosen = this.touched.has('time') || this.read?.startTime != null
    this.set(setKind(this.draft, kind, chosen, startFor(this.draft.startsOn)))
  }

  allDay(on: boolean): void {
    this.set(setAllDay(this.draft, on, startFor(this.draft.startsOn)), 'time')
  }

  toggleWho(personId: string): void {
    const now = this.draft.attendees
    const attendees = now.includes(personId)
      ? now.filter((id) => id !== personId)
      : [...now, personId]
    this.set({ ...this.draft, attendees }, 'who')
  }

  keepWords(): void {
    this.asTyped = true
  }

  /**
   * Everything the last one had, on the day already chosen. A time already
   * typed or picked stays; the length comes from last time either way.
   */
  sameAs(event: CalendarEvent): void {
    const last = draftFrom(event)
    const now = this.draft
    const chosen = this.touched.has('time') || this.read?.startTime != null
    const start = chosen ? now.startTime : last.startTime
    const minutes = draftMinutes(last) ?? DEFAULT_MINUTES
    const end = start === null ? null : addMinutesToTime(start, minutes)
    const span = daysBetween(last.startsOn, last.endsOn)

    this.reused = last.title
    this.manual = {
      ...now,
      title: last.title,
      startTime: start,
      endTime: last.endTime === null && last.startTime !== null ? null : (end?.time ?? null),
      endsOn: addDays(now.startsOn, end === null ? span : end.days),
      location: now.location || last.location,
      colour: last.colour,
      attendees: now.attendees.length > 0 ? now.attendees : last.attendees,
      remind: now.remind ?? last.remind,
    }
    this.asTyped = true
  }
}

function startFor(day: string): string {
  return defaultStart(day, clock.today, clock.minutes)
}
