/*
 * Reading "Dinner Thursday 18:30" the way a person would.
 *
 * Pure — no Svelte, no DOM — and heavily tested. NIU.md §11 deferred this until
 * the sheet had been used for a while and it was clear what typing would save.
 * What it saves is the slowest part of adding anything: two trips through
 * Android's date and clock pickers.
 *
 * ## Why it is safe to be wrong
 *
 * Nothing here happens behind your back. The sheet shows what was understood
 * the moment it is understood, the fields under it move at the same time, and
 * one tap says "no, I meant those words". So this file aims to be right about
 * the ordinary cases and to **stay quiet about anything doubtful**, rather than
 * to understand everything. The doubtful ones it refuses on purpose:
 *
 *   "Sun cream", "Fri kväll"   three-letter day names that are also words
 *   "Shop at 12 Main Street"   a number followed by a capital is an address
 *   "Coffee 3.50 eur"          a price, not ten to four
 *   "Weekly shop"              a title, not an instruction to repeat
 *
 * ## Four languages at once
 *
 * English, Catalan, Spanish and Swedish, with no setting, because one household
 * types all four. Accents are folded first, so "demà" and "dema" are the same
 * word. The folding is character for character, which is what lets a match in
 * the folded text be cut out of the original at the same position.
 *
 * ## How it works
 *
 * Each rule finds something, records what it means, and blanks out those
 * characters so no later rule can read them again. What is left is the title.
 * Order matters: "24-26 dec" has to be read as dates before "24-26" can be
 * mistaken for hours.
 */

import { addDays, daysBetween, isDayKey, parseKey, startOfWeek, weekdayIndex } from './dates'
import type { SeriesRule } from './recurrence'

export interface QuickPerson {
  id: string
  name: string | null
}

export interface QuickAdd {
  /** What is left once the understood words are taken out. */
  title: string
  day: string | null
  /** Only when a range was typed — "24-26 dec", "friday to sunday". */
  endDay: string | null
  startTime: string | null
  endTime: string | null
  /** "2h", "45 min". Null when nothing was said about length. */
  minutes: number | null
  repeat: SeriesRule | null
  repeatCount: number | null
  /** People whose names appear. Their names stay in the title. */
  personIds: string[]
  /** Whether any words were taken out — what decides if the sheet says so. */
  found: boolean
}

/** Stands in for characters already used. Not a word character, not a space,
 *  so no rule can match across it. */
const USED = '\u0001'

/** Lowercase and accent-free, **the same length as the input**. */
export function fold(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i] ?? ''
    const plain = char.normalize('NFD')[0] ?? char
    out += plain.toLowerCase()[0] ?? plain
  }
  return out
}

/* -------------------------------------------------------------------------- */
/* Words                                                                       */
/* -------------------------------------------------------------------------- */

/** Monday first, matching weekdayIndex. Already folded. The short English ones
 *  are only those that are not also a word in one of the four languages. */
const WEEKDAY_WORDS: readonly (readonly string[])[] = [
  ['monday', 'dilluns', 'lunes', 'mandag'],
  ['tuesday', 'tues', 'tue', 'dimarts', 'martes', 'tisdag'],
  ['wednesday', 'weds', 'dimecres', 'miercoles', 'onsdag'],
  ['thursday', 'thurs', 'thur', 'thu', 'dijous', 'jueves', 'torsdag'],
  ['friday', 'divendres', 'viernes', 'fredag'],
  ['saturday', 'dissabte', 'sabado', 'lordag'],
  ['sunday', 'diumenge', 'domingo', 'sondag'],
]

