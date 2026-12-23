import { describe, expect, it } from 'vitest'
import { type EventDraft, defaultStart, newDraft } from './calendar'
import {
  type Touched,
  applyQuickAdd,
  endsTooEarly,
  moveEndDay,
  moveStartDay,
  moveStartTime,
  setAllDay,
  setKind,
} from './draft-edit'
import { parseQuickAdd } from './quick-add'

const TODAY = '2026-12-23'
const event: EventDraft = newDraft('event', TODAY)
const task: EventDraft = newDraft('reminder', TODAY)

const typed = (text: string, base = event, touched: Touched[] = []) =>
  applyQuickAdd(base, parseQuickAdd(text, TODAY, [{ id: 'm', name: 'Marta' }]), new Set(touched))

describe('defaultStart', () => {
  it('is midday until midday has gone', () => {
    expect(defaultStart(TODAY, TODAY, 9 * 60)).toBe('12:00')
    expect(defaultStart(TODAY, TODAY, 16 * 60 + 20)).toBe('17:00')
    expect(defaultStart(TODAY, TODAY, 23 * 60 + 50)).toBe('22:00')
    expect(defaultStart('2026-12-24', TODAY, 16 * 60)).toBe('12:00')
  })
})

describe('moving things', () => {
  const trip: EventDraft = { ...event, endsOn: '2026-12-25' }

  it('keeps how long it is', () => {
    expect(moveStartDay(trip, '2027-01-04')).toMatchObject({ startsOn: '2027-01-04', endsOn: '2027-01-06' })
    const dinner: EventDraft = { ...event, startTime: '18:00', endTime: '20:30' }
    expect(moveStartTime(dinner, '19:00')).toMatchObject({ startTime: '19:00', endTime: '21:30' })
  })

  it('carries the end over midnight', () => {
    expect(moveStartTime(event, '23:30')).toMatchObject({ endTime: '00:30', endsOn: '2026-12-24' })
  })

  it('comes back from midnight to one day', () => {
    expect(moveStartTime(moveStartTime(event, '23:30'), '20:00')).toMatchObject({
      endTime: '21:00', endsOn: TODAY,
    })
  })

  it('falls back to an hour when the end made no sense', () => {
    expect(moveStartTime({ ...event, endTime: '08:00' }, '10:00').endTime).toBe('11:00')
  })

  it('never ends before it starts', () => {
    expect(moveEndDay(event, '2026-12-01').endsOn).toBe(TODAY)
    expect(endsTooEarly({ ...event, endTime: '11:00' })).toBe(true)
    expect(endsTooEarly({ ...event, endTime: '11:00', endsOn: '2026-12-24' })).toBe(false)
  })

  it('gives a task a time without inventing an end', () => {
    expect(moveStartTime(task, '17:00')).toMatchObject({ startTime: '17:00', endTime: null })
    expect(setAllDay(task, false, '17:00')).toMatchObject({ startTime: '17:00', endTime: null })
  })
})

describe('setKind', () => {
  it('swaps one default for the other', () => {
    expect(setKind(event, 'reminder', false)).toMatchObject({ kind: 'reminder', startTime: null, endTime: null })
    expect(setKind(task, 'event', false, '17:00')).toMatchObject({ startTime: '17:00', endTime: '18:00' })
  })

  it('keeps an hour somebody chose', () => {
    const chosen = moveStartTime(event, '18:30')
    expect(setKind(chosen, 'reminder', true)).toMatchObject({ startTime: '18:30', endTime: null })
  })
})

describe('applyQuickAdd', () => {
  it('fills the whole thing in from one line', () => {
    expect(typed('Dinner with Marta Thursday 18:30')).toMatchObject({
      title: 'Dinner with Marta', startsOn: '2026-12-24', endsOn: '2026-12-24',
      startTime: '18:30', endTime: '19:30', attendees: ['m'],
    })
  })

  it('makes a range of days an all-day thing', () => {
    expect(typed('Cabin 26-30 dec')).toMatchObject({
      startsOn: '2026-12-26', endsOn: '2026-12-30', startTime: null, endTime: null,
    })
  })

  it('reads a length and an evening past midnight', () => {
    expect(typed('Swimming 17:00 2h')).toMatchObject({ startTime: '17:00', endTime: '19:00' })
    expect(typed('Party 22:00-02:00')).toMatchObject({ endTime: '02:00', endsOn: '2026-12-24' })
  })

  it('leaves a task with a start and nothing more', () => {
    expect(typed('Call the bank 9:15', task)).toMatchObject({ startTime: '09:15', endTime: null })
  })

  it('never overrules a hand', () => {
    const picked = moveStartDay(event, '2026-12-25')
    expect(typed('Dinner Thursday 18:30', picked, ['day'])).toMatchObject({
      title: 'Dinner', startsOn: '2026-12-25', startTime: '18:30',
    })
    expect(typed('Dinner Thursday 18:30', event, ['time']).startTime).toBe('12:00')
    expect(typed('Dinner with Marta', event, ['who']).attendees).toEqual([])
  })

  it('changes nothing it was not told about', () => {
    expect(typed('Dinner')).toEqual({ ...event, title: 'Dinner' })
  })

  it('sets a run', () => {
    expect(typed('Gym every sunday 10:00 x12')).toMatchObject({
      repeat: 'weekly', repeatCount: 12, startsOn: '2026-12-27',
    })
  })
})
