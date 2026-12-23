<!--
  Settings → Meals: which meals a day has.

  Switches rather than the pick-one control the other pages use, because this is
  not pick-one: any mix is allowed except none. The last one on is disabled
  rather than failing on tap — a day with no meals has nothing to plan into.
-->
<script lang="ts">
  import { household } from '../lib/household.svelte'
  import { MEALS, MEAL_LABELS, type Meal } from '../lib/plan'
  import { plan, setHouseholdMeals } from '../lib/plan.svelte'
  import { strings } from '../lib/strings'
  import SettingsGroup from './SettingsGroup.svelte'
  import Toggle from './Toggle.svelte'

  /** Kept in MEALS order, so breakfast is always drawn before dinner. */
  function setMeal(meal: Meal, on: boolean) {
    void setHouseholdMeals(
      MEALS.filter((m) => (m === meal ? on : household.meals.includes(m))),
    )
  }
</script>

<SettingsGroup title={strings.prefs.mealsTitle} hint={strings.prefs.mealsHint}>
  {#each MEALS as meal (meal)}
    {@const on = household.meals.includes(meal)}
    <div>
      <Toggle
        label={MEAL_LABELS[meal]}
        {on}
        disabled={on && household.meals.length === 1}
        onchange={(next) => setMeal(meal, next)}
      />
    </div>
  {/each}
</SettingsGroup>

{#if plan.error}<p class="error" role="alert">{plan.error}</p>{/if}

<style>
  .error {
    color: var(--color-danger);
    font-size: var(--text-sm);
  }
</style>
