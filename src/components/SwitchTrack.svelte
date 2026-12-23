<!--
  The track and knob of a switch, and only that: a picture, not a control.

  Out of Toggle.svelte in round 24, because the menu in Settings needs a switch
  whose label is a separate link beside it, and two drawings of one switch would
  drift apart. Whoever uses this owns the button around it.
-->
<script lang="ts">
  let { on }: { on: boolean } = $props()
</script>

<span class="track" class:on aria-hidden="true"><span class="knob"></span></span>

<style>
  .track {
    flex: none;
    position: relative;
    width: 2.75rem;
    height: 1.625rem;
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
    box-shadow: inset 0 0 0 1px var(--color-border-strong);
    transition: background var(--dur-fast) var(--ease);
  }

  .track.on {
    background: var(--color-tab-calendar);
    box-shadow: none;
  }

  .knob {
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: var(--radius-full);
    background: var(--color-surface);
    box-shadow: var(--shadow-1);
    transition: transform var(--dur-fast) var(--ease);
  }

  .track.on .knob {
    transform: translateX(1.125rem);
  }

  @media (prefers-reduced-motion: reduce) {
    .track,
    .knob {
      transition: none;
    }
  }
</style>
