/*
 * Android's back gesture, closing a sheet instead of leaving the screen.
 *
 * Without this, swiping back out of a half-written event went to the previous
 * tab and took the event with it. On Android "back" means "close the thing on
 * top", and a sheet is the thing on top.
 *
 * The trick is the usual one: opening pushes an extra step onto the history, at
 * the same address, and going back pops it. The address never changes, so the
 * router (which listens for the hash changing) hears nothing.
 *
 * `onBack` returns whether it really closed. When it says no — there is
 * something written and it wants to ask first — the step is pushed again, so
 * the next back works too.
 *
 * Closing any other way has to take the extra step off again, or the next back
 * would seem to do nothing. The check on `history.state` is what stops that
 * from going one too far if the screen itself was left in the meantime.
 */

const MARK = 'niuSheet'

function isOurs(): boolean {
  const state: unknown = history.state
  return typeof state === 'object' && state !== null && MARK in state
}

export function backCloses(onBack: () => boolean): () => void {
  const push = () => history.pushState({ [MARK]: true }, '')

  function onPop(): void {
    if (!onBack()) push()
  }

  push()
  window.addEventListener('popstate', onPop)

  return () => {
    window.removeEventListener('popstate', onPop)
    if (isOurs()) history.back()
  }
}
