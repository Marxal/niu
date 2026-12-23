<!--
  The shopping list, and the picker you add from — on one screen.

  There is no "Add items" button any more. The catalogue lives directly under the
  list, the way Bring! does it, so adding is never a trip to another screen and
  back: you can see what's on the list while you tap the next thing onto it.

  Reading down the screen:
    1. which shop you're in, once there is more than one
    2. what you still need, in the order this shop is walked
    3. what's in the trolley
    4. "you usually need…", when something looks due
    5. the tiles worth tapping first — this household's own habits, falling back
       to a hand-picked "typical stuff" order before it has learned any
    6. every category, collapsed — Dishes first, then the catalogue's own
    7. the search field, pinned above the nav where a thumb reaches

  Typing is its own component: SearchDock.svelte owns the field and everything
  that stacks on it, and hands back "add this, with this amount". This screen
  owns what adding *means* — including the bar that appears afterwards.
-->
<script lang="ts">
  import { flip } from 'svelte/animate'
  import { slide } from 'svelte/transition'
  import AddedBar from '../components/AddedBar.svelte'
  import CategorySection from '../components/CategorySection.svelte'
  import EmptyBasket from '../components/EmptyBasket.svelte'
  import Flash from '../components/Flash.svelte'
  import ItemDetailSheet from '../components/ItemDetailSheet.svelte'
  import ItemTile from '../components/ItemTile.svelte'
  import MagicListSheet from '../components/MagicListSheet.svelte'
  import Placeholder from '../components/Placeholder.svelte'
  import SearchDock from '../components/SearchDock.svelte'
  import SortSheet from '../components/SortSheet.svelte'
  import { auth } from '../lib/auth.svelte'
  import { isConfigured } from '../lib/config'
  import { categoryIcon } from '../lib/catalogue-seed'
  import {
    type DisplayItem,
    type PickerItem,
    byPriority,
    categoriesInOrder,
    categoryPicks,
    groupForShopping,
    sortByTimesBought,
    sortItems,
    splitByChecked,
    suggestedPicks,
  } from '../lib/list-view'
  import ShoppingDone from '../components/ShoppingDone.svelte'
  import ShopPicker from '../components/ShopPicker.svelte'
  import SuggestionStrip from '../components/SuggestionStrip.svelte'
  import DishPickerSheet from '../components/DishPickerSheet.svelte'
  import DishSheet from '../components/DishSheet.svelte'
  import { dishBadges, dishPicks } from '../lib/dishes'
  import { addDishToList, addItemToDish, dishes } from '../lib/dishes.svelte'
  import { buzz } from '../lib/haptics'
  import { household } from '../lib/household.svelte'
  import { learning, loadLearning } from '../lib/learning.svelte'
  import { listReadiness, proposeShop } from '../lib/list-magic'
  import { chooseShop, shops } from '../lib/shops.svelte'
  import { type Entry, type LookUp, type Result, buildIndex } from '../lib/search'
  import { sortByLearnedOrder } from '../lib/shop-order'
  import { dueNow } from '../lib/suggest'
  import CategoryPickerSheet from '../components/CategoryPickerSheet.svelte'
  import IconPickerSheet from '../components/IconPickerSheet.svelte'
  import TrolleyIcon from '../components/TrolleyIcon.svelte'
  import { FLIP_MS, tileIn, tileOut } from '../lib/motion'
  import { prefs, setSortMode, SORT_MODES } from '../lib/prefs.svelte'
  import {
    addManyToList,
    addToList,
    clearChecked,
    clearItemCategory,
    clearItemIcon,
    createCatalogueWord,
    hideCatalogueItem,
    loadShopping,
    setItemCategory,
    setItemIcon,
    muteSuggestion,
    removeFromList,
    shopping,
    toggleChecked,
    unmuteSuggestion,
    updateItem,
  } from '../lib/shopping.svelte'
  import { strings } from '../lib/strings'

  let openItemId = $state<string | null>(null)
  let openCategories = $state<Set<string>>(new Set())
  // The long-press menu, and the things it can lead to.
  let tileMenu = $state<PickerItem | null>(null)
  /*
   * Where the menu was opened from. The menu is one component with one job —
   * "what would you like to do with this tile?" — but two of its items only
   * make sense in one place each: silencing a suggestion is meaningless on a
   * tile that was never suggested, and "remove for good" would be an alarming
   * thing to offer beside it in the strip.
   */
  let tileMenuFrom = $state<'picker' | 'due' | 'list'>('picker')
  let pendingHide = $state<PickerItem | null>(null)
  let pendingIcon = $state<PickerItem | null>(null)
  let pendingCategory = $state<PickerItem | null>(null)
  // Filing a tile into a dish: first which tile, then — if they want a new dish
  // rather than an existing one — the editor, seeded with it.
  let pendingDish = $state<PickerItem | null>(null)
  let newDishFrom = $state<PickerItem | null>(null)
  let magicSheet = $state(false)
  let magicBusy = $state(false)
  let celebrating = $state(false)
  // What just happened after tapping a dish. See Flash.svelte for why it exists.
  // The optional action is the Undo behind muting a suggestion — the one thing
  // this screen does that leaves nothing on screen to reverse it with.
  let flash = $state<{
    text: string
    tone: 'good' | 'bad'
    action?: string
    onAction?: () => void
  } | null>(null)

  // The last thing added, for the bar above the field. By catalogue id, so it
  // finds the row even when the other phone's copy replaced ours.
  let added = $state<{ catalogueItemId: string; fresh: boolean } | null>(null)

  let layout = $derived(prefs.viewMode === 'list' ? ('row' as const) : ('tile' as const))

  // Items the other person added in the last half-day carry the NEW tag (§4.1).
  // Your own additions aren't news to you.
  const NEW_WINDOW_MS = 12 * 60 * 60 * 1000

  // The store's map, not one built from `shopping.catalogue`: that raw array is
  // the only copy without hand-picked icons applied to it.
  let catalogueById = $derived(shopping.byId)

  /*
   * Which dishes asked for each row on the list, ready to draw. Empty for every
   * row on a list nobody built from a dish, which is most of them — the map is
   * only ever as big as the number of tagged rows.
   */
  let badges = $derived(dishBadges(shopping.itemDishes, dishes.all, dishes.tags))

  /* ---- The list ---------------------------------------------------------- */

  let display = $derived.by<DisplayItem[]>(() =>
    shopping.items.flatMap((item) => {
      const source = catalogueById.get(item.catalogueItemId)
      if (!source) return []
      return [
        {
          id: item.id,
          catalogueItemId: item.catalogueItemId,
          name: source.name,
          category: source.category,
          icon: source.icon,
          emoji: source.emoji,
          sortOrder: source.sortOrder,
          quantity: item.quantity,
          note: item.note,
          urgent: item.urgent,
          ifConvenient: item.ifConvenient,
          checkedAt: item.checkedAt,
          addedAt: item.addedAt,
          addedBy: item.addedBy,
        },
      ]
    }),
  )

  let split = $derived(splitByChecked(display))

  /* Whether the "how is this sorted?" sheet is open. */
  let sortSheet = $state(false)

  /* What the button on the shop row says. Naming the current order on the
     button means the row answers the question without being tapped. */
  let sortLabel = $derived(
    SORT_MODES.find((mode) => mode.id === prefs.sortMode)?.label ?? SORT_MODES[0]!.label,
  )

  /*
   * The order of the still-to-buy list, in two steps that must stay in this
   * order: sort it however the preference asks, then let the two priority tags
   * move things. Urgent has to beat the aisle order — that is the entire point
   * of marking something urgent — so it is applied last and wins.
   */
  let ordered = $derived.by<DisplayItem[]>(() => {
    switch (prefs.sortMode) {
      case 'recent':
        return sortItems(split.toBuy, 'recent')
      case 'category':
        return sortItems(split.toBuy, 'catalogue')
      case 'most-bought':
        return sortByTimesBought(split.toBuy, learning.stats)
      case 'shop-order':
        // Falls back to the catalogue order on its own until this shop has
        // learned something — see shop-order.ts.
        return sortByLearnedOrder(split.toBuy, learning.aisle)
    }
  })

  let toBuy = $derived(byPriority(ordered))
  let inTrolley = $derived(split.inTrolley)

  // One unnamed group normally; headed by category in that order, because a
  // list sorted by aisle without saying which aisle is just a shuffled list.
  let groups = $derived(
    prefs.sortMode === 'category'
      ? groupForShopping(toBuy, strings.shopping.urgent)
      : [{ key: '', items: toBuy }],
  )

  /* Nothing has arrived yet, which is not the same as nothing on the list. */
  let waiting = $derived(
    shopping.catalogue.length === 0 && !shopping.error && !household.error,
  )
  let openItem = $derived(display.find((item) => item.id === openItemId) ?? null)

  /*
   * The end of a shop, wherever it was pressed.
   *
   * This watches the list rather than the button, which is the point: the
   * trolley emptying arrives on the other phone as a realtime delete, so
   * whoever is still standing in the shop gets the same moment as whoever
   * pressed Shopping done. It also means the celebration can never fire on a
   * screen that hasn't finished loading — a list that was empty a tick ago was
   * not a shop that just ended.
   *
   * Requiring the trolley to have had something in it is what stops "removed
   * the last thing I didn't want after all" reading as a finished shop.
   */
  let hadInTrolley = false
  let hadAnything = false

  $effect(() => {
    const total = display.length
    const trolley = inTrolley.length

    if (hadAnything && hadInTrolley && total === 0) celebrating = true

    hadAnything = total > 0
    hadInTrolley = trolley > 0
  })

  /* ---- The picker -------------------------------------------------------- */

  let pickerItems = $derived(shopping.picker)

  /*
   * The dishes, as tiles. "Dishes appear in the catalogue as their own
   * category. Tapping a dish adds all its items to the list at once" (§4.1) —
   * so they are drawn by the same CategorySection as everything else, and the
   * only thing that differs is what a tap does.
   *
   * Unlike a grocery tile, a dish tile is never taken out of the grid for being
   * "already on the list": a dish is not on the list, its ingredients are, and
   * half of them being there is a perfectly good reason to tap it again.
   *
   * Empty too when this phone has Meals switched off: dishes are written there,
   * so without it they are tiles nobody can open or change.
   */
  let mealsOn = $derived(!prefs.menuOff.includes('meals'))
  let dishTiles = $derived(mealsOn ? dishPicks(dishes.all, strings.dishes.categoryName) : [])

  let suggestions = $derived(suggestedPicks(pickerItems, shopping.onList))

  // "You usually need…" — only what looks due, and only when there is something
  // to say. Empty for a household with no history, which is most of them at
  // first. `Date.now()` is read here rather than inside the rule so the rule
  // stays testable at a fixed moment.
  let due = $derived(
    dueNow(pickerItems, learning.stats, shopping.onList, Date.now(), 6, shopping.muted),
  )

  /*
   * Fill the list: whether it can say anything, and what it would say.
   *
   * Both worked out as the button is drawn rather than when it is tapped —
   * they are arithmetic over numbers already in memory, so the sheet opens with
   * nothing to wait for and the button can look right before it is pressed.
   * `Date.now()` is read here rather than inside the rules, so the rules stay
   * testable at a fixed moment.
   */
  let magicReady = $derived(listReadiness(learning.stats, Date.now()))

  /*
   * Hidden tiles are passed in alongside the muted ones. They are different
   * decisions — one takes a tile out of the picker, the other only stops the
   * app volunteering it — but both mean "don't offer us this", and proposeShop
   * reads its stats straight off `learning.stats`, which is keyed by catalogue
   * id and knows nothing about either. Without this a tile someone removed for
   * good would come back the moment it looked due.
   */
  let magicSilenced = $derived(new Set([...shopping.muted, ...shopping.hidden]))

  let magicList = $derived(
    magicReady.ready
      ? proposeShop(learning.stats, shopping.onList, magicSilenced, Date.now())
      : [],
  )
  let categories = $derived(categoriesInOrder(pickerItems))

  /* ---- What the search dock needs ---------------------------------------- */

  let searchIndex = $derived(buildIndex(pickerItems))
  let rowsByCatalogueId = $derived(new Map(display.map((item) => [item.catalogueItemId, item])))

  // What you probably came to type: whatever looks due, then the usual.
  let quickPicks = $derived([...new Set([...due, ...suggestions])].slice(0, 12))

  let addedRow = $derived(added ? rowsByCatalogueId.get(added.catalogueItemId) : undefined)

  /**
   * Every category this household's catalogue actually uses, for the "move it
   * somewhere else" sheet.
   *
   * Not the sections on screen, which leave out a category once everything in it
   * is on the list. That should not shrink the places you can file something.
   */
  let allCategories = $derived(categoriesInOrder(shopping.picker))

  /* ---- Actions ----------------------------------------------------------- */

  function isNew(item: DisplayItem): boolean {
    if (item.addedBy === auth.userId) return false
    return Date.now() - new Date(item.addedAt).getTime() < NEW_WINDOW_MS
  }

  function handleAdd(catalogueItemId: string, entry?: Entry): Promise<boolean> {
    if (!auth.userId) return Promise.resolve(false)
    buzz()
    flash = null
    added = { catalogueItemId, fresh: true }
    return addToList(catalogueItemId, auth.userId, entry)
  }

  /**
   * Asked for by name while already on the list. Never a dead end: an amount is
   * applied, something in the trolley comes back out of it, and either way the
   * bar says where the thing is and offers "how many".
   */
  function handleAlreadyThere(row: DisplayItem, entry: Entry) {
    buzz()
    flash = null
    if (row.checkedAt && auth.userId) void toggleChecked(row.id, auth.userId)
    if (entry.quantity !== null) void updateItem(row.id, { quantity: entry.quantity })
    if (entry.note !== null) void updateItem(row.id, { note: entry.note })
    added = { catalogueItemId: row.catalogueItemId, fresh: false }
  }

  async function handleNewWord(name: string, entry: Entry): Promise<boolean> {
    if (!auth.userId) return false
    // The word has to exist before it can go on the list, so this is the one add
    // that waits for the server — once, not twice.
    const item = await createCatalogueWord(name, auth.userId)
    return item ? handleAdd(item.id, entry) : false
  }

  /** Whatever the search field came up with. False puts the word back in it. */
  async function handleResult(result: Result, entry: Entry): Promise<boolean> {
    if (result.kind === 'new') return handleNewWord(result.name, entry)
    if (result.kind === 'dish') {
      await handleAddDish(result.item.id)
      return true
    }
    const row = rowsByCatalogueId.get(result.item.id)
    if (row) {
      handleAlreadyThere(row, entry)
      return true
    }
    return handleAdd(result.item.id, entry)
  }

  /** Several at once: a pasted list, or a sentence dictated with commas in it. */
  async function handleMany(found: LookUp[]) {
    const landed = await Promise.all(
      found.map(({ results, entry }) =>
        results[0] ? handleResult(results[0], entry) : Promise.resolve(false),
      ),
    )
    if (found.length === 1) return
    // One line for the lot; a bar about whichever came last would be odd.
    added = null
    flash = { text: strings.shopping.addedMany(landed.filter(Boolean).length), tone: 'good' }
  }

  function undoAdd(row: DisplayItem) {
    added = null
    void removeFromList(row.id)
  }

  /**
   * Tapping a dish. The database works out which of its ingredients are already
   * on the list and returns how many rows it actually added, so the message
   * afterwards is the truth rather than this screen's guess.
   *
   * A dish with no ingredients never makes the trip: there is nothing to add,
   * and the honest answer is a nudge towards writing some down.
   */
  async function handleAddDish(dishId: string) {
    const dish = dishes.byId.get(dishId)
    if (!dish) return

    if (dish.itemIds.length === 0) {
      flash = { text: strings.dishes.flashNoItems, tone: 'good' }
      return
    }

    const count = await addDishToList(dishId)
    added = null

    if (count === null) flash = { text: strings.dishes.addFailed, tone: 'bad' }
    else if (count === 0) flash = { text: strings.dishes.flashAllThere, tone: 'good' }
    else flash = { text: strings.dishes.flashAdded(count), tone: 'good' }
  }

  /**
   * The magic button.
   *
   * A real button even when it cannot do anything yet, and tapping it says why
   * (Marçal: *"if there's not enough data, the tool can just be inactive, just
   * inform the user"*). Greying it out would leave someone tapping a dead
   * control with no idea what would bring it to life.
   */
  function openMagic() {
    if (!magicReady.ready) {
      flash = { text: strings.shopping.magicNotYet(magicReady.short), tone: 'good' }
      return
    }
    magicSheet = true
  }

  /** Writes the shop that survived the ticking, in one round trip. */
  async function applyMagic(itemIds: string[]) {
    if (!auth.userId) return

    magicBusy = true
    const count = await addManyToList(itemIds, auth.userId)
    magicBusy = false
    magicSheet = false

    if (count === null) flash = { text: strings.shopping.magicFailed, tone: 'bad' }
    else flash = { text: strings.shopping.magicAdded(count), tone: 'good' }
  }

  /**
   * "Stop suggesting this", off the long press on a due tile.
   *
   * The Undo is the important half. This is the one action in the strip that
   * is not obviously reversible — the tile leaves and there is nowhere obvious
   * to get it back from — so the way back is offered at the moment it happens
   * rather than buried in a settings screen nobody would think to look in.
   */
  function stopSuggesting(item: PickerItem) {
    if (!auth.userId) return
    void muteSuggestion(item.id, auth.userId)

    flash = {
      text: strings.shopping.dontSuggestDone(item.name),
      tone: 'good',
      action: strings.shopping.suggestAgain,
      onAction: () => {
        flash = null
        void unmuteSuggestion(item.id)
      },
    }
  }

  function handleToggle(itemId: string) {
    if (!auth.userId) return
    buzz()
    void toggleChecked(itemId, auth.userId)
  }

  function toggleCategory(name: string) {
    const next = new Set(openCategories)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    openCategories = next
  }

  function confirmHide() {
    const item = pendingHide
    pendingHide = null
    if (item && auth.userId) void hideCatalogueItem(item.id, auth.userId)
  }

  function choosePick(item: PickerItem, from: 'picker' | 'due' | 'list' = 'picker') {
    // Long press opens a menu rather than one action, because there are several
    // things you might want and none should happen by accident.
    tileMenuFrom = from
    tileMenu = item
  }

  /** Held in the search results: its details if it's on the list, else the menu. */
  function holdResult(item: PickerItem) {
    const row = rowsByCatalogueId.get(item.id)
    if (row) openItemId = row.id
    else choosePick(item)
  }

  /**
   * The same menu, opened from an item already on the list (Marçal, round 15).
   *
   * Everything on it — the icon, the category, which dish wants it — is a
   * property of the *catalogue* item, not of the list row, so the row has to be
   * resolved back to its tile first. `shopping.picker` is the copy with this
   * household's overrides already applied; the fallback covers the one case it
   * misses, an item hidden from the picker that is still on the list.
   */
  function editListItem(item: DisplayItem) {
    const tile =
      pickerItems.find((pick) => pick.id === item.catalogueItemId) ??
      ({
        id: item.catalogueItemId,
        name: item.name,
        category: item.category,
        icon: item.icon,
        emoji: item.emoji,
        sortOrder: item.sortOrder,
        suggestedRank: null,
        useCount: 0,
      } satisfies PickerItem)

    openItemId = null
    choosePick(tile, 'list')
  }

  /**
   * Files the long-pressed tile into a dish. The flash is the confirmation:
   * nothing on this screen changes, because a dish's ingredient list is not
   * something the shopping tab shows.
   */
  async function fileInDish(dishId: string) {
    const item = pendingDish
    pendingDish = null
    if (!item) return

    const dish = dishes.byId.get(dishId)
    const ok = await addItemToDish(dishId, item.id)

    flash = ok
      ? { text: strings.dishes.addedTo(dish?.name ?? ''), tone: 'good' }
      : { text: strings.dishes.saveFailed, tone: 'bad' }
  }

  function applyIcon(icon: string) {
    const item = pendingIcon
    pendingIcon = null
    if (item && auth.userId) void setItemIcon(item.id, icon, auth.userId)
  }

  function resetIcon() {
    const item = pendingIcon
    pendingIcon = null
    if (item) void clearItemIcon(item.id)
  }

  function applyCategory(category: string) {
    const item = pendingCategory
    pendingCategory = null
    if (item && auth.userId) void setItemCategory(item.id, category, auth.userId)
  }

  function resetCategory() {
    const item = pendingCategory
    pendingCategory = null
    if (item) void clearItemCategory(item.id)
  }

  /**
   * Emptying the trolley is the end of a shop, so this is where the app learns.
   *
   * The database does both halves in one transaction — work out where in this
   * shop each thing was picked up, then delete the ticked rows — because a
   * trolley emptied without the learning throws away the only record of the
   * order it was filled in, and there is no second chance at it.
   */
  async function finishShopping() {
    const recorded = await clearChecked(shops.currentId)
    // Pick up what was just learned, so the next list is already sorted by it.
    if (recorded) void loadLearning(shops.currentId)
  }
