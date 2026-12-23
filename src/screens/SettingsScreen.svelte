<!--
  Settings: one short page, and a page behind each thing on it.

  Until round 26 this was a single scroll of every option in the app. Now the
  first page is what you came for — who lives here, your menu, this phone — with
  what each is set to written under its name. The options for a tab live behind
  that tab's own row in the menu, so there is one place to look for each.

  A page is the second segment of the address (`#/settings/shopping`), which is
  what makes Android's back button step out of it. An address with no page
  behind it shows the first page rather than nothing.

  The Install row disappears once the app is installed (round 21). While it is
  relevant, the button only appears when Chrome has offered us a prompt; where
  the browser can't, the row explains itself instead.
-->
<script lang="ts">
  import { auth, signOut } from '../lib/auth.svelte'
  import { install, promptInstall } from '../lib/install.svelte'
  import { people, personName } from '../lib/people.svelte'
  import { hrefFor } from '../lib/router'
  import { strings } from '../lib/strings'
  import { THEMES, theme } from '../lib/theme.svelte'
  import Chevron from '../components/Chevron.svelte'
  import HouseholdCard from '../components/HouseholdCard.svelte'
  import MenuCard from '../components/MenuCard.svelte'
  import NotifyCard from '../components/NotifyCard.svelte'
  import PersonAvatar from '../components/PersonAvatar.svelte'
  import SettingsAppearance from '../components/SettingsAppearance.svelte'
  import SettingsCalendar from '../components/SettingsCalendar.svelte'
  import SettingsGroup from '../components/SettingsGroup.svelte'
  import SettingsMeals from '../components/SettingsMeals.svelte'
  import SettingsRow from '../components/SettingsRow.svelte'
  import SettingsShopping from '../components/SettingsShopping.svelte'
  import TabIcon from '../components/TabIcon.svelte'

  let { page }: { page: string | null } = $props()

  const pages = {
    household: { title: strings.settings.householdRow, body: HouseholdCard },
    shopping: { title: strings.tabs.shopping.label, body: SettingsShopping },
    meals: { title: strings.tabs.meals.label, body: SettingsMeals },
    calendar: { title: strings.tabs.calendar.label, body: SettingsCalendar },
    appearance: { title: strings.settings.appearanceRow, body: SettingsAppearance },
  }

  let open = $derived(
    page !== null && Object.hasOwn(pages, page) ? pages[page as keyof typeof pages] : null,
  )

  let signedIn = $derived(auth.status === 'signed-in')
  let themeLabel = $derived(THEMES.find((t) => t.id === theme.choice)?.label ?? null)

  let root = $state<HTMLElement | null>(null)

  // Every page starts at its top. The scrolling element is the shell's <main>
  // and outlives the page, so it would otherwise keep the last one's position.
  $effect(() => {
    void page
    root?.closest('main')?.scrollTo(0, 0)
  })
</script>

<section class="settings" bind:this={root}>
  {#if open}
    {@const Body = open.body}
    <a class="back" href={hrefFor('settings')}><Chevron back />{strings.settings.back}</a>
    <h1>{open.title}</h1>
    <Body />
  {:else}
    <h1>{strings.header.settings}</h1>

    {#if signedIn}
      <SettingsGroup title={strings.settings.homeGroup} flush>
        <SettingsRow
          href={hrefFor('settings', 'household')}
          title={strings.settings.householdRow}
          detail={people.list.map(personName).join(', ')}
        >
          {#snippet lead()}<PersonAvatar person={people.me} size="md" />{/snippet}
        </SettingsRow>
      </SettingsGroup>
    {/if}

    <MenuCard />

    <SettingsGroup title={strings.settings.phoneGroup} flush>
      <SettingsRow
        href={hrefFor('settings', 'appearance')}
        title={strings.settings.appearanceRow}
        detail={themeLabel}
      >
        {#snippet lead()}<TabIcon name="settings" />{/snippet}
      </SettingsRow>

      {#if signedIn}<NotifyCard />{/if}

      {#if !install.installed}
        <div class="row">
          <div class="text">
            <h3>{strings.settings.installTitle}</h3>
            <p>
              {#if install.available}
                {strings.settings.availableBody}
              {:else}
                {strings.settings.unavailableBody}
                <strong>{strings.settings.unavailableAction}</strong>.
              {/if}
            </p>
          </div>
          {#if install.available}
            <button class="button" onclick={promptInstall}>{strings.settings.installButton}</button>
          {/if}
        </div>
      {/if}
    </SettingsGroup>

    <SettingsGroup title={strings.settings.accountTitle} flush>
      <div class="row">
        {#if signedIn}
          <div class="text">
            <p>{strings.settings.signedInAs}</p>
            <h3>{auth.email ?? ''}</h3>
          </div>
          <button class="button ghost" onclick={signOut}>{strings.auth.signOut}</button>
        {:else}
          <div class="text">
            <h3>{strings.settings.notConnectedTitle}</h3>
            <p>{strings.settings.notConnectedBody}</p>
          </div>
        {/if}
      </div>
    </SettingsGroup>

    {#if auth.error}<p class="error" role="alert">{auth.error}</p>{/if}

    <p class="version">{strings.settings.version}</p>
  {/if}
</section>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    min-width: 0;
    /* Extra room at the bottom so the last card never hugs the nav bar. */
    padding: var(--space-4) var(--space-4) var(--space-6);
  }

  h1 {
    font-size: var(--text-xl);
    font-weight: var(--weight-bold);
    letter-spacing: -0.01em;
  }

  .back {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    align-self: flex-start;
    min-height: var(--tap-min);
    margin-left: calc(var(--space-2) * -1);
    /* Pulls the title up under it: they are one heading, not two sections. */
    margin-bottom: calc(var(--space-5) * -1);
    padding-right: var(--space-2);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    text-decoration: none;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-3) var(--space-4);
  }

  /* A flex item won't shrink below its longest word without this, and an email
     address is one long word: it pushed the page wider than the screen. */
  .text {
    min-width: 0;
  }

  h3 {
    font-size: var(--text-base);
    font-weight: var(--weight-medium);
    overflow-wrap: anywhere;
  }

  p {
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  .button {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-5);
    border-radius: var(--radius-full);
    background: var(--color-accent);
    color: var(--color-accent-ink);
    font-weight: var(--weight-medium);
  }

  .button:active {
    background: var(--color-accent-hover);
  }

  /* Sign out shouldn't compete with Install for attention. */
  .button.ghost {
    padding: 0 var(--space-4);
    border: 1px solid var(--color-border-strong);
    background: none;
    color: var(--color-text-muted);
  }

  .button.ghost:active {
    background: var(--color-surface-sunken);
  }

  .error {
    color: var(--color-danger);
    text-align: center;
  }

  .version {
    text-align: center;
    color: var(--color-text-faint);
    font-size: var(--text-xs);
  }
</style>
