import { describe, expect, it } from 'vitest'
import {
  FROM_NOTIFICATION,
  dropIndex,
  moveTab,
  readOff,
  readOrder,
  setTab,
  shownRoute,
  visibleTabs,
} from './menu'
import type { TabId } from './router'

const ORDER: TabId[] = ['shopping', 'meals', 'calendar']
const ids = (order: TabId[], off: TabId[]) => visibleTabs(order, off).map((t) => t.id)

describe('readOrder', () => {
  it('uses the default when nothing usable is stored', () => {
    expect(readOrder(undefined)).toEqual(ORDER)
    expect(readOrder('meals')).toEqual(ORDER)
  })

  it('keeps a stored order', () => {
    expect(readOrder(['calendar', 'shopping', 'meals'])).toEqual(['calendar', 'shopping', 'meals'])
  })

  it('drops what it does not know, repeats, and adds what is missing', () => {
    expect(readOrder(['calendar', 'photos', 'calendar', 7])).toEqual([
      'calendar',
      'shopping',
      'meals',
    ])
  })
})

describe('readOff', () => {
  it('keeps known tabs only', () => {
    expect(readOff(['meals', 'photos'])).toEqual(['meals'])
    expect(readOff(null)).toEqual([])
  })

  it('never hides everything', () => {
    expect(readOff(['meals', 'calendar', 'shopping'])).toEqual([])
  })
})

describe('visibleTabs', () => {
  it('follows the order and skips what is off', () => {
    expect(ids(['calendar', 'meals', 'shopping'], ['meals'])).toEqual(['calendar', 'shopping'])
  })
})

describe('moveTab', () => {
  it('moves both ways and clamps', () => {
    expect(moveTab(ORDER, 'calendar', 0)).toEqual(['calendar', 'shopping', 'meals'])
    expect(moveTab(ORDER, 'shopping', 1)).toEqual(['meals', 'shopping', 'calendar'])
    expect(moveTab(ORDER, 'shopping', 9)).toEqual(['meals', 'calendar', 'shopping'])
    expect(moveTab(ORDER, 'meals', -3)).toEqual(['meals', 'shopping', 'calendar'])
  })
})

describe('setTab', () => {
  it('switches off and on, keeping the place in the order', () => {
    const off = setTab([], 'meals', false)
    expect(ids(ORDER, off)).toEqual(['shopping', 'calendar'])
    expect(ids(ORDER, setTab(off, 'meals', true))).toEqual(ORDER)
  })

  it('refuses to switch off the last one', () => {
    expect(setTab(['meals', 'calendar'], 'shopping', false)).toEqual(['meals', 'calendar'])
  })
})

describe('shownRoute', () => {
  const noCalendar = visibleTabs(['meals', 'shopping', 'calendar'], ['calendar'])

  it('leaves visible tabs and settings alone', () => {
    expect(shownRoute('shopping', null, noCalendar)).toBe('shopping')
    expect(shownRoute('settings', 'calendar', noCalendar)).toBe('settings')
  })

  it('sends a hidden tab to the first one', () => {
    expect(shownRoute('calendar', null, noCalendar)).toBe('meals')
  })

  it('still opens the calendar from a notification', () => {
    expect(shownRoute('calendar', FROM_NOTIFICATION, noCalendar)).toBe('calendar')
  })
})

describe('dropIndex', () => {
  it('moves a row once the finger is past halfway', () => {
    expect(dropIndex(0, 29, 60, 3)).toBe(0)
    expect(dropIndex(0, 31, 60, 3)).toBe(1)
    expect(dropIndex(2, -125, 60, 3)).toBe(0)
  })

  it('stays inside the list, and put when there is no height', () => {
    expect(dropIndex(1, 900, 60, 3)).toBe(2)
    expect(dropIndex(1, 50, 0, 3)).toBe(1)
  })
})
