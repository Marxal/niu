<!-- Settings → Calendar: two switches for this phone, and Google. -->
<script lang="ts">
  import { auth } from '../lib/auth.svelte'
  import { prefs, setAskConfirm, setWeekNumbers } from '../lib/prefs.svelte'
  import { strings } from '../lib/strings'
  import GoogleCard from './GoogleCard.svelte'
  import SettingsGroup from './SettingsGroup.svelte'
  import Toggle from './Toggle.svelte'
</script>

<SettingsGroup>
  <div>
    <Toggle
      label={strings.prefs.weeksTitle}
      hint={strings.prefs.weeksHint}
      on={prefs.weekNumbers}
      onchange={setWeekNumbers}
    />
  </div>
  <div>
    <Toggle
      label={strings.prefs.askTitle}
      hint={strings.prefs.askHint}
      on={prefs.askConfirm}
      onchange={setAskConfirm}
    />
  </div>
</SettingsGroup>

{#if auth.status === 'signed-in'}
  <GoogleCard />
{/if}
