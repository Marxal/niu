/*
 * What each control in the event sheet does to the thing being written.
 *
 * Pure and tested. The sheet used to hold this arithmetic itself, tangled up
 * with inputs and bindings; out here each rule is one function that takes a
 * draft and gives back another.
 *
 * ## The two rules people notice
 *
 * **Moving the start keeps the length.** Round 19 made the end follow the start
 * by exactly an hour, which fixed ends landing before starts but quietly
 * shortened a two-hour dinner every time it moved. The length it already had is
 * the better guess; an hour is only for when there was none.
 *
 * **Whatever you did last wins.** `applyQuickAdd` lays the typed words over the
 * draft, but skips anything in `touched`. Type "Thursday", then pick Friday, and
 * it is Friday, and stays Friday while you finish the title. Type a different
 * day after that and the typing wins again; event-form.svelte.ts keeps score.
 */

import { type EventDraft, type EventKind, DEFAULT_START_TIME } from './calendar'
import { addDays, addMinutesToTime, daysBetween, minutesOfDay } from './dates'
import { type QuickAdd, quickSpan } from './quick-add'
import { clampCount, DEFAULT_REPEAT_COUNT } from './recurrence'

/** How long something lasts when nobody has said. What Google assumes too. */
export const DEFAULT_MINUTES = 60

/** The groups of fields a hand edit can claim from the typed title. */
export type Touched = 'day' | 'time' | 'repeat' | 'who'

/** Minutes from start to end, days included, or null without both ends. */
export function draftMinutes(draft: EventDraft): number | null {
  const start = minutesOfDay(draft.startTime)
  const end = minutesOfDay(draft.endTime)
  if (start === null || end === null) return null
  const total = daysBetween(draft.startsOn, draft.endsOn) * 1440 + end - start
  return total > 0 ? total : null
}

function withTimes(draft: EventDraft, start: string, minutes: number): EventDraft {
  const end = addMinutesToTime(start, minutes)
  return { ...draft, startTime: start, endTime: end.time, endsOn: addDays(draft.startsOn, end.days) }
}

/** A new first day; a three-day trip is still three days. */
export function moveStartDay(draft: EventDraft, day: string): EventDraft {
  const span = Math.max(0, daysBetween(draft.startsOn, draft.endsOn))
  return { ...draft, startsOn: day, endsOn: addDays(day, span) }
}

/** A new last day, never before the first. */
export function moveEndDay(draft: EventDraft, day: string): EventDraft {
  return { ...draft, endsOn: day < draft.startsOn ? draft.startsOn : day }
}

/**
 * A new start time, with the end carried along.
 *
 * A task has no end to carry: it is a thing to do at five, not from five to
 * six. One that already had an end keeps its length like anything else.
 */
export function moveStartTime(draft: EventDraft, time: string): EventDraft {
  if (draft.kind === 'reminder' && draft.endTime === null) return { ...draft, startTime: time }
  return withTimes(draft, time, draftMinutes(draft) ?? DEFAULT_MINUTES)
}

/** All day on, or back to a time. `start` is what an untimed one becomes. */
export function setAllDay(draft: EventDraft, on: boolean, start = DEFAULT_START_TIME): EventDraft {
  if (on) return { ...draft, startTime: null, endTime: null }
  if (draft.kind === 'reminder') return { ...draft, startTime: start, endTime: null }
  // A trip that gains a time keeps its last day; only a single day may roll over.
  if (draft.endsOn > draft.startsOn) {
    return { ...draft, startTime: start, endTime: addMinutesToTime(start, DEFAULT_MINUTES).time }
  }
  return withTimes(draft, start, DEFAULT_MINUTES)
}

/** Switching between event and task halfway through, keeping what still fits. */
export function setKind(draft: EventDraft, kind: EventKind, timeIsMine: boolean, start?: string): EventDraft {
  if (draft.kind === kind) return draft
  const next = { ...draft, kind }
  // An hour nobody chose is a default, and the two kinds have different ones.
  if (!timeIsMine) {
    return kind === 'reminder'
      ? { ...next, startTime: null, endTime: null, endsOn: next.startsOn }
      : setAllDay(next, false, start)
  }
  if (next.startTime === null) return next
  return kind === 'reminder'
    ? { ...next, endTime: null, endsOn: next.startsOn }
    : withTimes(next, next.startTime, DEFAULT_MINUTES)
}

/** True when a hand-set end lands at or before the start. */
export function endsTooEarly(draft: EventDraft): boolean {
  const start = minutesOfDay(draft.startTime)
  const end = minutesOfDay(draft.endTime)
  if (start === null || end === null || draft.endsOn > draft.startsOn) return false
  return end <= start
}

/** The typed words laid over the draft. See the header for what wins. */
export function applyQuickAdd(
  draft: EventDraft,
  read: QuickAdd,
  touched: ReadonlySet<Touched>,
): EventDraft {
  let next: EventDraft = { ...draft, title: read.title }

  if (read.day !== null && !touched.has('day')) {
    next = moveStartDay(next, read.day)
    if (read.endDay !== null) next.endsOn = addDays(read.day, quickSpan(read))
    // "Cabin 26-30 dec" is five days, not five days from midday to one.
    if (read.endDay !== null && read.startTime === null && !touched.has('time')) {
      next = setAllDay(next, true)
    }
  }

  if (!touched.has('time')) {
    if (read.startTime !== null) {
      const start = minutesOfDay(read.startTime) ?? 0
      const end = minutesOfDay(read.endTime)
      const manyDays = read.endDay !== null
      if (end !== null) {
        next = { ...next, startTime: read.startTime, endTime: read.endTime }
        if (!manyDays) next.endsOn = addDays(next.startsOn, end <= start ? 1 : 0)
      } else if (next.kind === 'reminder') {
        next = { ...next, startTime: read.startTime, endTime: null }
      } else if (manyDays) {
        next = { ...next, startTime: read.startTime, endTime: read.startTime }
      } else {
        next = withTimes(next, read.startTime, read.minutes ?? draftMinutes(draft) ?? DEFAULT_MINUTES)
      }
    } else if (read.minutes !== null && next.startTime !== null && next.kind === 'event') {
      next = withTimes(next, next.startTime, read.minutes)
    }
  }

  if (read.repeat !== null && !touched.has('repeat')) {
    next.repeat = read.repeat
    next.repeatCount = clampCount(read.repeatCount ?? DEFAULT_REPEAT_COUNT)
  }

  if (read.personIds.length > 0 && !touched.has('who')) {
    next.attendees = [...new Set([...draft.attendees, ...read.personIds])]
  }

  return next
}
