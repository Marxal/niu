import { describe, expect, it } from 'vitest'
import { type CalendarEvent, type EventDraft, newDraft } from './calendar'
import { agendaDays, clashes, sameAsBefore, searchEvents } from './event-lookup'
import { calendarLink, shareText, shareWhen } from './event-share'

const DAY = '2026-12-23'

function event(over: Partial<CalendarEvent> = {}): CalendarEvent {
  const startsOn = over.startsOn ?? DAY
  return {
    id: over.title ?? 'x', kind: 'event', title: 'Dinner', startsOn, endsOn: startsOn,
    startTime: '18:00', endTime: '20:00', location: null, notes: null, colour: 'sky',
    confirmRequested: false, remindOffset: null, doneAt: null, doneBy: null, createdBy: 'me',
    updatedAt: '', attendees: [], confirmations: [], seriesId: null, seriesIndex: 0,
    seriesCount: 1, seriesRule: null, ...over,
  }
}

const draft = (over: Partial<EventDraft> = {}): EventDraft => ({
  ...newDraft('event', DAY), startTime: '19:00', endTime: '21:00', ...over,
})

const titles = (list: CalendarEvent[]) => list.map((e) => e.title)

describe('sameAsBefore', () => {
  const past = [
    event({ id: '1', title: 'Gym', startsOn: '2026-12-01', location: 'Old' }),
    event({ id: '2', title: 'gym', startsOn: '2026-12-08', location: 'New' }),
    event({ id: '3', title: 'Gymnastics show' }),
    event({ id: '4', title: 'Gymkhana', kind: 'reminder' }),
  ]

  it('gives the latest of each, most used first', () => {
    const found = sameAsBefore(past, 'gym', 'event')
    expect(found.map((e) => e.id)).toEqual(['2', '3'])
  })

  it('matches word beginnings, and waits for two letters', () => {
    expect(sameAsBefore(past, 'show', 'event')).toHaveLength(1)
    expect(sameAsBefore(past, 'nastics', 'event')).toHaveLength(0)
    expect(sameAsBefore(past, 'g', 'event')).toHaveLength(0)
  })
})

describe('clashes', () => {
  it('finds an overlap and lets back-to-back pass', () => {
    expect(clashes([event()], draft())).toHaveLength(1)
    expect(clashes([event()], draft({ startTime: '20:00' }))).toHaveLength(0)
  })

  it('only counts people in common, and nobody means everybody', () => {
    const hers = event({ attendees: ['a'] })
    expect(clashes([hers], draft({ attendees: ['b'] }))).toHaveLength(0)
    expect(clashes([hers], draft({ attendees: ['a', 'b'] }))).toHaveLength(1)
    expect(clashes([hers], draft())).toHaveLength(1)
  })

  it('counts a trip but not a birthday, and never a task or itself', () => {
    const allDay = { startTime: null, endTime: null }
    expect(clashes([event({ ...allDay, endsOn: '2026-12-26' })], draft())).toHaveLength(1)
    expect(clashes([event(allDay)], draft())).toHaveLength(0)
    expect(clashes([event({ kind: 'reminder' })], draft())).toHaveLength(0)
    expect(clashes([event({ id: 'me' })], draft(), 'me')).toHaveLength(0)
  })

  it('sees across midnight', () => {
    const late = event({ startsOn: '2026-12-22', endsOn: DAY, startTime: '22:00', endTime: '02:00' })
    expect(clashes([late], draft({ startTime: '01:00', endTime: '03:00' }))).toHaveLength(1)
    expect(clashes([late], draft())).toHaveLength(0)
  })
})

describe('searchEvents', () => {
  const all = [
    event({ title: 'Dentist', startsOn: '2026-11-01', attendees: ['p'] }),
    event({ title: 'Dentist again', startsOn: '2027-01-10' }),
    event({ title: 'Swimming', location: 'Valhallabadet' }),
  ]
  const find = (q: string) => searchEvents(all, q, DAY, () => 'Pol')

  it('splits what is coming from what has been', () => {
    expect(titles(find('dentist').ahead)).toEqual(['Dentist again'])
    expect(titles(find('dentist').behind)).toEqual(['Dentist'])
  })

  it('looks at places and people, and needs every word', () => {
    expect(titles(find('valhalla').ahead)).toEqual(['Swimming'])
    expect(titles(find('pol dent').behind)).toEqual(['Dentist'])
    expect(find('pol swimming').ahead).toEqual([])
  })
})

describe('agendaDays', () => {
  it('starts today, lists a trip once and leaves out what is done', () => {
    const days = agendaDays(
      [
        event({ title: 'Gone', startsOn: '2026-12-22' }),
        event({ title: 'Cabin', startsOn: '2026-12-21', endsOn: '2026-12-26' }),
        event({ title: 'Permit', kind: 'reminder', doneAt: 'x' }),
        event({ title: 'Later', startsOn: '2027-01-02' }),
      ],
      DAY,
    )
    expect(days.map((d) => [d.day, titles(d.events)])).toEqual([
      [DAY, ['Cabin']],
      ['2027-01-02', ['Later']],
    ])
  })
})

describe('sharing', () => {
  it('says the weekday, the date and the hours', () => {
    expect(shareWhen(event())).toBe('Wednesday 23 December, 18:00 – 20:00')
    expect(shareWhen(event({ startTime: null, endTime: null, endsOn: '2026-12-26' }))).toBe('23–26 Dec')
  })

  it('ends an all-day link the day after, as Google counts', () => {
    const link = new URL(calendarLink(event({ startTime: null, endTime: null, endsOn: '2026-12-26' })))
    expect(link.searchParams.get('dates')).toBe('20261223/20261227')
  })

  it('writes a timed link as the real moment', () => {
    const link = new URL(calendarLink(event({ title: 'Tea & cake #1', endTime: null })))
    const [from, to] = (link.searchParams.get('dates') ?? '').split('/')
    const start = new Date(2026, 11, 23, 18).toISOString().replace(/[-:]|\.\d{3}/g, '')
    const end = new Date(2026, 11, 23, 19).toISOString().replace(/[-:]|\.\d{3}/g, '')
    expect([from, to]).toEqual([start, end])
    expect(link.searchParams.get('text')).toBe('Tea & cake #1')
  })

  it('leaves the note out', () => {
    const text = shareText(event({ notes: 'present is in the wardrobe', location: 'Storgatan 4' }), 'Save it:')
    expect(text).toContain('Storgatan 4')
    expect(text).not.toContain('wardrobe')
  })
})
