<!--
  The sheet an event lives in: read it, change it, or write a new one.

  This file is the frame — the heading, the footer, and the questions that take
  the footer over. What is inside is EventDetail (reading) or EventFields
  (writing), and what is being written is held by event-form.svelte.ts.

  ## Nothing you wrote is lost by accident

  Until round 24, three ordinary things threw away a half-written event without
  a word: tapping beside the sheet, swiping back, and a save that failed on bad
  signal, because the sheet had already closed by the time it failed. Now the
  first two ask if there is anything to lose, and the sheet only closes on a
  save that worked.

  ## Event or task is a switch, not two buttons

  They are one form with a different amount asked for, so the choice sits at the
  top and can change halfway through without losing the title.

  ## Questions replace the footer

  "This one, or all ten?" and "Throw it away?" take the footer over rather than
  opening a second sheet. A sheet on a sheet, on a 412px screen, is two
  backdrops and a lost thread.
-->
<script lang="ts">
  import {
    type CalendarEvent,
    type EventDraft,
    type EventKind,
    canSave,
    confirmState,
    needsReconfirming,
  } from '../lib/calendar'
  import type { EditScope } from '../lib/calendar.svelte'
  import { dateRange, shortDate, shortDayName } from '../lib/dates'
  import { endsTooEarly } from '../lib/draft-edit'
  import { EventForm } from '../lib/event-form.svelte'
  import { shareText } from '../lib/event-share'
  import { shareOut } from '../lib/share-out'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import EventDetail from './EventDetail.svelte'
  import EventFields from './EventFields.svelte'

  let {
    event = null,
    kind = 'event',
    day,
    seriesStart = null,
    onsave,
    onremove,
    onanswer,
    onsay,
    onclose,
  }: {
    /** Null when writing a new one. */
    event?: CalendarEvent | null
    kind?: EventKind
    /** The day it was opened from. Only read when `event` is null. */
    day: string
    seriesStart?: string | null
    /** Returns whether it was saved. The sheet stays open if not. */
    onsave: (
      existing: CalendarEvent | null,
      draft: EventDraft,
      reask: boolean,
      scope: EditScope,
    ) => Promise<boolean>
    onremove: (event: CalendarEvent, scope: EditScope) => void
    onanswer: (event: CalendarEvent, reply: 'yes' | 'no') => void
    /** A short message for the screen to show. */
    onsay: (message: string, tone?: 'good' | 'bad') => void
    onclose: () => void
  } = $props()

  // Made once, on purpose: if the other phone changes the same event while this
  // is open, the fields must not move under the person typing. Last write wins.
  // svelte-ignore state_referenced_locally
  let form = $state.raw(event === null ? EventForm.blank(kind, day) : EventForm.open(event))
  // svelte-ignore state_referenced_locally
  let mode = $state<'view' | 'edit'>(event === null ? 'edit' : 'view')
  let asking = $state<'save' | 'remove' | 'discard' | null>(null)
  let saving = $state(false)
  let failed = $state(false)

  let draft = $derived(form.draft)
  let isTask = $derived(draft.kind === 'reminder')
  let series = $derived(form.event?.seriesId != null ? form.event.seriesCount : null)
  let ready = $derived(canSave(draft) && !endsTooEarly(draft) && !saving)

  /** Whether saving makes answers already given be about a different evening. */
  let willReask = $derived(
    form.event !== null &&
      confirmState(form.event) !== 'settled' &&
      needsReconfirming(form.original, draft),
  )

  /** On the button, so the day being added to is never in doubt. */
  let when = $derived.by(() => {
    const on =
      draft.endsOn > draft.startsOn && draft.startTime === null
        ? dateRange(draft.startsOn, draft.endsOn)
        : `${shortDayName(draft.startsOn)} ${shortDate(draft.startsOn)}`
    return draft.startTime === null ? on : `${on}, ${draft.startTime}`
  })

  let heading = $derived(isTask ? strings.calendar.kindTask : strings.calendar.kindEvent)

  /**
   * Close, or ask first. Returns whether it closed, which is what the back
   * gesture needs to know — see back-closes.ts.
   */
  export function tryClose(): boolean {
    if (saving) return false
    if (mode === 'edit' && form.dirty) {
      asking = 'discard'
      return false
    }
    onclose()
    return true
  }

  async function save(scope: EditScope | null = null) {
    if (!ready) return
    if (scope === null && form.asksScope) {
      asking = 'save'
      return
    }
    asking = null
    saving = true
    failed = false
    const ok = await onsave(form.event, $state.snapshot(draft) as EventDraft, willReask, scope ?? 'one')
    saving = false
    // On success the screen has closed this already.
    failed = !ok
  }

  /**
   * One ordinary event just goes, because the message afterwards has an Undo.
   * A question is asked only where there is a choice to make (one of a run) or
   * something Undo cannot bring back (answers people have given).
   */
  function remove() {
    if (form.event === null) return
    if (series === null && !form.event.confirmRequested) onremove(form.event, 'one')
    else asking = 'remove'
  }

  function removeWith(scope: EditScope) {
    if (form.event !== null) onremove(form.event, scope)
  }

  function copy() {
    if (form.event === null) return
    form = EventForm.copyOf(form.event)
    mode = 'edit'
  }

  async function share() {
    if (form.event === null) return
    const result = await shareOut(
      form.event.title,
      shareText(form.event, strings.calendar.shareLink),
    )
    if (result === 'copied') onsay(strings.calendar.shareCopied)
    if (result === 'failed') onsay(strings.calendar.shareFailed, 'bad')
  }
