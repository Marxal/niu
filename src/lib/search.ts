/*
 * What the shopping field understands when you type into it.
 *
 * Pure functions — no Svelte, no Supabase — because search is the kind of thing
 * that is either right or annoying, and "annoying" only shows up on a phone in
 * a shop. The rules are pinned by search.test.ts instead.
 *
 * One promise holds the whole thing together:
 *
 *     **Enter adds the first tile.**
 *
 * So the work here is deciding what deserves to be first. Three parts:
 *
 * 1. `parseEntry` — "2 milk", "milk x2" and "500 g mince" are one thing and an
 *    amount, not three words to look up.
 * 2. `search` — ranks the catalogue in tiers. It used to be one substring test
 *    in aisle order, which is how typing "tea" put beef s-tea-k above tea. A
 *    tier always beats how often you buy something; habit only breaks ties.
 * 3. `lookUp` — decides whether the best match is sure enough to lead, or
 *    whether the word you typed should be offered as a new one first. Being
 *    wrong in either direction is bad: too eager and "chicken" silently becomes
 *    chicken breast; too shy and "mil" becomes a junk word called "mil".
 *
 * Typo matching only runs when nothing matched properly. Offered alongside real
 * matches it is just noise.
 */

import type { PickerItem } from './list-view'
import { OTHER_WORDS } from './search-words'

/* -------------------------------------------------------------------------- */
/* Comparing words                                                             */
/* -------------------------------------------------------------------------- */

/** Lower case, no accents, hyphens and apostrophes as spaces. */
export function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/·/g, '')
    .toLocaleLowerCase()
    .replace(/[-'’\s]+/g, ' ')
    .trim()
}

/** English plural to singular, roughly: only ever compared with another stem. */
function stem(folded: string): string {
  return folded
    .split(' ')
    .map((word) => {
      if (word.length < 4) return word
      if (word.endsWith('ies')) return `${word.slice(0, -3)}y`
      if (/(ch|sh|x|ss|o)es$/.test(word)) return word.slice(0, -2)
      if (/[^s]s$/.test(word)) return word.slice(0, -1)
      return word
    })
    .join(' ')
}

/**
 * How many slips separate what was typed from the *start* of a word — so a typo
 * is caught while the word is still half typed. A slip is a letter wrong,
 * missing, extra, or two swapped. With `whole`, the entire word has to match.
 */
export function slips(typed: string, word: string, whole = false): number {
  const cols = word.length + 1
  let before: number[] = []
  let previous = Array.from({ length: cols }, (_, j) => j)

  for (let i = 1; i <= typed.length; i++) {
    const current = [i]
    for (let j = 1; j < cols; j++) {
      const same = typed[i - 1] === word[j - 1]
      let best = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (same ? 0 : 1),
      )
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) {
        best = Math.min(best, before[j - 2]! + 1)
      }
      current[j] = best
    }
    before = previous
    previous = current
  }

  return whole ? previous[cols - 1]! : Math.min(...previous)
}

/* -------------------------------------------------------------------------- */
/* The index                                                                   */
/* -------------------------------------------------------------------------- */

interface Indexed {
  item: PickerItem
  name: string
  stem: string
  others: { shown: string; text: string; stem: string }[]
}

export type SearchIndex = readonly Indexed[]

/** Does the folding once per catalogue change rather than once per keystroke. */
export function buildIndex(catalogue: readonly PickerItem[]): SearchIndex {
  return catalogue.map((item) => {
    const name = fold(item.name)
    const others = (OTHER_WORDS[item.name.toLocaleLowerCase()] ?? '')
      .split(',')
      .map((word) => word.trim())
      .filter((word) => word !== '')
      .map((shown) => ({ shown, text: fold(shown), stem: stem(fold(shown)) }))
    return { item, name, stem: stem(name), others }
  })
}

/* -------------------------------------------------------------------------- */
/* Searching                                                                   */
/* -------------------------------------------------------------------------- */

/** Best first. The numbers are only ever compared with each other. */
const TIER = {
  exact: 0,
  otherExact: 1,
  start: 2,
  wordStart: 3,
  otherStart: 4,
  inside: 5,
  typo: 6,
} as const

export interface Hit {
  item: PickerItem
  tier: number
  /** The other word that matched ("llet" for milk), or null for its own name. */
  via: string | null
  /** Whether what was typed stops part-way through a word. */
  unfinished: boolean
}

const startsAWord = (text: string, q: string) => text.includes(` ${q}`)

/** True when `q` stops in the middle of a word of `text` it begins. */
function stopsMidWord(text: string, q: string): boolean {
  const next = text[q.length]
  return next !== undefined && next !== ' '
}

