<!--
  A date or a time you tap, written the way you would say it.

  The phone's own picker is the right one to use, but the box it comes in is
  not: it shows "24/12/2026", which makes you work out what weekday that is, and
  the weekday is the half a family plans by. So the real input is here, full
  size and see-through, over a label that says "Thu 24 Dec". Tapping it is
  tapping the real thing.

  On a phone the tap opens the picker by itself. A desktop browser only does
  that for the little icon, which nobody can see, so it is asked directly —
  `showPicker` is guarded because older browsers lack it and some refuse it.
-->
<script lang="ts">
  let {
    type,
    value,
    text,
    label,
    min,
    wrong = false,
    onchange,
  }: {
    type: 'date' | 'time'
    value: string
    text: string
    label: string
    min?: string | undefined
    wrong?: boolean
    onchange: (value: string) => void
  } = $props()

  function open(event: MouseEvent & { currentTarget: HTMLInputElement }) {
    try {
      event.currentTarget.showPicker?.()
    } catch {
      // The field still works by typing.
    }
  }
</script>

<label class="picker" class:wrong>
  <span class="text" aria-hidden="true">{text}</span>
  <input
    {type}
    {value}
    {min}
    aria-label={label}
    onclick={open}
    onchange={(event) => {
      // Clearing the picker hands back nothing. That is not a day or an hour,
      // so the field keeps what it had.
      const next = event.currentTarget.value
      if (next === '') event.currentTarget.value = value
      else onchange(next)
    }}
  />
</label>

<style>
  .picker {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--tap-min);
    padding: 0 var(--space-4);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    background: var(--color-bg);
    color: var(--color-text);
    font-size: var(--text-base);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .picker:focus-within {
    border-color: var(--color-tab-calendar);
  }

  .wrong {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: none;
    opacity: 0;
    /* 16px, or the phone zooms the page when it takes focus. */
    font-size: var(--text-base);
    cursor: pointer;
  }
</style>