</script>

<div class="backdrop" role="presentation" onclick={() => tryClose()}></div>

<div class="sheet" role="dialog" aria-modal="true" aria-label={heading}>
  <header class="head">
    {#if mode === 'edit' && form.event === null}
      <div class="kinds" role="group" aria-label={strings.calendar.kindLabel}>
        {#each ['event', 'reminder'] as const as one (one)}
          <button
            class="kind"
            class:on={draft.kind === one}
            aria-pressed={draft.kind === one}
            onmousedown={(e) => e.preventDefault()}
            onclick={() => form.switchKind(one)}
          >
            {one === 'event' ? strings.calendar.kindEvent : strings.calendar.kindTask}
          </button>
        {/each}
      </div>
    {:else}
      <span class="heading">{heading}</span>
    {/if}
    <button
      class="close"
      aria-label={mode === 'view' ? strings.calendar.close : strings.calendar.cancel}
      onclick={() => tryClose()}><CalIcon name="close" /></button
    >
  </header>

  <div class="body">
    {#if mode === 'view' && form.event}
      <EventDetail event={form.event} onanswer={(reply) => form.event && onanswer(form.event, reply)} />
    {:else}
      {#key form}
        <EventFields
          {form}
          seriesStart={form.event === null ? null : seriesStart}
          {willReask}
          onenter={() => void save()}
        />
      {/key}
    {/if}
  </div>

  <footer class="foot">
    {#if failed}<p class="failed" role="alert">{strings.calendar.saveFailed}</p>{/if}

    {#if asking === 'discard'}
      <p class="question">{strings.calendar.discardAsk}</p>
      <div class="choices">
        <button class="choice danger" onclick={onclose}>{strings.calendar.discard}</button>
        <button class="choice" onclick={() => (asking = null)}>{strings.calendar.keepWriting}</button>
      </div>
    {:else if asking !== null}
      {@const removing = asking === 'remove'}
      <p class="question">
        {#if series === null}
          {strings.calendar.removeConfirm}
        {:else}
          {removing ? strings.calendar.removeWhich(series) : strings.calendar.saveWhich(series)}
        {/if}
      </p>
      <div class="choices">
        <button
          class="choice"
          class:danger={removing}
          onclick={() => (removing ? removeWith('one') : void save('one'))}
        >
          {series === null ? strings.calendar.remove : strings.calendar.justThisOne}
        </button>
        {#if series !== null}
          <button
            class="choice"
            class:danger={removing}
            onclick={() => (removing ? removeWith('series') : void save('series'))}
          >
            {strings.calendar.allOfThem(series)}
          </button>
        {/if}
        <button class="choice quiet" onclick={() => (asking = null)}>
          {strings.calendar.cancel}
        </button>
      </div>
    {:else if mode === 'view'}
      <div class="actions">
        <button class="action danger-text" onclick={remove}>
          <CalIcon name="bin" />{strings.calendar.remove}
        </button>
        <button class="action" onclick={copy}><CalIcon name="copy" />{strings.calendar.copy}</button>
        <button class="action" onclick={() => void share()}>
          <CalIcon name="share" />{strings.calendar.share}
        </button>
        <button class="action main" onclick={() => (mode = 'edit')}>
          <CalIcon name="edit" />{strings.calendar.edit}
        </button>
      </div>
    {:else}
      <button class="save" disabled={!ready} onclick={() => void save()}>
        {#if saving}
          {strings.calendar.saving}
        {:else if form.event === null}
          {strings.calendar.saveAdd(when)}
        {:else}
          {strings.calendar.save}
        {/if}
      </button>
    {/if}
  </footer>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: var(--color-overlay);
    z-index: var(--z-sheet);
    animation: fade var(--dur-base) var(--ease);
  }

  .sheet {
    position: fixed;
    inset: auto 0 0 0;
    z-index: var(--z-sheet);
    display: flex;
    flex-direction: column;
    max-height: 92dvh;
    margin: 0 auto;
    max-width: var(--content-max);
    background: var(--color-surface);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    box-shadow: var(--shadow-2);
    /* The keyboard's height, published by keyboard.ts, so Save is never under
       it on the one screen that always has it up. */
    padding-bottom: calc(env(safe-area-inset-bottom, 0px) + var(--keyboard-inset));
    animation: rise var(--dur-base) var(--ease);
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  @keyframes rise {
    from {
      transform: translateY(var(--space-6));
      opacity: 0;
    }
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-2) var(--space-2) 0 var(--space-4);
  }

  .heading {
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text-muted);
  }

  .kinds {
    display: flex;
    padding: var(--space-1);
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
  }

  .kind {
    min-height: 2.5rem;
    padding: 0 var(--space-4);
    border-radius: var(--radius-full);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .kind.on {
    background: var(--color-surface);
    color: var(--color-text);
    font-weight: var(--weight-bold);
    box-shadow: var(--shadow-1);
  }

  .close {
    display: grid;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
    color: var(--color-text-muted);
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4) var(--space-4);
  }

  .foot {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4) var(--space-3);
    border-top: 1px solid var(--color-border);
  }

  .save,
  .choice {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border-radius: var(--radius-full);
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
    font-weight: var(--weight-bold);
  }

  .save:disabled {
    opacity: 0.4;
  }

  .question {
    font-weight: var(--weight-medium);
  }

  .choices {
    display: flex;
    gap: var(--space-2);
  }

  .choice {
    flex: 1;
    min-width: 0;
    font-size: var(--text-sm);
  }

  .choice.danger {
    background: var(--color-danger);
  }

  .choice.quiet {
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
  }

  .failed {
    font-size: var(--text-sm);
    color: var(--color-danger);
  }

  .actions {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-2);
  }

  .action {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 3.5rem;
    border-radius: var(--radius-md);
    color: var(--color-text-muted);
    font-size: var(--text-xs);
    font-weight: var(--weight-medium);
  }

  .action.main {
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
    font-weight: var(--weight-bold);
  }

  .danger-text {
    color: var(--color-danger);
  }

  button:active:not(:disabled) {
    transform: scale(0.98);
  }

  @media (prefers-reduced-motion: reduce) {
    .backdrop,
    .sheet {
      animation: none;
    }
  }
</style>