function match(entry: Indexed, q: string, qStem: string): Omit<Hit, 'item'> | null {
  const { name, others } = entry

  if (name === q || entry.stem === qStem) {
    return { tier: TIER.exact, via: null, unfinished: false }
  }

  const other = others.find((o) => o.text === q || o.stem === qStem)
  if (other) return { tier: TIER.otherExact, via: other.shown, unfinished: false }

  if (name.startsWith(q)) {
    return { tier: TIER.start, via: null, unfinished: stopsMidWord(name, q) }
  }
  if (startsAWord(name, q)) return { tier: TIER.wordStart, via: null, unfinished: false }

  const begun = others.find((o) => o.text.startsWith(q))
  if (begun) {
    return { tier: TIER.otherStart, via: begun.shown, unfinished: stopsMidWord(begun.text, q) }
  }

  // One or two letters appear inside nearly everything.
  if (q.length >= 3 && name.includes(q)) {
    return { tier: TIER.inside, via: null, unfinished: false }
  }
  return null
}

/** How many slips to forgive. Short words have too many neighbours. */
function allowance(q: string): number {
  if (q.length < 4) return 0
  return q.length < 7 ? 1 : 2
}

function typoMatch(entry: Indexed, q: string): { slips: number; via: string | null } | null {
  const allowed = allowance(q)
  if (allowed === 0) return null

  const whole = q.length === 4
  const distance = (text: string) => {
    const starts = q.includes(' ') ? [text] : [text, ...text.split(' ').slice(1)]
    return Math.min(
      ...starts
        // People rarely get the first letter wrong, and insisting on it for
        // short words is what keeps "cats" from finding oats and dates.
        .filter((word) => q.length >= 6 || word[0] === q[0])
        .map((word) => slips(q, word, whole)),
      Infinity,
    )
  }

  const own = distance(entry.name)
  if (own <= allowed) return { slips: own, via: null }

  for (const other of entry.others) {
    const theirs = distance(other.text)
    if (theirs <= allowed) return { slips: theirs, via: other.shown }
  }
  return null
}

const MAX_HITS = 16
const MAX_TYPO_HITS = 8

export function search(index: SearchIndex, query: string): Hit[] {
  const q = fold(query)
  if (q === '') return []
  const qStem = stem(q)

  const hits: Hit[] = []
  for (const entry of index) {
    const found = match(entry, q, qStem)
    if (found) hits.push({ item: entry.item, ...found })
  }

  if (hits.length > 0) {
    return hits
      .sort(
        (a, b) =>
          a.tier - b.tier ||
          b.item.useCount - a.item.useCount ||
          a.item.name.length - b.item.name.length ||
          a.item.sortOrder - b.item.sortOrder,
      )
      .slice(0, MAX_HITS)
  }

  const near: { hit: Hit; slips: number }[] = []
  for (const entry of index) {
    const found = typoMatch(entry, q)
    if (!found) continue
    near.push({
      hit: { item: entry.item, tier: TIER.typo, via: found.via, unfinished: false },
      slips: found.slips,
    })
  }
  return near
    .sort(
      (a, b) =>
        a.slips - b.slips ||
        Number(a.hit.via !== null) - Number(b.hit.via !== null) ||
        b.hit.item.useCount - a.hit.item.useCount ||
        a.hit.item.name.length - b.hit.item.name.length,
    )
    .slice(0, MAX_TYPO_HITS)
    .map(({ hit }) => hit)
}

/**
 * Whether Enter may take this match without asking.
 *
 * The interesting case is a finished word that begins longer names: "chicken"
 * starts chicken breast, thighs and wings, and none of them is what was said.
 * A half-typed word is the opposite — "mil" is plainly on its way to milk. And
 * if this household has bought the thing before, that settles it.
 */
function isSure(hit: Hit, q: string): boolean {
  switch (hit.tier) {
    case TIER.exact:
    case TIER.otherExact:
      return true
    case TIER.start:
      return (hit.unfinished && q.length >= 2) || hit.item.useCount > 0
    case TIER.otherStart:
      return (hit.unfinished && q.length >= 3) || hit.item.useCount > 0
    case TIER.wordStart:
      return hit.item.useCount > 0
    case TIER.typo:
      return q.length >= 6 && fold(hit.via ?? hit.item.name)[0] === q[0]
    default:
      return false
  }
}

/* -------------------------------------------------------------------------- */
/* Amounts                                                                     */
/* -------------------------------------------------------------------------- */

export interface Entry {
  name: string
  /** Null means one, which is how the database stores it too. */
  quantity: number | null
  /** A weight or volume: "500 g". The list has no unit field, so it's a note. */
  note: string | null
}

