/*
 * Three questions asked of the events you already have. Pure, and tested.
 *
 *   sameAsBefore   "Gym" again — what was it last time?
 *   clashes        is anybody already busy then?
 *   searchEvents   when was the dentist?
 *
 * All three read the events already in memory (three months back, a year
 * forward), so none of them costs a request and all of them answer as you type.
 */

import { type CalendarEvent, type EventDraft, isMultiDay, sortEvents } from './calendar'
import { daysBetween, minutesOfDay } from './dates'
import { fold } from './quick-add'

function wordsOf(text: string): string[] {
  return fold(text).split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '')
}

/* -------------------------------------------------------------------------- */
/* Same as last time                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Past titles matching what is being typed, each as its most recent event.
 *
 * Every word typed has to begin a word of the title, so "den" finds Dentist and
 * "tist" does not. Most-used first: something written ten times is likelier to
 * be what you mean than something written once.
 */
export function sameAsBefore(
  events: readonly CalendarEvent[],
  typed: string,
  kind: CalendarEvent['kind'],
  limit = 3,
): CalendarEvent[] {
  const wanted = wordsOf(typed)
  if (wanted.join('').length < 2) return []

  const groups = new Map<string, { latest: CalendarEvent; times: number }>()
  for (const event of events) {
    if (event.kind !== kind) continue
    const have = wordsOf(event.title)
    if (!wanted.every((word) => have.some((w) => w.startsWith(word)))) continue

    const key = have.join(' ')
    const group = groups.get(key)
    if (group === undefined) groups.set(key, { latest: event, times: 1 })
    else {
      group.times += 1
      if (event.startsOn > group.latest.startsOn) group.latest = event
    }
  }

  return [...groups.values()]
    .sort((a, b) => b.times - a.times || b.latest.startsOn.localeCompare(a.latest.startsOn))
    .slice(0, limit)
    .map((group) => group.latest)
}

/* -------------------------------------------------------------------------- */
/* Clashes                                                                     */
/* -------------------------------------------------------------------------- */

type Timed = Pick<
  CalendarEvent,
  'startsOn' | 'endsOn' | 'startTime' | 'endTime' | 'attendees'
>

/** Minutes from the draft's first day, so two days compare as one line. */
function interval(item: Timed, origin: string): [number, number] | null {
  const start = minutesOfDay(item.startTime)
  if (start === null) return null
  const from = daysBetween(origin, item.startsOn) * 1440 + start
  const end = minutesOfDay(item.endTime)
  // No end is an hour, which is also what the Google push assumes.
  const to = end === null ? from + 60 : daysBetween(origin, item.endsOn) * 1440 + end
  return [from, Math.max(to, from + 1)]
}

/** Nobody picked means everybody (NIU.md §4.3), so it overlaps with anyone. */
function sharesSomebody(a: readonly string[], b: readonly string[]): boolean {
  return a.length === 0 || b.length === 0 || a.some((id) => b.includes(id))
}

/**
 * What is already on when this would be, for at least one of the same people.
 *
 * Tasks never clash: they are things to do, not places to be. An all-day event
 * counts only if it lasts several days — a birthday does not stop you going to
 * the dentist, and being at the cabin does.
 */
export function clashes(
  events: readonly CalendarEvent[],
  draft: EventDraft,
  selfId: string | null = null,
): CalendarEvent[] {
  if (draft.kind !== 'event') return []
  const mine = interval(draft, draft.startsOn)

  return sortEvents(
    events.filter((event) => {
      if (event.id === selfId || event.kind !== 'event') return false
      if (event.startsOn > draft.endsOn || event.endsOn < draft.startsOn) return false
      if (!sharesSomebody(event.attendees, draft.attendees)) return false

      const theirs = interval(event, draft.startsOn)
      if (theirs === null) return isMultiDay(event)
      if (mine === null) return false
      return theirs[0] < mine[1] && mine[0] < theirs[1]
    }),
  )
}

/* -------------------------------------------------------------------------- */
/* Search and the list                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Events matching every word typed, in the title, the place, the note or the
 * name of anyone going. What is coming first, then what has been, newest first.
 */
export function searchEvents(
  events: readonly CalendarEvent[],
  typed: string,
  today: string,
  nameOf: (personId: string) => string,
): { ahead: CalendarEvent[]; behind: CalendarEvent[] } {
  const wanted = wordsOf(typed)
  if (wanted.length === 0) return { ahead: [], behind: [] }

  const hits = events.filter((event) => {
    const have = wordsOf(
      [event.title, event.location ?? '', event.notes ?? '', ...event.attendees.map(nameOf)].join(' '),
    )
    return wanted.every((word) => have.some((w) => w.startsWith(word)))
  })

  const byDay = (a: CalendarEvent, b: CalendarEvent) => a.startsOn.localeCompare(b.startsOn)
  const sorted = sortEvents(hits).sort(byDay)
  return {
    ahead: sorted.filter((event) => event.endsOn >= today),
    behind: sorted.filter((event) => event.endsOn < today).reverse(),
  }
}

export interface AgendaDay {
  day: string
  events: CalendarEvent[]
}

/**
 * Every day from today that has something on it.
 *
 * Something lasting several days appears once, on its first day — or on today
 * if it is already under way. Seven rows saying "cabin" would bury the week.
 * Finished tasks are left out: this is the list of what is still ahead.
 */
export function agendaDays(events: readonly CalendarEvent[], today: string): AgendaDay[] {
  const days = new Map<string, CalendarEvent[]>()
  for (const event of sortEvents(events)) {
    if (event.endsOn < today || event.doneAt !== null) continue
    const day = event.startsOn < today ? today : event.startsOn
    const bucket = days.get(day)
    if (bucket) bucket.push(event)
    else days.set(day, [event])
  }
  return [...days.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, list]) => ({ day, events: list }))
}
