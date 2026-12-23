import { describe, expect, it } from 'vitest'
import { keywordsFor, searchIcons } from './icon-search'

const INKED = new Set(['🧀', '🍅', '🥕'])
const NOTO = new Set(['🧀', '🥛'])

describe('searchIcons', () => {
  it('finds a drawing by its own name', () => {
    expect(searchIcons('cheese', INKED, NOTO).line).toContain('cheese')
  })

  it('finds a drawing by a product that uses it', () => {
    // Nothing here is called "cheese"; they all point at the cheese drawing.
    const found = searchIcons('cheddar', INKED, NOTO).line
    expect(found).toContain('cheese')
  })

  it('finds an emoji by the product it belongs to', () => {
    expect(searchIcons('tomatoes', INKED, NOTO).emoji).toContain('🍅')
  })

  it('finds things by their category', () => {
    expect(searchIcons('bakery', INKED, NOTO).line.length).toBeGreaterThan(0)
  })

  it('ignores case and accents', () => {
    expect(searchIcons('CHEESE', INKED, NOTO).line).toContain('cheese')
    expect(searchIcons('Cafe', INKED, NOTO).line).toEqual(searchIcons('café', INKED, NOTO).line)
  })

  it('splits a camelCase slug, so two words still find it', () => {
    expect(searchIcons('flour bag', INKED, NOTO).line).toContain('flourBag')
  })

  it('offers Inked and 3D only where we ship the picture', () => {
    const found = searchIcons('cheese', INKED, NOTO)
    expect(found.emoji).toContain('🧀')
    expect(found.inked).toContain('🧀')

    // An emoji the catalogue knows but OpenMoji here does not.
    const milk = searchIcons('milk', new Set(), NOTO)
    expect(milk.inked).toEqual([])
    // Each set is filtered on its own: this one does ship the milk.
    expect(milk.noto).toContain('🥛')
  })

  it('matches nothing for an empty query — the picker shows everything anyway', () => {
    expect(searchIcons('', INKED, NOTO)).toEqual({ line: [], emoji: [], inked: [], noto: [] })
    expect(searchIcons('   ', INKED, NOTO)).toEqual({ line: [], emoji: [], inked: [], noto: [] })
  })

  it('comes back empty rather than throwing on a word nothing matches', () => {
    expect(searchIcons('zzzzz', INKED, NOTO)).toEqual({ line: [], emoji: [], inked: [], noto: [] })
  })

  it('never repeats a picture, however many words point at it', () => {
    const line = searchIcons('a', INKED, NOTO).line
    expect(new Set(line).size).toBe(line.length)
  })
})

describe('keywordsFor', () => {
  it('collects every product name behind one drawing', () => {
    const words = keywordsFor('line', 'cheese')
    expect(words).toContain('cheese')
    expect(words.length).toBeGreaterThan(1)
  })

  it('is empty for something that isn’t a picture', () => {
    expect(keywordsFor('line', 'not-an-icon')).toEqual([])
  })
})
