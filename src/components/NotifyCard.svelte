<!--
  Phone notifications, as one switch.

  It was a card of four paragraphs until round 26. The three things it has to
  get across still fit under a switch:

  1. **Two things buzz, and only two** — being asked to confirm, and the answer
     to one you sent. That restraint is why anybody leaves it on.
  2. **This phone, not this account.** Off here leaves the other phone alone.
  3. **"No" is not undoable from here.** Once Android has the answer, only
     Android's own settings can change it, so the switch gives way to a sentence
     saying where to go rather than sitting there doing nothing.
-->
<script lang="ts">
  import { disablePush, enablePush, loadPush, push } from '../lib/push.svelte'
  import { strings } from '../lib/strings'

  import Toggle from './Toggle.svelte'

  // Read-only and promptless, so it is safe every time Settings opens: it only
  // asks the browser what it already decided.
  $effect(() => {
    void loadPush()
  })

  let hint = $derived(
    push.status === 'unavailable'
      ? strings.push.unavailableBody
      : push.status === 'blocked'
        ? strings.push.blockedBody
        : push.status === 'asking'
          ? strings.push.asking
          : strings.push.body,
  )
</script>

<div class="notify">
  <Toggle
    label={strings.push.title}
    {hint}
    on={push.status === 'on'}
    disabled={push.status !== 'on' && push.status !== 'off'}
    onchange={(on) => void (on ? enablePush() : disablePush())}
  />
  {#if push.error}<p class="error" role="alert">{push.error}</p>{/if}
</div>

<style>
  .notify {
    padding: var(--space-3) var(--space-4);
  }

  .error {
    margin-top: var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-danger);
  }
</style>