/** January first. Already folded. */
const MONTH_WORDS: readonly (readonly string[])[] = [
  ['january', 'januari', 'jan', 'gener', 'enero'],
  ['february', 'februari', 'febrero', 'febrer', 'feb'],
  ['march', 'marzo', 'marc', 'mars', 'mar'],
  ['april', 'abril', 'apr'],
  ['may', 'maig', 'mayo', 'maj'],
  ['june', 'junio', 'juny', 'juni', 'jun'],
  ['july', 'juliol', 'julio', 'juli', 'jul'],
  ['august', 'augusti', 'agosto', 'agost', 'aug'],
  ['september', 'septiembre', 'setembre', 'sept', 'sep'],
  ['october', 'octubre', 'oktober', 'oct', 'okt'],
  ['november', 'noviembre', 'novembre', 'nov'],
  ['december', 'diciembre', 'desembre', 'dec', 'dic', 'des'],
]

/** Longest first, so "sept" is not read as "sep" with a t left over. */
function alternatives(words: readonly string[]): string {
  return [...words].sort((a, b) => b.length - a.length).join('|')
}

function indexOfWord(table: readonly (readonly string[])[], word: string): number {
  return table.findIndex((row) => row.includes(word))
}

const WD = alternatives(WEEKDAY_WORDS.flat())
const MO = alternatives(MONTH_WORDS.flat())
/** Month-then-day ("dec 24") is an English habit, and "mar 10" or "may 5" is
 *  too likely to be something else, so those need the day first. */
const MO_FIRST = alternatives(
  MONTH_WORDS.map((row) => row[0] ?? '')
    .concat(['jan', 'feb', 'apr', 'jun', 'jul', 'aug', 'sept', 'sep', 'oct', 'nov', 'dec'])
    .filter((word) => word !== 'may' && word !== ''),
)

/** The little words that go in front of a day and leave with it. */
const LEAD = '(?:(?:on|the|this|el|la|den|dia|aquest|este|pa) +)*'
const TO = '(?: *[-–] *| +(?:to|until|till|al?|fins(?: a(?:l)?)?|hasta(?: el)?|till och med) +)'
const TIME_TO = '(?: *[-–] *| +(?:to|until|till|a|fins a(?: les)?|hasta(?: las)?|a les|a las) +)'
const CLOCK = '(\\d{1,2})(?:[:.h](\\d{2}))?(?: ?(am|pm|h)\\b)?'
/** What makes a number a price or an amount rather than an hour. */
const NOT_AMOUNT = '(?![\\d/:]|[.,]\\d| ?(?:kr|sek|eur|euros?|kg|g|l|dl|km|m|x|st|pers)\\b| ?[€$%£])'
const PART =
  '(?: +(in the morning|del mati|de la manana|pa morgonen|in the afternoon|in the evening|at night|de la tarda|del vespre|de la nit|de la tarde|de la noche|pa kvallen|pa eftermiddagen))?'

/* -------------------------------------------------------------------------- */
/* Small arithmetic                                                            */
/* -------------------------------------------------------------------------- */

const two = (n: number) => `${n}`.padStart(2, '0')

/** The next one after today. "Thursday" said on a Thursday means next week's —
 *  for today's, people say "today". */
function nextWeekday(index: number, today: string): string {
  const gap = (index - weekdayIndex(today) + 7) % 7
  return addDays(today, gap === 0 ? 7 : gap)
}

/** A day and month with no year: this year's, or next year's once it has gone. */
function resolveDate(day: number, month: number, year: number | null, today: string): string | null {
  const thisYear = parseKey(today).getFullYear()
  const at = (y: number) => `${y}-${two(month)}-${two(day)}`
  if (year !== null) {
    const full = year < 100 ? 2000 + year : year
    return isDayKey(at(full)) ? at(full) : null
  }
  const candidate = isDayKey(at(thisYear)) && at(thisYear) >= today ? at(thisYear) : at(thisYear + 1)
  return isDayKey(candidate) ? candidate : null
}

