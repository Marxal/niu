<!-- Settings → Appearance: what the whole app looks like on this phone. -->
<script lang="ts">
  import { prefs, setIconStyle, type IconStyle } from '../lib/prefs.svelte'
  import { strings } from '../lib/strings'
  import { THEMES, setTheme, theme } from '../lib/theme.svelte'
  import Segmented from './Segmented.svelte'
  import SettingsGroup from './SettingsGroup.svelte'

  const iconStyles: { id: IconStyle; label: string }[] = [
    { id: 'line', label: strings.prefs.iconsLine },
    { id: 'emoji', label: strings.prefs.iconsEmoji },
    { id: 'inked', label: strings.prefs.iconsInked },
    { id: 'noto', label: strings.prefs.iconsNoto },
  ]
</script>

<SettingsGroup>
  <Segmented
    title={strings.theme.title}
    options={THEMES}
    value={theme.choice}
    onpick={setTheme}
  />
  <div>
    <Segmented
      title={strings.prefs.iconsTitle}
      hint={strings.prefs.iconsHint}
      options={iconStyles}
      value={prefs.iconStyle}
      onpick={setIconStyle}
    />
    <!-- OpenMoji is CC BY-SA 4.0 and asks to be credited where it is used.
         See docs/OPENMOJI.md for what that licence does and doesn't require. -->
    <a class="credit" href="https://openmoji.org" target="_blank" rel="noreferrer">
      {strings.prefs.iconsCredit}
    </a>
    <!-- Not required by Noto's licences, only fair. See docs/NOTO.md. -->
    <a
      class="credit"
      href="https://github.com/googlefonts/noto-emoji"
      target="_blank"
      rel="noreferrer"
    >
      {strings.prefs.iconsNotoCredit}
    </a>
  </div>
</SettingsGroup>

<style>
  .credit {
    display: block;
    margin-top: var(--space-3);
    color: var(--color-text-muted);
    font-size: var(--text-xs);
    text-decoration: none;
  }
</style>