</script>

{#if !isConfigured}
  <Placeholder
    name="shopping"
    heading={strings.screens.shopping.heading}
    blurb={strings.screens.shopping.blurb}
  />
{:else}
  <div class="screen {prefs.viewMode}">
    {#if shopping.error}
      <div class="error" role="alert">
        <p>{shopping.error}</p>
        {#if shopping.catalogue.length === 0}
          <button class="retry" onclick={() => void loadShopping()}>
            {strings.shopping.tryAgain}
          </button>
        {/if}
      </div>
    {/if}

    <!-- 1. Which shop, and how the list under it is ordered. The two belong
         together: the default order is the one learned for this shop, so
         changing shop and changing order are the same thought. ShopPicker
         still hides itself while there is only one shop — the left side simply
         goes empty and the order button stays where it is. -->
    <div class="shop-row">
      <div class="shop-row-left">
        <ShopPicker shops={shops.all} currentId={shops.currentId} onChoose={chooseShop} />
      </div>
      <button
        class="sort-btn"
        onclick={() => (sortSheet = true)}
        aria-haspopup="dialog"
        aria-label={strings.shopping.sortLabel}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 7h11M4 12h8M4 17h5" />
          <path d="M18 8v9M15 14l3 3 3-3" />
        </svg>
        {sortLabel}
      </button>
    </div>

    <!-- 2. Still to buy -->
    {#if waiting}
      <div class="grid" role="status" aria-label={strings.shopping.loadingList}>
        {#each { length: 8 } as _, i (i)}
          <div class="ghost"></div>
        {/each}
      </div>
    {:else if display.length === 0}
      <div class="empty">
        <EmptyBasket />
        <h2>{strings.shopping.emptyTitle}</h2>
        <p>{strings.shopping.emptyBlurb}</p>
      </div>
    {:else if toBuy.length > 0}
      <section class="block">
        <h2 class="heading">
          {strings.shopping.toBuy}<span class="count">{toBuy.length}</span>
        </h2>
        <!-- How far through the shop you are. Only once there is a shop on. -->
        {#if inTrolley.length > 0}
          <div
            class="progress"
            role="img"
            aria-label={strings.shopping.progress(inTrolley.length, display.length)}
          >
            <div style:transform="scaleX({inTrolley.length / display.length})"></div>
          </div>
        {/if}
        {#each groups as group (group.key)}
          {#if group.key !== ''}
            <h3 class="aisle" class:urgent={group.key === strings.shopping.urgent}>{group.key}</h3>
          {/if}
          <div class="grid">
            {#each group.items as item (item.id)}
              <div animate:flip={{ duration: FLIP_MS }} in:tileIn out:tileOut>
                <ItemTile
                  name={item.name}
                  icon={item.icon}
                  emoji={item.emoji}
                  {layout}
                  state="list"
                  urgent={item.urgent}
                  ifConvenient={item.ifConvenient}
                  isNew={isNew(item)}
                  quantity={item.quantity}
                  note={item.note}
                  badges={badges.get(item.id) ?? []}
                  onclick={() => handleToggle(item.id)}
                  onlongpress={() => (openItemId = item.id)}
                />
              </div>
            {/each}
          </div>
        {/each}
      </section>
    {/if}

    <!-- 3. In the trolley — deliberately boxed and faded, because it is a
         holding pen for this shop only, not part of the list proper. -->
    {#if inTrolley.length > 0}
      <section class="trolley" transition:slide={{ duration: 200 }}>
        <h2 class="heading trolley-heading">
          <TrolleyIcon />
          {strings.shopping.inTrolley}<span class="count">{inTrolley.length}</span>
        </h2>

        <div class="grid">
          {#each inTrolley as item (item.id)}
            <div animate:flip={{ duration: FLIP_MS }} in:tileIn out:tileOut>
              <ItemTile
                name={item.name}
                icon={item.icon}
                emoji={item.emoji}
                {layout}
                state="checked"
                quantity={item.quantity}
                note={item.note}
                badges={badges.get(item.id) ?? []}
                onclick={() => handleToggle(item.id)}
                onlongpress={() => (openItemId = item.id)}
              />
            </div>
          {/each}
        </div>

        <p class="trolley-note">{strings.shopping.trolleyNote}</p>

        <!-- Only once nothing is left to buy does this become "you're done" —
             before that, emptying the trolley mid-shop would be a mistake. -->
        {#if toBuy.length === 0}
          <button class="done-btn" onclick={finishShopping}>
            <TrolleyIcon size={22} />
            {strings.shopping.shoppingDone}
          </button>
          <p class="trolley-note">{strings.shopping.shoppingDoneHint}</p>
        {:else}
          <button class="clear-btn" onclick={finishShopping}>
            {strings.shopping.clearTrolley}
          </button>
        {/if}
      </section>
    {/if}

    <!-- 4. What looks due. Silent until the app has something to go on. -->
    <SuggestionStrip
      items={due}
      {layout}
      onAdd={(id) => void handleAdd(id)}
      onHold={(item) => choosePick(item, 'due')}
    />

    <!-- 5. The tiles worth tapping first. -->
    {#if suggestions.length > 0}
      <section class="block picker">
        <h2 class="heading">{strings.shopping.recentlyUsed}</h2>
        <div class="grid">
          {#each suggestions as item (item.id)}
            <div animate:flip={{ duration: FLIP_MS }} in:tileIn out:tileOut>
              <ItemTile
                name={item.name}
                icon={item.icon}
                emoji={item.emoji}
                {layout}
                state="pick"
                onclick={() => void handleAdd(item.id)}
                onlongpress={() => choosePick(item)}
              />
            </div>
          {/each}
        </div>
      </section>
    {/if}

    <!-- 6. Every category, collapsed. Dishes lead: they are this household's
         own, they add several things at once, and they are the only tiles here
         nobody else's catalogue could contain. -->
    <section class="categories">
      {#if dishTiles.length > 0}
        <CategorySection
          name={strings.dishes.categoryName}
          icon="pot"
          items={dishTiles}
          open={openCategories.has(strings.dishes.categoryName)}
          onToggle={() => toggleCategory(strings.dishes.categoryName)}
          onAdd={(id) => void handleAddDish(id)}
          {layout}
        />
      {/if}

      {#each categories as name (name)}
        <CategorySection
          {name}
          icon={categoryIcon(name)}
          items={categoryPicks(pickerItems, name).filter(
            (item) => !shopping.onList.has(item.id),
          )}
          open={openCategories.has(name)}
          onToggle={() => toggleCategory(name)}
          onAdd={(id) => void handleAdd(id)}
          onHide={choosePick}
          {layout}
        />
      {/each}
    </section>
  </div>

  <!-- 7. The field, and everything that stacks on top of it. -->
  {#snippet addedBar()}
    {#if addedRow && added}
      {@const row = addedRow}
      {#key added}
        <AddedBar
          {row}
          fresh={added.fresh}
          onQuantity={(quantity) => void updateItem(row.id, { quantity })}
          onUndo={() => undoAdd(row)}
          onDone={() => (added = null)}
        />
      {/key}
    {/if}
  {/snippet}

  <SearchDock
    index={searchIndex}
    dishes={dishTiles}
    quick={quickPicks}
    rows={rowsByCatalogueId}
    columns={prefs.viewMode === 'grid-3' ? 3 : 4}
    magicReady={magicReady.ready}
    onMagic={openMagic}
    onAdd={handleResult}
    onAddMany={(found) => void handleMany(found)}
    onHold={holdResult}
    added={addedRow ? addedBar : undefined}
  />

  {#if sortSheet}
    <SortSheet
      current={prefs.sortMode}
      onPick={(mode) => {
        setSortMode(mode)
        sortSheet = false
      }}
      onClose={() => (sortSheet = false)}
    />
  {/if}

  {#if magicSheet}
    <MagicListSheet
      proposed={magicList}
      itemsById={catalogueById}
      busy={magicBusy}
      onAdd={(ids) => void applyMagic(ids)}
      onClose={() => (magicSheet = false)}
    />
  {/if}

  {#if celebrating}
    <ShoppingDone onDone={() => (celebrating = false)} />
  {/if}

  {#if flash}
    <!-- Keyed on the message object so a second tap restarts the countdown
         rather than inheriting the first one's remaining time. -->
    {@const shown = flash}
    {#key shown}
      <Flash
        message={shown.text}
        tone={shown.tone}
        action={shown.action}
        onAction={shown.onAction}
        onDone={() => (flash = null)}
      />
    {/key}
  {/if}

  {#if openItem}
    <!-- Keyed so opening a different item mounts a fresh sheet: the draft
         fields inside snapshot their item once and never re-sync. -->
    {#key openItem.id}
      <ItemDetailSheet
        item={openItem}
        onChange={(changes) => void updateItem(openItem.id, changes)}
        onEdit={() => editListItem(openItem)}
        onRemove={() => {
          void removeFromList(openItem.id)
          openItemId = null
        }}
        onClose={() => (openItemId = null)}
      />
    {/key}
  {/if}

  {#if tileMenu}
    <div class="backdrop" role="presentation" onclick={() => (tileMenu = null)}></div>
    <div class="confirm" role="dialog" aria-modal="true" aria-label={strings.shopping.tileMenuTitle}>
      <h2>{tileMenu.name}</h2>
      <div class="menu">
        {#if mealsOn}
          <button
            class="menu-item"
            onclick={() => {
              pendingDish = tileMenu
              tileMenu = null
            }}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 11h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4Z" />
              <path d="M3 11h18" />
              <path d="m9 7 1.5-2M14 7l1.5-2" />
            </svg>
            {strings.shopping.addToDish}
          </button>
        {/if}
        <button
          class="menu-item"
          onclick={() => {
            pendingIcon = tileMenu
            tileMenu = null
          }}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m4 17 5-4 4 3 3-2 4 3" />
          </svg>
          {strings.shopping.changeIcon}
        </button>
        <button
          class="menu-item"
          onclick={() => {
            pendingCategory = tileMenu
            tileMenu = null
          }}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 7a2 2 0 0 1 2-2h3.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          </svg>
          {strings.shopping.changeCategory}
        </button>
        <!--
          Muting, and its way back. Offered where it makes sense: on a tile the
          strip is currently suggesting, and — wherever it is opened from — on
          one that is already muted, so there is always a route back without
          hunting through Settings for it.
        -->
        {#if shopping.muted.has(tileMenu.id)}
          <button
            class="menu-item"
            onclick={() => {
              const item = tileMenu
              tileMenu = null
              if (item) void unmuteSuggestion(item.id)
            }}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3a9 9 0 0 1 9 9" />
              <path d="M4 13.5a8 8 0 0 1 16 0" />
              <path d="M6 13.5v4M18 13.5v4" />
            </svg>
            {strings.shopping.suggestAgainFull}
          </button>
        {:else if tileMenuFrom === 'due'}
          <button
            class="menu-item"
            onclick={() => {
              const item = tileMenu
              tileMenu = null
              if (item) stopSuggesting(item)
            }}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3l18 18" />
              <path d="M4 13.5a8 8 0 0 1 11-7.4M20 13.5a8 8 0 0 0-2-5.3" />
              <path d="M6 13.5v4M18 13.5v4" />
            </svg>
            {strings.shopping.dontSuggest}
          </button>
        {/if}

        <!-- Removing for good is not offered from the list: the tile is on the
             list *because* somebody wants it, and taking it out of the
             catalogue in the same breath is not the question being asked. -->
        {#if tileMenuFrom !== 'list'}
        <button
          class="menu-item danger"
          onclick={() => {
            pendingHide = tileMenu
            tileMenu = null
          }}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 3l18 18" />
            <path d="M10.6 5.2A9 9 0 0 1 12 5c5 0 9 5 9 7a11 11 0 0 1-2.2 3.2M6.5 6.7C4.3 8.2 3 10.4 3 12c0 2 4 7 9 7a9.6 9.6 0 0 0 4.2-1" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
          {strings.shopping.hideConfirm}
        </button>
        {/if}
      </div>
    </div>
  {/if}

  {#if pendingCategory}
    {#key pendingCategory.id}
      <CategoryPickerSheet
        itemName={pendingCategory.name}
        current={pendingCategory.category}
        categories={allCategories}
        isOverridden={pendingCategory.id in shopping.categoryOverrides}
        onPick={applyCategory}
        onReset={resetCategory}
        onClose={() => (pendingCategory = null)}
      />
    {/key}
  {/if}

  {#if pendingIcon}
    {#key pendingIcon.id}
      <IconPickerSheet
        name={pendingIcon.name}
        current={pendingIcon.icon}
        onPick={applyIcon}
        onReset={resetIcon}
        onClose={() => (pendingIcon = null)}
      />
    {/key}
  {/if}

  {#if pendingDish}
    {@const item = pendingDish}
    <DishPickerSheet
      itemName={item.name}
      onPick={(dishId) => void fileInDish(dishId)}
      onNew={() => {
        newDishFrom = item
        pendingDish = null
      }}
      onClose={() => (pendingDish = null)}
    />
  {/if}

  {#if newDishFrom}
    <DishSheet
      dish={null}
      userId={auth.userId}
      seedItemIds={[newDishFrom.id]}
      onClose={() => (newDishFrom = null)}
    />
  {/if}

  {#if pendingHide}
    <div class="backdrop" role="presentation" onclick={() => (pendingHide = null)}></div>
    <div class="confirm" role="dialog" aria-modal="true" aria-label={strings.shopping.hideTitle}>
      <h2>{strings.shopping.hideTitle}</h2>
      <p><strong>{pendingHide.name}</strong> — {strings.shopping.hideBody}</p>
      <div class="actions">
        <button class="keep" onclick={() => (pendingHide = null)}>
          {strings.shopping.hideCancel}
        </button>
        <button class="destroy" onclick={confirmHide}>{strings.shopping.hideConfirm}</button>
      </div>
    </div>
  {/if}
{/if}

<style>
  .screen {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    padding: var(--space-4);
    /* Clear of the pinned search field so the last row is never behind it. */
    padding-bottom: calc(var(--space-8) + var(--tap-min));
  }

  /* The shop chips take whatever width they need and scroll inside it;
     min-width: 0 is what stops a long list of shops pushing the order button
     off the right-hand edge. */
  .shop-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .shop-row-left {
    flex: 1;
    min-width: 0;
  }

  .sort-btn {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    min-height: 2.25rem;
    padding: 0 var(--space-3);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    transition:
      background var(--dur-fast) var(--ease),
      border-color var(--dur-fast) var(--ease);
  }

  .sort-btn:active {
    transform: scale(0.97);
  }

  .block {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .heading {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
    font-weight: var(--weight-bold);
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--color-text-muted);
  }

  .count {
    padding: 0 var(--space-2);
    border-radius: var(--radius-full);
    background: var(--color-surface-sunken);
    color: var(--color-text-faint);
    font-size: var(--text-xs);
    font-variant-numeric: tabular-nums;
  }

  /* The three view modes. Four across is the default; three gives bigger
     targets on a small phone; list is one full-width row each. */
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--tile-columns, 4), minmax(0, 1fr));
    gap: var(--space-2);
    /* Rows size to the tallest tile in them, and each tile fills its cell, so a
       two-line name can't leave its neighbours short. */
    grid-auto-rows: 1fr;
    align-items: stretch;
  }

  .screen.grid-4 {
    --tile-columns: 4;
  }

  .screen.grid-3 {
    --tile-columns: 3;
  }

  .screen.list .grid,
  .screen.list :global(.grid) {
    grid-template-columns: 1fr;
    grid-auto-rows: auto;
    gap: var(--space-1);
  }

  .aisle {
    margin-top: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }

  .aisle.urgent {
    color: var(--color-danger);
  }

  .progress {
    height: var(--space-1);
    border-radius: var(--radius-full);
    background: var(--color-need-soft);
    overflow: hidden;
  }

  .progress div {
    height: 100%;
    border-radius: inherit;
    background: var(--color-pick);
    transform-origin: left;
    transition: transform var(--dur-base) var(--ease);
  }

  /* Where tiles are about to be, so the list doesn't claim to be empty for the
     second it takes to arrive. */
  .ghost {
    min-height: 5.75rem;
    border-radius: var(--radius-md);
    background: var(--color-surface-sunken);
    animation: breathe 1.4s ease-in-out infinite alternate;
  }

  @keyframes breathe {
    to {
      opacity: 0.45;
    }
  }

  /* ---- The trolley ------------------------------------------------------- */

  .trolley {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4);
    border: 1px dashed var(--color-done-border);
    border-radius: var(--radius-lg);
    background: var(--color-done-soft);
  }

  .trolley-heading {
    color: var(--color-done);
  }

  .trolley-note {
    color: var(--color-done);
    font-size: var(--text-xs);
    opacity: 0.85;
    text-align: center;
  }

  .done-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--tap-min);
    border-radius: var(--radius-full);
    background: var(--color-pick);
    color: var(--color-accent-ink);
    font-size: var(--text-base);
    font-weight: var(--weight-bold);
    box-shadow: var(--shadow-1);
  }

  .done-btn:active {
    transform: scale(0.98);
  }

  .clear-btn {
    align-self: center;
    min-height: 2.25rem;
    padding: 0 var(--space-4);
    border: 1px solid var(--color-done-border);
    border-radius: var(--radius-full);
    color: var(--color-done);
    font-size: var(--text-sm);
  }

  .menu {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .menu-item {
    min-height: var(--tap-min);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-md);
    color: var(--color-text);
    font-size: var(--text-base);
  }

  .menu-item.danger {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  /* The picker sits visually below the list, so it gets a rule above it. */
  .picker {
    padding-top: var(--space-4);
    border-top: 1px solid var(--color-border);
  }

  .categories {
    display: flex;
    flex-direction: column;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4) var(--space-4);
    text-align: center;
  }

  .empty h2 {
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
  }

  .empty p {
    max-width: 18rem;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  /* ---- Remove-for-good confirmation ------------------------------------- */

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-sheet);
    background: var(--color-overlay);
  }

  .confirm {
    position: fixed;
    inset: auto 0 0 0;
    z-index: var(--z-sheet);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: var(--content-max);
    margin-inline: auto;
    padding: var(--space-5) var(--space-4);
    padding-bottom: calc(var(--space-5) + env(safe-area-inset-bottom, 0px));
    background: var(--color-surface);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    box-shadow: var(--shadow-2);
  }

  .confirm h2 {
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
  }

  .confirm p {
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }

  .actions {
    display: flex;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }

  .keep,
  .destroy {
    flex: 1;
    min-height: var(--tap-min);
    border-radius: var(--radius-full);
    font-size: var(--text-base);
    font-weight: var(--weight-medium);
  }

  .keep {
    border: 1px solid var(--color-border-strong);
    color: var(--color-text);
  }

  .destroy {
    background: var(--color-danger);
    color: var(--color-accent-ink);
  }

  .error {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
    background: var(--color-accent-soft);
    color: var(--color-danger);
    font-size: var(--text-sm);
    text-align: center;
  }

  .retry {
    min-height: var(--tap-min);
    padding: 0 var(--space-4);
    font-weight: var(--weight-bold);
    text-decoration: underline;
  }
</style>
