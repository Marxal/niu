/*
 * A small tap back from the phone when something lands: added, or ticked off.
 *
 * In a shop you are looking at the shelf, not the screen, so the confirmation
 * that a tap counted is better felt than seen. Same length as the buzz a long
 * press gives (press.ts), so the app has one touch rather than several.
 *
 * Does nothing where the phone can't, or won't — a phone with touch feedback
 * switched off ignores it by itself.
 */

const BUZZ_MS = 12

export function buzz(): void {
  navigator.vibrate?.(BUZZ_MS)
}
