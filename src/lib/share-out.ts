/*
 * Handing a piece of text to the phone's own share panel.
 *
 * The panel is where WhatsApp, Messages and the rest already live, so Niu does
 * not need to know about any of them. Where there is no panel — most desktop
 * browsers — the text is copied instead, and the caller says so.
 *
 * Closing the panel without choosing is reported by the browser as an error. It
 * is not one; it is a person changing their mind.
 */

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

export async function shareOut(title: string, text: string): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Refused for some other reason. Copying is still worth trying.
    }
  }

  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