function clock(
  hourText: string | undefined,
  minuteText: string | undefined,
  half: string | undefined,
  part?: string | undefined,
): string | null {
  let hour = Number(hourText)
  const minute = minuteText === undefined ? 0 : Number(minuteText)
  if (!Number.isInteger(hour) || hour > 23 || minute > 59) return null

  const morning = half === 'am' || (part !== undefined && /morn|mati|manana/.test(part))
  const later = half === 'pm' || (part !== undefined && !morning)
  if ((half === 'am' || half === 'pm') && (hour < 1 || hour > 12)) return null
  if (later && hour < 12) hour += 12
  if (morning && hour === 12) hour = 0
  return `${two(hour)}:${two(minute)}`
}

/* -------------------------------------------------------------------------- */
/* The reader                                                                  */
/* -------------------------------------------------------------------------- */

export function parseQuickAdd(
  text: string,
  today: string,
  people: readonly QuickPerson[] = [],
): QuickAdd {
  let rest = fold(text)
  const original = rest

  const out: QuickAdd = {
    title: '',
    day: null,
    endDay: null,
    startTime: null,
    endTime: null,
    minutes: null,
    repeat: null,
    repeatCount: null,
    personIds: [],
    found: false,
  }

  /** Offers each match to `use`; the first one it accepts is blanked out. */
  function take(source: string, use: (m: RegExpExecArray, end: number) => boolean): boolean {
    const pattern = new RegExp(`(?<![\\w'’])${source}`, 'g')
    for (let m = pattern.exec(rest); m !== null; m = pattern.exec(rest)) {
      const end = m.index + m[0].length
      if (m[0].length > 0 && use(m, end)) {
        rest = rest.slice(0, m.index) + USED.repeat(m[0].length) + rest.slice(end)
        out.found = true
        return true
      }
      pattern.lastIndex = m.index + 1
    }
    return false
  }

  const setDay = (day: string | null, endDay: string | null = null): boolean => {
    if (day === null) return false
    out.day ??= day
    if (endDay !== null && endDay > day) out.endDay ??= endDay
    return true
  }

  /* ---- Repeating: first, because "every thursday" contains a day --------- */

  const EVERY = '(?:every|each|cada|varje|todos los|todas las|tots els|totes les)'
  take(`(?:${EVERY} +(?:other|2|two|dues|dos) +(?:weeks?|setmanes|semanas)|varannan vecka)\\b`, () => {
    out.repeat = 'fortnightly'
    return true
  }) ||
    take(`${EVERY} +(day|dia|dies|dias|dag|week|setmana|setmanes|semana|semanas|vecka|month|mes|mesos|meses|manad)\\b`, (m) => {
      const unit = m[1] ?? ''
      out.repeat = /^d/.test(unit) ? 'daily' : /^m/.test(unit) ? 'monthly' : 'weekly'
      return true
    }) ||
    take(`${EVERY} +(${WD})s?\\b`, (m) => {
      out.repeat = 'weekly'
      return setDay(nextWeekday(indexOfWord(WEEKDAY_WORDS, m[1] ?? ''), today))
    })

  if (out.repeat !== null) {
    take('(?:x ?(\\d{1,2})|(\\d{1,2}) +(?:times|vegades|veces|ganger))\\b', (m) => {
      const count = Number(m[1] ?? m[2])
      if (count < 2) return false
      out.repeatCount = count
      return true
    })
  }

  /* ---- Dates ------------------------------------------------------------- */

  const OF = "(?: +of| +de| +d['’])? *"
  const YEAR = '(?:,? +(?:de +|del +)?(20\\d{2}))?'

  take(`${LEAD}(\\d{1,2})${TO}(\\d{1,2})${OF}(${MO})\\b${YEAR}`, (m) => {
    const month = indexOfWord(MONTH_WORDS, m[3] ?? '') + 1
    const year = m[4] === undefined ? null : Number(m[4])
    const end = resolveDate(Number(m[2]), month, year, today)
    if (end === null || Number(m[1]) >= Number(m[2])) return false
    const start = resolveDate(Number(m[1]), month, parseKey(end).getFullYear(), today)
    return setDay(start, end)
  })

  take(`${LEAD}(\\d{1,2})(?:st|nd|rd|th|:e)?${OF}(${MO})\\b${YEAR}`, (m) =>
    setDay(
      resolveDate(
        Number(m[1]),
        indexOfWord(MONTH_WORDS, m[2] ?? '') + 1,
        m[3] === undefined ? null : Number(m[3]),
        today,
      ),
    ),
  )

  take(`${LEAD}(${MO_FIRST}) +(\\d{1,2})(?:st|nd|rd|th)?(?![\\w:.])${YEAR}`, (m) =>
    setDay(
      resolveDate(
        Number(m[2]),
        indexOfWord(MONTH_WORDS, m[1] ?? '') + 1,
        m[3] === undefined ? null : Number(m[3]),
        today,
      ),
    ),
  )

  // 24/12 — day first, as both countries write it.
  take(`${LEAD}(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\w/])`, (m) => {
    // A bare 1/2 is a half far more often than it is February the 1st.
    if (m[3] === undefined && Number(m[1]) === 1 && Number(m[2]) <= 4) return false
    return setDay(
      resolveDate(Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3]), today),
    )
  })

  /* ---- Days by name ------------------------------------------------------ */

  take(`${LEAD}(${WD})${TO}(${WD})\\b`, (m) => {
    const from = nextWeekday(indexOfWord(WEEKDAY_WORDS, m[1] ?? ''), today)
    const to = indexOfWord(WEEKDAY_WORDS, m[2] ?? '')
    return setDay(from, addDays(from, (to - weekdayIndex(from) + 7) % 7))
  })

  // "Next Thursday" is the one in next week, not the first one you reach.
  take(`${LEAD}(?:next|proper|propera|proximo|nasta) +(${WD})\\b(?!['’])`, (m) =>
    setDay(addDays(startOfWeek(today), 7 + indexOfWord(WEEKDAY_WORDS, m[1] ?? ''))),
  )

  take('(?:the day after tomorrow|day after tomorrow|dema passat|pasado manana|i overmorgon|overmorgon)\\b', () =>
    setDay(addDays(today, 2)),
  )
  take('(?:tomorrow|dema|(?<!\\bla )manana|imorgon|i morgon|imorron)\\b(?![\'’])', () =>
    setDay(addDays(today, 1)),
  )
  take('(?:today|tonight|avui|aquesta nit|aquest vespre|hoy|esta noche|esta tarde|idag|i dag|ikvall|i kvall)\\b(?![\'’])', () =>
    setDay(today),
  )

  take(
    "(?:in|om|en|dentro de|d['’]aqui a?) +(\\d{1,2}|a|one|una?|uno|en|two|dos|dues|tva) +(days?|dies|dia|dias|dagar|dag|weeks?|setmanes|setmana|semanas?|veckor|vecka)\\b",
    (m) => {
      const said = m[1] ?? ''
      const n = /^\d/.test(said) ? Number(said) : /^(two|dos|dues|tva)$/.test(said) ? 2 : 1
      return setDay(addDays(today, /^d/.test(m[2] ?? '') ? n : n * 7))
    },
  )

  // Plain weekday last, so every longer phrase above has had its chance. A day
  // already found by date ("Thursday 24 Dec") still takes the word with it.
  take(`${LEAD}(${WD})\\b(?!['’])(?: +(?:que ve|que viene))?,?`, (m) =>
    setDay(nextWeekday(indexOfWord(WEEKDAY_WORDS, m[1] ?? ''), today)),
  )

  /* ---- Times ------------------------------------------------------------- */

  const AT = '(at|@|a les|a las|a la|de les|de las|from|kl\\.?|klockan)'

  const readRange = take(`(?:${AT} *)?${CLOCK}${TIME_TO}${CLOCK}${NOT_AMOUNT}${PART}`, (m) => {
    const [, lead, h1, m1, half1, h2, m2, half2, part] = m
    // "Kids 7-9" is an age. It needs something that says clock.
    const evident = lead ?? m1 ?? half1 ?? m2 ?? half2 ?? part
    if (evident === undefined) return false
    const from = clock(h1, m1, half1 ?? (half2 === 'pm' || half2 === 'am' ? half2 : undefined), part)
    const to = clock(h2, m2, half2, part)
    if (from === null || to === null || from === to) return false
    out.startTime = from
    out.endTime = to
    return true
  })

  if (!readRange) {
    take(`${AT} *${CLOCK}(?!\\w)${NOT_AMOUNT}${PART}`, (m, end) => {
      const [, lead, h, min, half, part] = m
      // "at 12 Main Street": a capital straight after a bare number is a place.
      if (min === undefined && /^ +\p{Lu}/u.test(text.slice(end)) && rest[end + 1] !== USED) return false
      let time = clock(h, min, half, part)
      if (time === null) return false
      // "at 6" is said about the evening; "kl 6" is read off a 24-hour clock.
      const spoken = min === undefined && half === undefined && part === undefined
      if (spoken && !/^kl/.test(lead ?? '') && Number(h) >= 1 && Number(h) <= 7) {
        time = `${two(Number(h) + 12)}:00`
      }
      out.startTime = time
      return true
    }) ||
      take(`(\\d{1,2})[:.](\\d{2})(?: ?(am|pm|h)\\b)?(?!\\w)${NOT_AMOUNT}${PART}`, (m) => {
        out.startTime = clock(m[1], m[2], m[3], m[4])
        return out.startTime !== null
      }) ||
      take('(\\d{1,2}) ?(am|pm)\\b', (m) => {
        out.startTime = clock(m[1], undefined, m[2])
        return out.startTime !== null
      }) ||
      take('(\\d{1,2})h(\\d{2})?\\b', (m) => {
        // "2h" is how long; "18h" is when.
        if (m[2] === undefined && Number(m[1]) <= 6) return false
        out.startTime = clock(m[1], m[2], undefined)
        return out.startTime !== null
      })
  }

  if (out.endTime === null) {
    take('(?:(?:for|durant|durante|i) +)?(\\d{1,2})(?:[.,](5))? ?(?:h|hours?|hores|hora|horas|timmar|timme)\\b', (m) => {
      const minutes = Number(m[1]) * 60 + (m[2] === undefined ? 0 : 30)
      if (minutes === 0 || minutes > 12 * 60) return false
      out.minutes = minutes
      return true
    }) ||
      take('(?:(?:for|durant|durante|i) +)?(\\d{2,3}) ?(?:min|mins|minutes|minuts|minutos|minuter)\\b', (m) => {
        const minutes = Number(m[1])
        if (minutes < 10 || minutes > 600) return false
        out.minutes = minutes
        return true
      })
  }

  /* ---- People: noticed, never cut out ------------------------------------ */

  for (const person of people) {
    const first = fold(person.name?.trim().split(/\s+/)[0] ?? '')
    if (first.length < 2) continue
    const escaped = first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`(?<!\\w)${escaped}(?!\\w)`).test(original)) out.personIds.push(person.id)
  }

  /* ---- The title: whatever nobody claimed -------------------------------- */

  let title = ''
  for (let i = 0; i < text.length; i += 1) title += rest[i] === USED ? ' ' : (text[i] ?? '')
  title = title.replace(/\s+/g, ' ').replace(/ ([,;.])/g, '$1')
  if (out.found) title = title.replace(/^[\s,;.–-]+|[\s,;–-]+$/g, '')
  title = title.trim()
  // "Thursday dinner" leaves "dinner", which is a title and wants a capital.
  if (out.found && rest[0] === USED) title = title.charAt(0).toUpperCase() + title.slice(1)
  out.title = title

  return out
}

/** Days a typed range lasts beyond its first. Zero for a single day. */
export function quickSpan(read: QuickAdd): number {
  return read.day === null || read.endDay === null ? 0 : daysBetween(read.day, read.endDay)
}