const MEASURE = '\\d+(?:[.,]\\d+)?\\s?(?:kg|gr|g|ml|cl|dl|l)'
const MEASURE_FIRST = new RegExp(`^(${MEASURE})\\s+(.+)$`, 'i')
const MEASURE_LAST = new RegExp(`^(.+?)\\s+(${MEASURE})$`, 'i')
const COUNT_FIRST = /^(\d{1,2})(?:\s*[x×]\s+|\s+)(\S.*)$/i
const COUNT_LAST = /^(.+?)\s+[x×]\s?(\d{1,2})$/i
const BARE_LAST = /^(.+?)\s+(\d{1,2})$/

/** One means "no quantity given", so a tile isn't cluttered with ×1. */
function toQuantity(digits: string): number | null {
  const n = Number(digits)
  return n > 1 ? n : null
}

/**
 * Splits an amount off a name.
 *
 * `isKnown` is asked twice, both times to avoid eating part of a real name: once
 * for the whole text, and once for a bare trailing number — "milk 2" is two
 * milks, but "omega 3" is a thing, and the only way to tell is that the
 * catalogue has milk in it.
 */
export function parseEntry(raw: string, isKnown: (name: string) => boolean): Entry {
  // Bullets and tick boxes, off a list pasted from a message.
  const text = raw
    .replace(/^\s*(?:[-*•–]\s+|\[[ x]?\]\s*)+/i, '')
    .replace(/[,;\s]+$/, '')
    .trim()
    .replace(/\s+/g, ' ')
  const plain: Entry = { name: text, quantity: null, note: null }
  if (isKnown(text)) return plain

  let m = MEASURE_FIRST.exec(text)
  if (m) return { name: m[2]!, quantity: null, note: m[1]! }

  m = MEASURE_LAST.exec(text)
  if (m) return { name: m[1]!, quantity: null, note: m[2]! }

  m = COUNT_FIRST.exec(text)
  if (m) return { name: m[2]!, quantity: toQuantity(m[1]!), note: null }

  m = COUNT_LAST.exec(text)
  if (m) return { name: m[1]!, quantity: toQuantity(m[2]!), note: null }

  m = BARE_LAST.exec(text)
  if (m && isKnown(m[1]!)) return { name: m[1]!, quantity: toQuantity(m[2]!), note: null }

  return plain
}

/**
 * Cuts "milk, eggs, bread" into three. Commas, semicolons and new lines all
 * separate; a comma between digits doesn't, so "1,5 l milk" survives. Nor does
 * one straight after a digit at the very end: that may be "1,5" half typed.
 */
export function splitEntries(text: string): string[] {
  const DECIMAL = '\u0001'
  return text
    .replace(/(\d),(?=\d|$)/g, `$1${DECIMAL}`)
    .split(/[,;\r\n]+/)
    .map((part) => part.replaceAll(DECIMAL, ','))
}

/* -------------------------------------------------------------------------- */
/* What to show                                                                */
/* -------------------------------------------------------------------------- */

export type Result =
  | { kind: 'item'; key: string; item: PickerItem; via: string | null }
  | { kind: 'dish'; key: string; item: PickerItem }
  | { kind: 'new'; key: string; name: string }

export interface LookUp {
  entry: Entry
  /** In the order they are drawn. The first is what Enter adds. */
  results: Result[]
}

/** The longest name the database will take for a catalogue item. */
const MAX_NAME = 60

export function lookUp(
  index: SearchIndex,
  dishes: readonly PickerItem[],
  raw: string,
): LookUp {
  const isKnown = (name: string) => {
    const best = search(index, name)[0]
    return best !== undefined && best.tier <= TIER.otherExact
  }
  const entry = parseEntry(raw, isKnown)
  const q = fold(entry.name)
  if (q === '') return { entry, results: [] }

  const hits = search(index, entry.name)
  const best = hits[0]

  const items: Result[] = hits.map(({ item, via }) => ({
    kind: 'item',
    key: `item:${item.id}`,
    item,
    via,
  }))

  const dishHits = dishes.filter((dish) => {
    const name = fold(dish.name)
    return name.startsWith(q) || startsAWord(name, q)
  })
  const toDish = (item: PickerItem): Result => ({ kind: 'dish', key: `dish:${item.id}`, item })
  // A dish named exactly this outranks everything but a grocery that is too.
  const exactItem = best?.tier === TIER.exact
  const named = exactItem ? [] : dishHits.filter((dish) => fold(dish.name) === q)
  const otherDishes = dishHits.filter((dish) => !named.includes(dish))

  // Nothing to create when the word already exists; that would be a duplicate.
  const fresh: Result[] = exactItem
    ? []
    : [{ kind: 'new', key: 'new', name: entry.name.slice(0, MAX_NAME) }]

  const matches = [...items, ...otherDishes.map(toDish)]
  const sure = best !== undefined && isSure(best, q)

  return {
    entry,
    results: [
      ...named.map(toDish),
      ...(sure ? [...matches, ...fresh] : [...fresh, ...matches]),
    ],
  }
}
