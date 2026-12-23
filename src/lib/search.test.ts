import { describe, expect, it } from 'vitest'
import { CATALOGUE_SEED } from './catalogue-seed'
import type { PickerItem } from './list-view'
import {
  type Result,
  buildIndex,
  fold,
  lookUp,
  parseEntry,
  search,
  slips,
  splitEntries,
} from './search'
import { OTHER_WORDS } from './search-words'

/* The real catalogue, because ranking bugs only show up against real names. */
function catalogue(useCounts: Record<string, number> = {}): PickerItem[] {
  let sortOrder = 0
  return CATALOGUE_SEED.flatMap((category) =>
    category.items.map((item) => ({
      id: item.name,
      name: item.name,
      category: category.name,
      icon: item.icon ?? null,
      emoji: item.emoji ?? null,
      sortOrder: sortOrder++,
      suggestedRank: item.suggested ?? null,
      useCount: useCounts[item.name] ?? 0,
    })),
  )
}

const index = buildIndex(catalogue())
const names = (q: string) => search(index, q).map((hit) => hit.item.name)

function label(result: Result | undefined): string | undefined {
  if (!result) return undefined
  return result.kind === 'new' ? `new:${result.name}` : `${result.kind}:${result.item.name}`
}
/** What pressing Enter would do. */
const enter = (q: string, on = index, dishes: PickerItem[] = []) =>
  label(lookUp(on, dishes, q).results[0])

describe('the other words', () => {
  it('only names things that are really in the catalogue', () => {
    const known = new Set(catalogue().map((item) => item.name))
    expect(Object.keys(OTHER_WORDS).filter((name) => !known.has(name))).toEqual([])
  })
})

describe('search', () => {
  it('puts the word itself above words that merely contain it', () => {
    expect(names('tea')[0]).toBe('tea')
    expect(names('ham')[0]).toBe('ham')
    expect(names('rice')[0]).toBe('rice')
  })

  it('treats singular and plural as the same word', () => {
    expect(names('egg')[0]).toBe('eggs')
    expect(names('cherry')[0]).toBe('cherries')
    expect(names('tomato')[0]).toBe('tomatoes')
  })

  it('ignores accents both ways', () => {
    expect(names('calcots')).toContain('calçots')
    expect(names('filmjolk')).toContain('filmjölk')
  })

  it.each([
    ['llet', 'milk'],
    ['mjölk', 'milk'],
    ['leche', 'milk'],
    ['patata', 'potatoes'],
    ['potatis', 'potatoes'],
    ['garbanzos', 'chickpeas'],
    ['zucchini', 'courgette'],
    ['yogurt', 'yoghurt'],
    ['toapapper', 'toilet paper'],
  ])('finds %s as %s', (typed, expected) => {
    expect(names(typed)[0]).toBe(expected)
  })

  it('says which other word it matched', () => {
    expect(search(index, 'mjolk')[0]?.via).toBe('mjölk')
    expect(search(index, 'milk')[0]?.via).toBeNull()
  })

  it.each([
    ['brocoli', 'broccoli'],
    ['avacado', 'avocado'],
    ['chese', 'cheese'],
    ['tomatos', 'tomatoes'],
    ['strawbery', 'strawberries'],
    ['mayonase', 'mayonnaise'],
    ['sphagetti', 'spaghetti'],
  ])('forgives %s', (typed, expected) => {
    expect(names(typed)[0]).toBe(expected)
  })

  it('does not guess at short words', () => {
    expect(names('xyz')).toEqual([])
    expect(names('cats')).not.toContain('oats')
  })

  it('lets habit break a tie but not outrank a better match', () => {
    const habit = buildIndex(catalogue({ cheddar: 9, 'oat milk': 50 }))
    expect(search(habit, 'che')[0]?.item.name).toBe('cheddar')
    expect(search(habit, 'milk')[0]?.item.name).toBe('milk')
  })
})

describe('slips', () => {
  it('counts a swap as one', () => {
    expect(slips('mlik', 'milk', true)).toBe(1)
  })
  it('compares against the start of a longer word', () => {
    expect(slips('brocol', 'broccoli')).toBe(1)
  })
})

describe('Enter adds the first tile', () => {
  it('finishes a half-typed word instead of creating it', () => {
    expect(enter('mil')).toBe('item:milk')
    expect(enter('banan')).toBe('item:bananas')
  })

  it('fixes a longer typo', () => {
    expect(enter('brocoli')).toBe('item:broccoli')
  })

  it('does not turn a general word into a specific product', () => {
    expect(enter('chicken')).toBe('new:chicken')
    expect(enter('fish')).toBe('new:fish')
  })

  it('unless this household already buys it', () => {
    const habit = buildIndex(catalogue({ 'chicken thighs': 3 }))
    expect(enter('chicken', habit)).toBe('item:chicken thighs')
  })

  it('creates what nothing matches', () => {
    expect(enter('cat litter')).toBe('new:cat litter')
  })

  it('never offers to create something that exists', () => {
    const { results } = lookUp(index, [], 'Milk')
    expect(results.some((result) => result.kind === 'new')).toBe(false)
  })

  it('leads with a dish of exactly that name', () => {
    const dish = { ...catalogue()[0]!, id: 'd1', name: 'Lasagne' }
    expect(enter('lasagne', index, [dish])).toBe('dish:Lasagne')
    expect(enter('milk', index, [{ ...dish, name: 'Milk' }])).toBe('item:milk')
  })
})

describe('parseEntry', () => {
  const known = (name: string) => ['milk', '7up', 'vitamin 12'].includes(fold(name))
  const parse = (raw: string) => {
    const { name, quantity, note } = parseEntry(raw, known)
    return [name, quantity, note]
  }

  it.each([
    ['2 milk', ['milk', 2, null]],
    ['2x milk', ['milk', 2, null]],
    ['2 x milk', ['milk', 2, null]],
    ['milk x2', ['milk', 2, null]],
    ['milk x 12', ['milk', 12, null]],
    ['milk 3', ['milk', 3, null]],
    ['1 milk', ['milk', null, null]],
    ['500g mince', ['mince', null, '500g']],
    ['mince 1,5 kg', ['mince', null, '1,5 kg']],
    ['- milk', ['milk', null, null]],
    ['[ ] milk', ['milk', null, null]],
  ])('reads %s', (raw, expected) => {
    expect(parse(raw)).toEqual(expected)
  })

  it('leaves numbers that belong to a name alone', () => {
    expect(parse('7up')).toEqual(['7up', null, null])
    expect(parse('vitamin 12')).toEqual(['vitamin 12', null, null])
    expect(parse('omega 3')).toEqual(['omega 3', null, null])
  })

  it('carries the amount through to the result', () => {
    const { entry, results } = lookUp(index, [], '2 llet')
    expect(entry.quantity).toBe(2)
    expect(label(results[0])).toBe('item:milk')
  })
})

describe('splitEntries', () => {
  it('cuts on commas and new lines, not decimals', () => {
    expect(splitEntries('milk, eggs\n1,5 l juice')).toEqual(['milk', ' eggs', '1,5 l juice'])
  })
  it('waits to see whether a digit and a comma are a decimal', () => {
    expect(splitEntries('1,')).toEqual(['1,'])
    expect(splitEntries('milk 2, ')).toEqual(['milk 2', ' '])
  })
  it('leaves an empty last part after a trailing comma', () => {
    expect(splitEntries('milk,')).toEqual(['milk', ''])
  })
})
