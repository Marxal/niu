<!-- Settings → Shopping: how the list looks on this phone, and the shops. -->
<script lang="ts">
  import { auth } from '../lib/auth.svelte'
  import {
    SORT_MODES,
    prefs,
    setSortMode,
    setViewMode,
    type ViewMode,
  } from '../lib/prefs.svelte'
  import { strings } from '../lib/strings'
  import Segmented from './Segmented.svelte'
  import SettingsGroup from './SettingsGroup.svelte'
  import ShopsCard from './ShopsCard.svelte'

  const viewModes: { id: ViewMode; label: string }[] = [
    { id: 'grid-4', label: strings.prefs.viewGrid4 },
    { id: 'grid-3', label: strings.prefs.viewGrid3 },
    { id: 'list', label: strings.prefs.viewList },
  ]
</script>

<SettingsGroup title={strings.settings.listTitle}>
  <Segmented
    title={strings.prefs.sortTitle}
    hint={strings.prefs.sortHint}
    options={SORT_MODES}
    value={prefs.sortMode}
    columns={2}
    onpick={setSortMode}
  />
  <Segmented
    title={strings.prefs.viewTitle}
    options={viewModes}
    value={prefs.viewMode}
    onpick={setViewMode}
  />
</SettingsGroup>

{#if auth.status === 'signed-in'}
  <ShopsCard userId={auth.userId} />
{/if}
