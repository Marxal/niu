<!--
  The form half of the event sheet: what, when, who, and a row for the rest.

  NIU.md §4.3's target is tap a day → type a title → set a time → tap avatars →
  done. Since round 24 there is a shorter one: **type it all and press Enter**.
  "Dinner with Marta Thursday 18:30" sets the day, the hour and the face as you
  write, and the line under the title says what was understood.

  That line is the whole safety of the feature. It shows exactly what will be
  saved, and "Keep my words" beside it turns the reading off, so a wrong guess
  costs one tap rather than a wrong event.

  Below it, one of two things that save the rest of the typing:
    Same as last time   you have written "Gym" before; take its time, place,
                        colour and people
    Same time as …      somebody is already busy then. It informs and never
                        blocks — two things at once is sometimes the plan.
-->
<script lang="ts">
  import type { EventForm } from '../lib/event-form.svelte'
  import { dateRange, shortDate, shortDayName, timeLabel } from '../lib/dates'
  import { endsTooEarly, moveEndDay, moveStartDay, moveStartTime } from '../lib/draft-edit'
  import { tagStyle } from '../lib/dish-tags'
  import { people } from '../lib/people.svelte'
  import { strings } from '../lib/strings'
  import EventOptions from './EventOptions.svelte'
  import PersonAvatar from './PersonAvatar.svelte'
  import PickerField from './PickerField.svelte'
  import Toggle from './Toggle.svelte'

  let {
    form,
    seriesStart,
    willReask,
    onenter,
  }: {
    form: EventForm
    seriesStart: string | null
    willReask: boolean
    onenter: () => void
  } = $props()

  let draft = $derived(form.draft)
  let isTask = $derived(draft.kind === 'reminder')
  let allDay = $derived(draft.startTime === null)

  /** A task is a day and maybe an hour. It only shows an end if it has one. */
  let showsEnd = $derived(!isTask || draft.endsOn > draft.startsOn || draft.endTime !== null)

  const day = (key: string) => `${shortDayName(key)} ${shortDate(key)}`

  /** Only what the *words* said, not the whole event — that is right below. */
  let understood = $derived.by(() => {
    const read = form.read
    if (read === null || !read.found) return ''
    const parts: string[] = []
    if (draft.title !== '') parts.push(`“${draft.title}”`)
    if (read.day !== null) {
      parts.push(draft.endsOn > draft.startsOn && read.endDay ? dateRange(draft.startsOn, draft.endsOn) : day(draft.startsOn))
    }
    if (read.startTime !== null || read.minutes !== null) {
      parts.push(timeLabel(draft.startTime, draft.endTime))
    }
    if (read.repeat !== null && draft.repeat !== 'none') {
      parts.push(strings.calendar.repeatNames[draft.repeat])
    }
    return parts.filter((part) => part !== '').join(' · ')
  })

  /**
   * The keyboard up on a new one, straight away (round 11.1). `autofocus` alone
   * leaves it down on Chrome for Android; a real `.focus()` inside the tap that
   * opened the sheet raises it. Not when changing one: opening something to fix
   * its time should not cover half the screen.
   */
  function focusIfNew(node: HTMLInputElement) {
    if (form.event === null) node.focus({ preventScroll: true })
  }
</script>

<input
  class="title"
  type="text"
  autocomplete="off"
  enterkeyhint="done"
  maxlength="160"
  aria-label={strings.calendar.titleLabel}
  placeholder={isTask ? strings.calendar.reminderPlaceholder : strings.calendar.eventPlaceholder}
  value={form.manual.title}
  oninput={(e) => form.type(e.currentTarget.value)}
  onkeydown={(e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      onenter()
    }
  }}
  use:focusIfNew
/>

