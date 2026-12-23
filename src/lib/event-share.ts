/*
 * An event as a message you can send to somebody who does not have Niu.
 *
 * Inside the household nothing needs sharing: everyone already sees everything.
 * This is for grandma and the other parents, and what they need is the words
 * plus a way to get it into their own calendar.
 *
 * ## The link
 *
 * It opens Google Calendar with the event filled in, ready to save. That
 * address format is what every "Add to Google Calendar" button on the web uses,
 * but Google does not document it, so the message is written to be complete
 * without it: if the link ever stops working, the text still says everything.
 *
 * ## The note is left out, on purpose
 *
 * Notes are written to the household ("present is in the wardrobe"). The person
 * being sent the message is by definition somebody outside it.
 *
 * Pure and tested. The share panel itself is opened by the screen.
 */

import { type CalendarEvent, isMultiDay } from './calendar'
import { addDays, addMinutesToTime, dateRange, localInstant, longDate, timeLabel, weekdayName } from './dates'

const CALENDAR_LINK = 'https://calendar.google.com/calendar/render'

/** `2026-12-24T17:30:00.000Z` → `20261224T173000Z`. */
function stamp(iso: string): string {
  return iso.replace(/[-:]|\.\d{3}/g, '')
}

/** The two dates Google wants. All-day ends are exclusive there, not here. */
function dates(event: CalendarEvent): string {
  if (event.startTime === null) {
    return `${event.startsOn.replace(/-/g, '')}/${addDays(event.endsOn, 1).replace(/-/g, '')}`
  }
  const start = localInstant(event.startsOn, event.startTime)
  if (event.endTime !== null) return `${stamp(start)}/${stamp(localInstant(event.endsOn, event.endTime))}`
  const end = addMinutesToTime(event.startTime, 60)
  return `${stamp(start)}/${stamp(localInstant(addDays(event.endsOn, end.days), end.time))}`
}

export function calendarLink(event: CalendarEvent): string {
  const query = new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates: dates(event) })
  if (event.location) query.set('location', event.location)
  return `${CALENDAR_LINK}?${query.toString()}`
}

/** "Thursday 24 December, 18:30 – 21:00" — or a range, for a trip. */
export function shareWhen(event: CalendarEvent): string {
  const day = isMultiDay(event)
    ? dateRange(event.startsOn, event.endsOn)
    : `${weekdayName(event.startsOn)} ${longDate(event.startsOn)}`
  const time = timeLabel(event.startTime, event.endTime)
  return time === '' ? day : `${day}, ${time}`
}

export function shareText(event: CalendarEvent, linkLabel: string): string {
  const lines = [event.title, shareWhen(event)]
  if (event.location) lines.push(event.location)
  lines.push('', `${linkLabel} ${calendarLink(event)}`)
  return lines.join('\n')
}
