import { describe, expect, it } from 'vitest'
import { fold, parseQuickAdd } from './quick-add'

/** A Wednesday. */
const TODAY = '2026-12-23'

const PEOPLE = [
  { id: 'm', name: 'Marta' },
  { id: 'p', name: 'Pol Junior' },
  { id: 'x', name: null },
]

const read = (text: string) => parseQuickAdd(text, TODAY, PEOPLE)

/** The parts that matter, as one short line. */
function short(text: string): string {
  const r = read(text)
  const day = r.day === null ? '-' : r.endDay === null ? r.day : `${r.day}>${r.endDay}`
  const time = r.startTime === null ? '-' : r.endTime === null ? r.startTime : `${r.startTime}>${r.endTime}`
  return `${r.title}|${day}|${time}`
}

describe('fold', () => {
  it('keeps the length, so positions carry over', () => {
    for (const text of ['Demà a les 18', 'På lördag', 'Mañana 🎂 fiesta', 'İstanbul']) {
      expect(fold(text)).toHaveLength(text.length)
    }
  })
})

describe('days', () => {
  it.each([
    ['Dinner tomorrow', 'Dinner|2026-12-24|-'],
    ['Dinner Thursday', 'Dinner|2026-12-24|-'],
    ['Dinner on Wednesday', 'Dinner|2026-12-30|-'],
    ['Dinner next Thursday', 'Dinner|2026-12-31|-'],
    ['Sopar demà', 'Sopar|2026-12-24|-'],
    ['Sopar demà passat', 'Sopar|2026-12-25|-'],
    ['Dentista el dilluns', 'Dentista|2026-12-28|-'],
    ['Cena mañana', 'Cena|2026-12-24|-'],
    ['Cena el jueves que viene', 'Cena|2026-12-24|-'],
    ['Middag imorgon', 'Middag|2026-12-24|-'],
    ['Middag på lördag', 'Middag|2026-12-26|-'],
    ['Passport in 2 weeks', 'Passport|2027-01-06|-'],
    ['Tandläkare om 3 dagar', 'Tandläkare|2026-12-26|-'],
    ['Movie tonight', 'Movie|2026-12-23|-'],
  ])('%s', (text, want) => expect(short(text)).toBe(want))
})

describe('dates', () => {
  it.each([
    ['Party 24 dec', 'Party|2026-12-24|-'],
    ['Party 3 January', 'Party|2027-01-03|-'],
    ['Party on the 3rd of January', 'Party|2027-01-03|-'],
    ['Party Jan 3', 'Party|2027-01-03|-'],
    ['Festa 3 de gener', 'Festa|2027-01-03|-'],
    ["Festa 3 d'abril", 'Festa|2027-04-03|-'],
    ['Fest 6 januari 2028', 'Fest|2028-01-06|-'],
    ['Party 24/12', 'Party|2026-12-24|-'],
    ['Party Thursday 24 Dec', 'Party|2026-12-24|-'],
    ['Cabin 26-30 dec', 'Cabin|2026-12-26>2026-12-30|-'],
    ['Cabin Friday to Sunday', 'Cabin|2026-12-25>2026-12-27|-'],
  ])('%s', (text, want) => expect(short(text)).toBe(want))

  it('refuses a day that does not exist', () => {
    expect(read('Party 31 feb').day).toBeNull()
    expect(read('Party 45 dec').day).toBeNull()
  })
})

describe('times', () => {
  it.each([
    ['Dinner 18:30', 'Dinner|-|18:30'],
    ['Middag 18.30', 'Middag|-|18:30'],
    ['Sopar 21h', 'Sopar|-|21:00'],
    ['Sopar 21h30', 'Sopar|-|21:30'],
    ['Dinner 6pm', 'Dinner|-|18:00'],
    ['Dinner at 6:30 pm', 'Dinner|-|18:30'],
    ['Dinner at 7', 'Dinner|-|19:00'],
    ['Breakfast at 9', 'Breakfast|-|09:00'],
    ['Flight at 7 in the morning', 'Flight|-|07:00'],
    ['Sopar a les 8 del vespre', 'Sopar|-|20:00'],
    ['Cena a las 21', 'Cena|-|21:00'],
    ['Möte kl 6', 'Möte|-|06:00'],
    ['Möte kl. 18', 'Möte|-|18:00'],
    ['Dinner 18:30-20:00', 'Dinner|-|18:30>20:00'],
    ['Dinner 6-8pm', 'Dinner|-|18:00>20:00'],
    ['Meeting from 9 to 11', 'Meeting|-|09:00>11:00'],
    ['Thursday 18:30 dinner', 'Dinner|2026-12-24|18:30'],
    ['Dentist Monday at 9', 'Dentist|2026-12-28|09:00'],
    ['Dentist at 9 Monday', 'Dentist|2026-12-28|09:00'],
  ])('%s', (text, want) => expect(short(text)).toBe(want))

  it('reads how long separately from when', () => {
    expect(read('Swimming 17:00 2h')).toMatchObject({ title: 'Swimming', startTime: '17:00', minutes: 120 })
    expect(read('Call for 45 min')).toMatchObject({ title: 'Call', startTime: null, minutes: 45 })
  })
})

describe('repeating', () => {
  it('reads the rhythm, the day and the count', () => {
    expect(read('Gym every Sunday 10:00')).toMatchObject({
      title: 'Gym', repeat: 'weekly', day: '2026-12-27', startTime: '10:00',
    })
    expect(read('Piano cada dijous 12 vegades')).toMatchObject({
      title: 'Piano', repeat: 'weekly', repeatCount: 12, day: '2026-12-24',
    })
    expect(read('Bins every 2 weeks')).toMatchObject({ title: 'Bins', repeat: 'fortnightly' })
    expect(read('Hyra varje månad')).toMatchObject({ title: 'Hyra', repeat: 'monthly', day: null })
  })
})

describe('people', () => {
  it('notices a name and leaves it in the title', () => {
    expect(read('Dinner with marta tomorrow')).toMatchObject({
      title: 'Dinner with marta', personIds: ['m'],
    })
    expect(read("Pol's dentist")).toMatchObject({ personIds: ['p'], found: false })
    expect(read('Polish shoes').personIds).toEqual([])
  })
})

describe('staying quiet when it is doubtful', () => {
  it.each([
    'Sun cream', 'Weekly shop', 'Shop at 12 Main Street', 'Coffee 3.50 eur', 'Coffee 3,50',
    'Kids 7-9', 'Buy 1/2 watermelon', 'Room 101', "Monday's homework", 'Mar i muntanya',
    'Fri kväll', 'Buy 2 kg potatoes', 'May the force', 'Call Domenica',
  ])('%s', (text) => {
    const r = read(text)
    expect(r.found).toBe(false)
    expect(r.title).toBe(text)
  })

  it('gives an empty title, not a wrong one, when only a day was typed', () => {
    expect(read('Thursday').title).toBe('')
  })
})

describe('the examples in the round 24 test steps', () => {
  it('reads both the way the roadmap says', () => {
    expect(parseQuickAdd('Test tomorrow every week', '2026-12-23', [])).toMatchObject({
      title: 'Test',
      day: '2026-12-24',
      repeat: 'weekly',
    })
    expect(parseQuickAdd('Dinner friday 18:30', '2026-12-23', [])).toMatchObject({
      title: 'Dinner',
      day: '2026-12-25',
      startTime: '18:30',
    })
  })
})
