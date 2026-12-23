<!--
  Everything about an event that is usually left alone, as one row of buttons.

  Round 13 to 20 gave each of these its own labelled section, and together they
  were three quarters of the sheet — so with the keyboard up, which is how a new
  event always starts, you could see the title and half a date. Most events use
  none of them.

  So each one is a button that **says what it is set to**. Off, it is a quiet
  word: "Remind". On, it is filled in and reads "15 min before". You can see
  everything an event has without opening anything, and tapping one opens just
  that control underneath. One at a time, because two open is a long form again.

  Asking somebody to confirm is the exception: it is a yes or a no, so the
  button itself is the switch.
-->
<script lang="ts">
  import { type ReminderOffset, EVENT_COLOURS, REMINDER_OFFSETS } from '../lib/calendar'
  import { addDays, daysBetween, shortDate, shortDayName } from '../lib/dates'
  import { tagStyle } from '../lib/dish-tags'
  import type { EventForm } from '../lib/event-form.svelte'
  import { people, personName } from '../lib/people.svelte'
  import {
    MAX_OCCURRENCES,
    MIN_REPEAT_COUNT,
    REPEAT_KINDS,
    clampCount,
    lastOccurrence,
  } from '../lib/recurrence'
  import { strings } from '../lib/strings'
  import CalIcon from './CalIcon.svelte'
  import EventAnswers from './EventAnswers.svelte'

  let {
    form,
    seriesStart,
    willReask,
  }: {
    form: EventForm
    /** First day of the run this belongs to — what the count counts from. */
    seriesStart: string | null
    willReask: boolean
  } = $props()

  type Panel = 'remind' | 'repeat' | 'place' | 'notes' | 'colour'
  let open = $state<Panel | null>(null)

  let draft = $derived(form.draft)

  /** The one other *account*, when there is exactly one, so the button can say
   *  a name. A five-year-old on the Who row has no phone to be asked on. */
  let other = $derived(
    people.accounts.length === 2 ? (people.accounts.find((p) => p !== people.me) ?? null) : null,
  )

  let remindHint = $derived.by(() => {
    if (people.alone) return strings.calendar.remindHintSolo
    if (other) return strings.calendar.remindHintOne(personName(other))
    return strings.calendar.remindHintEveryone
  })

  /**
   * The last day of the run, counted from the run's own first day.
   *
   * Changing how many times rebuilds from the first (reshapeSeries), so
   * counting from whichever one is open would promise a day the save would not
   * deliver.
   */
  let lastDay = $derived.by(() => {
    const first =
      seriesStart === null
        ? draft.startsOn
        : addDays(seriesStart, daysBetween(form.original.startsOn, draft.startsOn))
    const last = lastOccurrence(first, draft.repeat, draft.repeatCount)
    return `${shortDayName(last)} ${shortDate(last)}`
  })

  function toggle(panel: Panel) {
    open = open === panel ? null : panel
  }

  /** Tapping the one already on turns it off; there is no separate "none". */
  function remind(offset: ReminderOffset) {
    form.set({ ...draft, remind: draft.remind === offset ? null : offset })
  }

  function count(by: number) {
    form.set({ ...draft, repeatCount: clampCount(draft.repeatCount + by) }, 'repeat')
  }

  function focusOnOpen(node: HTMLElement) {
    node.focus({ preventScroll: true })
    node.scrollIntoView({ block: 'nearest' })
  }
</script>

