<!--
  A switch: a label with an on/off track beside it.

  The app's usual way of saying yes-or-no is a chip that fills in when it is on
  (`.chip.on`), and that works well in a row of several where only one is
  chosen. It works badly for a lone question — a filled chip reading "All day"
  says *what* rather than *whether*, and you have to have seen it in both states
  to know which one you are looking at.

  A switch says whether by itself, which is why Google's event editor uses one
  for exactly this question and why round 13 brought one in. The event
  sheet uses it, and since round 24 so does Settings.

  It is a real `<button role="switch">` rather than a checkbox, because the whole
  row is the tap target and 48px of it should be, not the 20px track on the end.
-->
<script lang="ts">
  import SwitchTrack from './SwitchTrack.svelte'

  let {
    label,
    on,
    hint = null,
    disabled = false,
    onchange,
  }: {
    label: string
    on: boolean
    /** A quiet line under the label, when the switch needs a word of context. */
    hint?: string | null
    disabled?: boolean
    onchange: (on: boolean) => void
  } = $props()
</script>

<button
  class="toggle"
  type="button"
  role="switch"
  aria-checked={on}
  {disabled}
  onclick={() => onchange(!on)}
>
  <span class="text">
    <span class="label">{label}</span>
    {#if hint}<span class="hint">{hint}</span>{/if}
  </span>
  <span class="track-slot"><SwitchTrack {on} /></span>
</button>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--tap-min);
    padding: 0;
    border: none;
    background: none;
    color: var(--color-text);
    text-align: left;
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .track-slot {
    flex: none;
    display: flex;
  }

  .label {
    font-size: var(--text-base);
  }

  .hint {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }

  /* Not the hint: when a switch can't be used, that line is saying why. */
  .toggle:disabled .label,
  .toggle:disabled .track-slot {
    opacity: 0.5;
  }
</style>
