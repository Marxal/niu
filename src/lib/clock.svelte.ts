/*
 * What time it is, kept true while the app stays open.
 *
 * An installed app is not reloaded every morning. It is left open, the phone is
 * put down, and the next day it comes back exactly as it was — so a "today"
 * worked out once at start-up is yesterday by breakfast, with the wrong day
 * circled and the wrong events under it.
 *
 * Two things move the clock: a slow tick, and coming back to the app. The
 * second matters more, because Android stops timers in a sleeping page.
 *
 * `today` is derived, so it only changes when the day does and nothing redraws
 * every half minute for no reason.
 */

import { todayKey } from './dates'

const TICK_MS = 30_000

class ClockState {
  now = $state(new Date())
  today = $derived(todayKey(this.now))
  /** Minutes since midnight. */
  minutes = $derived(this.now.getHours() * 60 + this.now.getMinutes())
}

export const clock = new ClockState()

/** Keeps the clock going. Returns the teardown, so an `$effect` can call it. */
export function watchClock(): () => void {
  const tick = () => (clock.now = new Date())
  const onVisible = () => {
    if (document.visibilityState === 'visible') tick()
  }

  tick()
  const timer = window.setInterval(tick, TICK_MS)
  document.addEventListener('visibilitychange', onVisible)

  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