<div class="options">
  <button
    class="option"
    class:on={draft.remind !== null}
    class:open={open === 'remind'}
    aria-expanded={open === 'remind'}
    onclick={() => toggle('remind')}
  >
    <CalIcon name="bell" />
    {draft.remind ? strings.calendar.remindNames[draft.remind] : strings.calendar.remindLabel}
  </button>

  {#if !people.alone}
    <button
      class="option"
      class:on={draft.askConfirm}
      aria-pressed={draft.askConfirm}
      onclick={() => form.set({ ...draft, askConfirm: !draft.askConfirm })}
    >
      <CalIcon name="ask" />
      {other ? strings.calendar.askChip(personName(other)) : strings.calendar.askChipEveryone}
    </button>
  {/if}

  <button
    class="option"
    class:on={draft.repeat !== 'none'}
    class:open={open === 'repeat'}
    aria-expanded={open === 'repeat'}
    onclick={() => toggle('repeat')}
  >
    <CalIcon name="repeat" />
    {draft.repeat === 'none'
      ? strings.calendar.repeatLabel
      : strings.calendar.repeatShort(strings.calendar.repeatNames[draft.repeat], draft.repeatCount)}
  </button>

  <button
    class="option"
    class:on={draft.location.trim() !== ''}
    class:open={open === 'place'}
    aria-expanded={open === 'place'}
    onclick={() => toggle('place')}
  >
    <CalIcon name="place" />
    <span class="clip">{draft.location.trim() || strings.calendar.whereLabel}</span>
  </button>

  <button
    class="option"
    class:on={draft.notes.trim() !== ''}
    class:open={open === 'notes'}
    aria-expanded={open === 'notes'}
    onclick={() => toggle('notes')}
  >
    <CalIcon name="note" />
    <span class="clip">{draft.notes.trim() || strings.calendar.notesLabel}</span>
  </button>

  <button
    class="option"
    class:open={open === 'colour'}
    aria-expanded={open === 'colour'}
    onclick={() => toggle('colour')}
  >
    <span class="blob" style={tagStyle(draft.colour)}></span>
    {strings.calendar.colourLabel}
  </button>
</div>

{#if draft.askConfirm && !form.original.askConfirm}
  <p class="hint">{strings.calendar.askHint}</p>
{/if}
{#if willReask && draft.askConfirm}
  <p class="hint warn">{strings.calendar.reconfirm}</p>
{/if}
{#if (form.event?.confirmations.length ?? 0) > 0}
  <EventAnswers confirmations={form.event?.confirmations ?? []} />
{/if}

{#if open === 'remind'}
  <div class="panel">
    <div class="chips">
      {#each REMINDER_OFFSETS as offset (offset)}
        <button
          class="chip"
          class:on={draft.remind === offset}
          aria-pressed={draft.remind === offset}
          onclick={() => remind(offset)}>{strings.calendar.remindNames[offset]}</button
        >
      {/each}
    </div>
    {#if draft.remind}<p class="hint">{remindHint}</p>{/if}
  </div>
{:else if open === 'repeat'}
  <div class="panel">
    <div class="chips">
      {#each REPEAT_KINDS as kind (kind)}
        <button
          class="chip"
          class:on={draft.repeat === kind}
          aria-pressed={draft.repeat === kind}
          onclick={() => form.set({ ...draft, repeat: kind }, 'repeat')}
          >{strings.calendar.repeatNames[kind]}</button
        >
      {/each}
    </div>
    {#if draft.repeat !== 'none'}
      <div class="count">
        <button
          class="step"
          aria-label={strings.calendar.fewerTimes}
          disabled={draft.repeatCount <= MIN_REPEAT_COUNT}
          onclick={() => count(-1)}>−</button
        >
        <span class="number">{draft.repeatCount}</span>
        <button
          class="step"
          aria-label={strings.calendar.moreTimes}
          disabled={draft.repeatCount >= MAX_OCCURRENCES}
          onclick={() => count(1)}>+</button
        >
        <span class="hint">{strings.calendar.repeatSummary(draft.repeatCount, lastDay)}</span>
      </div>
    {/if}
    {#if form.reshapes}<p class="hint warn">{strings.calendar.repeatChangeHint}</p>{/if}
  </div>
{:else if open === 'place'}
  <input
    class="input"
    type="text"
    maxlength="200"
    enterkeyhint="done"
    aria-label={strings.calendar.whereLabel}
    placeholder={strings.calendar.wherePlaceholder}
    value={draft.location}
    oninput={(e) => form.set({ ...draft, location: e.currentTarget.value })}
    onkeydown={(e) => {
      if (e.key === 'Enter') open = null
    }}
    use:focusOnOpen
  />
{:else if open === 'notes'}
  <textarea
    class="input notes"
    rows="3"
    maxlength="2000"
    aria-label={strings.calendar.notesLabel}
    placeholder={strings.calendar.notesPlaceholder}
    value={draft.notes}
    oninput={(e) => form.set({ ...draft, notes: e.currentTarget.value })}
    use:focusOnOpen
  ></textarea>
{:else if open === 'colour'}
  <div class="colours">
    {#each EVENT_COLOURS as colour (colour)}
      <button
        class="swatch"
        class:on={draft.colour === colour}
        style={tagStyle(colour)}
        aria-label={colour}
        aria-pressed={draft.colour === colour}
        onclick={() => form.set({ ...draft, colour })}
      ></button>
    {/each}
  </div>
{/if}

<style>
  .options,
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .option,
  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    max-width: 100%;
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    background: var(--color-bg);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .option {
    flex: 1 1 auto;
  }

  .chip {
    border-color: transparent;
    background: var(--color-surface);
  }

  .option.open {
    border-color: var(--color-tab-calendar);
    color: var(--color-text);
  }

  .on {
    border-color: var(--color-tab-calendar);
    background: var(--color-tab-calendar);
    color: var(--color-accent-ink);
  }

  /* A long address must not push the other buttons off the row. */
  .clip {
    max-width: 9rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .blob {
    width: 1.125rem;
    height: 1.125rem;
    border-radius: var(--radius-full);
    background: var(--tag-ink);
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--color-surface-sunken);
  }

  .count {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .step {
    flex: none;
    width: var(--tap-min);
    height: var(--tap-min);
    border-radius: var(--radius-full);
    background: var(--color-surface);
    font-size: var(--text-lg);
    line-height: 1;
  }

  .step:disabled {
    opacity: 0.35;
  }

  .number {
    min-width: 1.5rem;
    text-align: center;
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
    font-variant-numeric: tabular-nums;
  }

  .hint {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .warn {
    color: var(--color-warning);
  }

  .input {
    width: 100%;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    color: var(--color-text);
    /* 16px, or the phone zooms the page on focus. */
    font-size: var(--text-base);
    font-family: inherit;
  }

  .notes {
    padding: var(--space-3);
    line-height: var(--leading-normal);
  }

  .colours {
    display: flex;
    gap: var(--space-2);
  }

  .swatch {
    flex: 1;
    min-height: var(--tap-min);
    border: 2px solid var(--tag-ink);
    border-radius: var(--radius-full);
    background: var(--tag-fill);
  }

  .swatch.on {
    background: var(--tag-ink);
  }

  button:active:not(:disabled) {
    transform: scale(0.97);
  }
</style>
