<!--
  Your menu: the bottom bar, as a list you can rearrange (round 26).

  Each row has three separate jobs, side by side, the way Android's own settings
  do it: the grip moves it, the middle opens that tab's options, and the switch
  beyond the hairline shows or hides it. The real bar is on screen underneath,
  so every change is its own preview.

  What's tricky is the drag:
   - Only the grip starts one, and only the grip has `touch-action: none`. The
     rest of the row still scrolls the page under a thumb.
   - Nothing changes order until the finger lifts. While dragging, rows are only
     *drawn* elsewhere with a transform. Really moving the row would take the
     grip out of the page mid-gesture, and the browser drops the drag with it.
   - The rows glide only while a drag is on. On release the order changes and
     the transforms go in the same frame, so a transition would replay the move.
   - A drag is no use to a keyboard or a screen reader, so the arrow keys work on
     the grip as well.
-->
<script lang="ts">
  import { google } from '../lib/google.svelte'
  import { buzz } from '../lib/haptics'
  import { household } from '../lib/household.svelte'
  import { dropIndex } from '../lib/menu'
  import { MEAL_LABELS } from '../lib/plan'
  import { SORT_MODES, prefs, setMenuPosition, setMenuTab } from '../lib/prefs.svelte'
  import { hrefFor, type TabId } from '../lib/router'
  import { strings } from '../lib/strings'
  import Chevron from './Chevron.svelte'
  import SwitchTrack from './SwitchTrack.svelte'
  import TabIcon from './TabIcon.svelte'

  interface Drag {
    id: TabId
    pointerId: number
    startY: number
    dy: number
    from: number
    rowHeight: number
  }

  let drag = $state<Drag | null>(null)
  let target = $derived(
    drag ? dropIndex(drag.from, drag.dy, drag.rowHeight, prefs.menuOrder.length) : -1,
  )

  /** What each tab is set to now, so the row answers without being opened. */
  let details = $derived<Record<TabId, string>>({
    shopping: SORT_MODES.find((mode) => mode.id === prefs.sortMode)?.label ?? '',
    meals: household.meals.map((meal) => MEAL_LABELS[meal]).join(', '),
    calendar:
      google.status === 'ready' || google.status === 'expired'
        ? strings.settings.googleOn
        : strings.settings.googleOff,
  })

  function start(event: PointerEvent, id: TabId, from: number) {
    if (drag || (event.pointerType === 'mouse' && event.button !== 0)) return
    const grip = event.currentTarget as HTMLElement
    grip.setPointerCapture(event.pointerId)
    drag = {
      id,
      pointerId: event.pointerId,
      startY: event.clientY,
      dy: 0,
      from,
      rowHeight: grip.closest('li')?.offsetHeight ?? 0,
    }
    buzz()
  }

  function move(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) drag.dy = event.clientY - drag.startY
  }

  function drop(event: PointerEvent) {
    if (drag?.pointerId !== event.pointerId) return
    if (target !== drag.from) setMenuPosition(drag.id, target)
    drag = null
  }

  function cancel(event: PointerEvent) {
    if (drag?.pointerId === event.pointerId) drag = null
  }

  function nudge(event: KeyboardEvent, id: TabId, at: number) {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (step === 0) return
    event.preventDefault()
    const grip = event.currentTarget as HTMLElement
    setMenuPosition(id, at + step)
    // Moving the row can cost it the focus, and the next press needs it.
    requestAnimationFrame(() => grip.focus())
  }

  /** How far to draw a row from where it really is, in pixels. */
  function offset(id: TabId, index: number): number {
    if (!drag) return 0
    if (drag.id === id) return drag.dy
    if (index > drag.from && index <= target) return -drag.rowHeight
    if (index < drag.from && index >= target) return drag.rowHeight
    return 0
  }
</script>

<section>
  <h2>{strings.settings.menuTitle}</h2>
  <p class="hint">{strings.settings.menuHint}</p>

  <ul class:sorting={drag !== null}>
    {#each prefs.menuOrder as id, i (id)}
      {@const name = strings.tabs[id].label}
      {@const on = !prefs.menuOff.includes(id)}
      {@const last = on && prefs.tabs.length === 1}
      <li
        class:lifted={drag?.id === id}
        style="--tint: var(--color-tab-{id}); --offset: {offset(id, i)}px"
      >
        <button
          class="grip"
          aria-label={strings.settings.menuMove(name, i + 1, prefs.menuOrder.length)}
          onpointerdown={(e) => start(e, id, i)}
          onpointermove={move}
          onpointerup={drop}
          onpointercancel={cancel}
          onkeydown={(e) => nudge(e, id, i)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {#each [6, 12, 18] as y (y)}
              <circle cx="9" cy={y} r="1.6" />
              <circle cx="15" cy={y} r="1.6" />
            {/each}
          </svg>
        </button>

        <a class="open" href={hrefFor('settings', id)} aria-label={strings.settings.menuOptions(name)}>
          <span class="icon" class:off={!on}><TabIcon name={id} /></span>
          <span class="text">
            <span class="name">{name}</span>
            <span class="detail">{on ? details[id] : strings.settings.menuOff}</span>
          </span>
          <Chevron />
        </a>

        <button
          class="switch"
          role="switch"
          aria-checked={on}
          aria-label={strings.settings.menuShow(name)}
          disabled={last}
          onclick={() => setMenuTab(id, !on)}
        >
          <SwitchTrack {on} />
        </button>
      </li>
    {/each}
  </ul>

  {#if prefs.tabs.length === 1}
    <p class="hint">{strings.settings.menuLast}</p>
  {/if}
</section>

<style>
  h2 {
    padding-inline: var(--space-1);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    color: var(--color-text-muted);
  }

  .hint {
    padding-inline: var(--space-1);
    margin-top: var(--space-1);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  ul {
    margin-top: var(--space-2);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
  }

  li {
    position: relative;
    display: flex;
    align-items: stretch;
    min-height: var(--space-8);
    background: var(--color-surface);
    transform: translateY(var(--offset));
  }

  li:first-child {
    border-radius: var(--radius-md) var(--radius-md) 0 0;
  }

  li:last-child {
    border-radius: 0 0 var(--radius-md) var(--radius-md);
  }

  li + li {
    border-top: 1px solid var(--color-border);
  }

  .sorting li:not(.lifted) {
    transition: transform var(--dur-base) var(--ease);
  }

  li.lifted {
    z-index: 1;
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-2);
  }

  .grip {
    flex: none;
    display: grid;
    place-items: center;
    width: var(--tap-min);
    color: var(--color-text-faint);
    cursor: grab;
    touch-action: none;
  }

  .lifted .grip {
    color: var(--tint);
    cursor: grabbing;
  }

  .open {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-2) var(--space-3) var(--space-2) 0;
    color: var(--color-text);
    text-decoration: none;
  }

  .open:active {
    background: var(--color-surface-sunken);
  }

  .icon {
    flex: none;
    display: flex;
    color: var(--tint);
  }

  .icon.off {
    color: var(--color-text-faint);
  }

  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    font-weight: var(--weight-medium);
  }

  .detail {
    overflow: hidden;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The hairline is what says the switch is a different target from the row. */
  .switch {
    flex: none;
    display: grid;
    place-items: center;
    padding: 0 var(--space-3);
    border-left: 1px solid var(--color-border);
  }

  .switch:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
