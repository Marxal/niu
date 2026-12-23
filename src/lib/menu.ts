/*
 * Which tabs are in the bottom bar, and in what order. Pure: no Svelte, no
 * storage — prefs.svelte.ts keeps the answer, this file works it out.
 *
 * Two separate facts, kept separately: the *order* always lists all the tabs,
 * and *off* says which of them are hidden. Folding them into one list of visible
 * tabs would be shorter, but then switching Meals off and on again would lose
 * the place you had given it.
 *
 * What's tricky: both come back from storage, possibly written by an older or
 * newer version of the app. A tab this version adds must turn up at the end
 * rather than vanish, one it no longer knows must be dropped, and there must
 * always be at least one tab left on — an app with an empty bar has no way out.
 */

import { TABS, type RouteId, type Tab, type TabId } from './router'

const DEFAULT_ORDER: readonly TabId[] = TABS.map((tab) => tab.id)

/**
 * The segment a tapped notification adds to the calendar's address (see
 * public/sw.js), which lets it open the calendar even where that tab is off.
 * Somebody asked this person a question; it has to be answerable.
 */
export const FROM_NOTIFICATION = 'asked'

/** Every tab exactly once, stored ones first in their stored order. */
export function readOrder(value: unknown): TabId[] {
  const stored = Array.isArray(value) ? value : []
  const known = stored.filter((v): v is TabId => DEFAULT_ORDER.includes(v as TabId))
  return [...new Set([...known, ...DEFAULT_ORDER])]
}

/** The tabs switched off. If that would be all of them, none are. */
export function readOff(value: unknown): TabId[] {
  const stored = Array.isArray(value) ? value : []
  const off = DEFAULT_ORDER.filter((id) => stored.includes(id))
  return off.length === DEFAULT_ORDER.length ? [] : off
}

/** What the bottom bar draws. */
export function visibleTabs(order: readonly TabId[], off: readonly TabId[]): Tab[] {
  return order
    .filter((id) => !off.includes(id))
    .flatMap((id) => TABS.filter((tab) => tab.id === id))
}

/** The order with one tab moved to a new position, clamped to the ends. */
export function moveTab(order: readonly TabId[], id: TabId, to: number): TabId[] {
  if (!order.includes(id)) return [...order]
  const rest = order.filter((other) => other !== id)
  const at = Math.min(Math.max(to, 0), rest.length)
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}

/** The off list after flipping one tab. Refuses to switch off the last one. */
export function setTab(off: readonly TabId[], id: TabId, on: boolean): TabId[] {
  const rest = off.filter((other) => other !== id)
  if (on) return rest
  return rest.length === DEFAULT_ORDER.length - 1 ? [...off] : [...rest, id]
}

/**
 * The screen to actually show. A tab that is switched off gives way to the first
 * one that is on — otherwise pressing Back after switching Meals off would land
 * you on Meals.
 */
export function shownRoute(
  route: RouteId,
  sub: string | null,
  visible: readonly Tab[],
): RouteId {
  if (route === 'settings' || visible.some((tab) => tab.id === route)) return route
  if (route === 'calendar' && sub === FROM_NOTIFICATION) return route
  return visible[0]?.id ?? route
}

/**
 * Where a row being dragged would land: its starting place plus however many
 * whole rows the finger has travelled, rounding at the halfway point.
 */
export function dropIndex(from: number, dy: number, rowHeight: number, count: number): number {
  if (rowHeight <= 0) return from
  return Math.min(Math.max(from + Math.round(dy / rowHeight), 0), count - 1)
}