{#if understood !== ''}
  <div class="understood" role="status">
    <span class="said">{strings.calendar.understood} <b>{understood}</b></span>
    <button class="keep" onclick={() => form.keepWords()}>{strings.calendar.keepTyped}</button>
  </div>
{/if}

{#if form.suggestions.length > 0}
  <div class="again">
    <span class="again-label">{strings.calendar.sameAsBefore}</span>
    <!-- mousedown would take the focus, and with it the keyboard. Same fix as
         the shopping search, round 22. -->
    <div class="again-row" role="presentation" onmousedown={(e) => e.preventDefault()}>
      {#each form.suggestions as past (past.id)}
        <button class="past" style={tagStyle(past.colour)} onclick={() => form.sameAs(past)}>
          <span class="past-title">{past.title}</span>
          {#if past.startTime || past.location}
            <span class="past-more">
              {[past.startTime, past.location].filter(Boolean).join(' · ')}
            </span>
          {/if}
        </button>
      {/each}
    </div>
  </div>
{/if}

<div class="when">
  {#if isTask}
    <div class="line">
      <span class="edge">{strings.calendar.dayLabel}</span>
      <PickerField
        type="date"
        value={draft.startsOn}
        text={day(draft.startsOn)}
        label={strings.calendar.dayLabel}
        onchange={(v) => form.set(moveStartDay(draft, v), 'day')}
      />
      {#if draft.startTime === null}
        <button class="quiet" onclick={() => form.allDay(false)}>{strings.calendar.addTime}</button>
      {:else}
        <PickerField
          type="time"
          value={draft.startTime}
          text={draft.startTime}
          label={strings.calendar.startTimeLabel}
          onchange={(v) => form.set(moveStartTime(draft, v), 'time')}
        />
        <button
          class="quiet drop"
          aria-label={strings.calendar.dropTime}
          onclick={() => form.allDay(true)}>✕</button
        >
      {/if}
    </div>
  {:else}
    <!-- Google's shape (round 13): one switch, a start line and an end line. A
         holiday is simply what happens when the second day changes. -->
    <Toggle label={strings.calendar.allDayLabel} on={allDay} onchange={(on) => form.allDay(on)} />
    <div class="line">
      <span class="edge">{strings.calendar.startsLabel}</span>
      <PickerField
        type="date"
        value={draft.startsOn}
        text={day(draft.startsOn)}
        label={strings.calendar.startsLabel}
        onchange={(v) => form.set(moveStartDay(draft, v), 'day')}
      />
      {#if draft.startTime !== null}
        <PickerField
          type="time"
          value={draft.startTime}
          text={draft.startTime}
          label={strings.calendar.startTimeLabel}
          onchange={(v) => form.set(moveStartTime(draft, v), 'time')}
        />
      {/if}
    </div>
  {/if}

  {#if showsEnd}
    <div class="line">
      <span class="edge">{strings.calendar.endsLabel}</span>
      <PickerField
        type="date"
        value={draft.endsOn}
        text={day(draft.endsOn)}
        min={draft.startsOn}
        label={strings.calendar.endsLabel}
        onchange={(v) => form.set(moveEndDay(draft, v), 'day', 'time')}
      />
      {#if draft.startTime !== null}
        <PickerField
          type="time"
          value={draft.endTime ?? ''}
          text={draft.endTime ?? '–'}
          label={strings.calendar.endTimeLabel}
          wrong={endsTooEarly(draft)}
          onchange={(v) => form.set({ ...draft, endTime: v }, 'time')}
        />
      {/if}
    </div>
  {/if}

  {#if endsTooEarly(draft)}
    <p class="hint error">{strings.calendar.timeOrderError}</p>
  {:else if form.busy.length > 0}
    <p class="hint warn" role="status">
      {strings.calendar.clash(
        form.busy
          .slice(0, 2)
          .map((e) => [e.title, e.startTime].filter(Boolean).join(' '))
          .join(', '),
      )}{form.busy.length > 2 ? ` +${form.busy.length - 2}` : ''}
    </p>
  {/if}
</div>

{#if people.list.length > 1}
  <div class="who">
    <span class="edge">{strings.calendar.whoLabel}</span>
    <div class="faces">
      {#each people.list as person (person.id)}
        <PersonAvatar
          {person}
          size="lg"
          on={draft.attendees.includes(person.id)}
          onclick={() => form.toggleWho(person.id)}
        />
      {/each}
    </div>
  </div>
{/if}

<EventOptions {form} {seriesStart} {willReask} />

<style>
  /* Big and borderless: a heading you are writing, not a field you are
     completing. */
  .title {
    width: 100%;
    min-height: var(--tap-min);
    padding: 0 var(--space-1);
    border: none;
    border-bottom: 2px solid var(--color-border-strong);
    border-radius: 0;
    background: none;
    color: var(--color-text);
    font-family: inherit;
    font-size: var(--text-xl);
    font-weight: var(--weight-medium);
  }

  .title::placeholder {
    color: var(--color-text-faint);
  }

  .title:focus {
    outline: none;
    border-bottom-color: var(--color-tab-calendar);
  }

  .understood {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-left: var(--space-3);
    border-radius: var(--radius-md);
    background: var(--color-surface-sunken);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .said {
    min-width: 0;
    padding: var(--space-2) 0;
  }

  .said b {
    color: var(--color-tab-calendar);
    font-weight: var(--weight-bold);
  }

  .keep {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    color: var(--color-text-muted);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .again {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .again-label {
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }

  /* Sideways, so three suggestions cost one line. Bleeds to the sheet's edge,
     which is what says there is more to pull in. */
  .again-row {
    display: flex;
    gap: var(--space-2);
    margin-inline: calc(var(--space-4) * -1);
    padding-inline: var(--space-4);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .past {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    max-width: 14rem;
    min-height: var(--tap-min);
    padding: var(--space-1) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--tag-fill);
    color: var(--tag-ink);
    text-align: left;
    line-height: var(--leading-tight);
  }

  .past-title,
  .past-more {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .past-title {
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
  }

  .past-more {
    font-size: var(--text-xs);
  }

  .when {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .line,
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .edge {
    flex: none;
    width: 3.25rem;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  .faces {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  .quiet {
    min-height: var(--tap-min);
    padding: 0 var(--space-3);
    color: var(--color-tab-calendar);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .drop {
    min-width: var(--tap-min);
    color: var(--color-text-muted);
  }

  .hint {
    font-size: var(--text-sm);
  }

  .warn {
    color: var(--color-warning);
  }

  .error {
    color: var(--color-danger);
  }

  button:active {
    transform: scale(0.97);
  }
</style>
