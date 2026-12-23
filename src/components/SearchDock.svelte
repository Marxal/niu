<!--
  Typing onto the list: the field, and everything that stacks on top of it.

  One fixed column pinned to the bottom, so whatever answers your typing is
  always exactly one field away from the keyboard and the list carries on
  behind it (round 14). From the bottom up:

    - the field
    - quick picks, while it is focused and empty: what you probably came to add
    - results, once there is something typed
    - the "added" bar, for a few seconds after adding (passed in by the screen)

  The rule everything here follows is **Enter adds the first tile**, and the
  first tile wears a ring so you can see what that will be before pressing. What
  goes first is decided in lib/search.ts, not here.

  The rhythm is meant to be type, Enter, type, Enter, without looking up:

    - The field clears and keeps focus after every add, so the keyboard never
      closes. Tapping a button would normally steal focus and close it, which is
      what the `mousedown` guard on the panels prevents (round 22).
    - A comma works like Enter, and a pasted list — a message somebody sent you
      — is taken apart line by line and added in one go.

  This component decides nothing about the list. It turns typing into "add this
  result, with this amount" and hands that up.
-->
<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { DisplayItem, PickerItem } from '../lib/list-view'
  import { type LookUp, type Result, type SearchIndex, lookUp, splitEntries } from '../lib/search'
  import { setNavHidden } from '../lib/shell.svelte'
  import { strings } from '../lib/strings'
  import GroceryIcon from './GroceryIcon.svelte'
  import ItemTile from './ItemTile.svelte'
  import MagicIcon from './MagicIcon.svelte'

  let {
    index,
    dishes,
    quick,
    rows,
    columns,
    magicReady,
    onMagic,
    onAdd,
    onAddMany,
    onHold,
    added,
  }: {
    index: SearchIndex
    dishes: readonly PickerItem[]
    /** The likeliest things to add, for before anything is typed. */
    quick: readonly PickerItem[]
    /** What is on the list, by catalogue id. */
    rows: ReadonlyMap<string, DisplayItem>
    columns: 3 | 4
    magicReady: boolean
    onMagic: () => void
    /** Resolves false if it could not be added, and the word is put back. */
    onAdd: (result: Result, entry: LookUp['entry']) => Promise<boolean>
    onAddMany: (found: LookUp[]) => void
    onHold: (item: PickerItem) => void
    added?: Snippet | undefined
  } = $props()

  let query = $state('')
  let focused = $state(false)
  let field = $state<HTMLInputElement>()
  let scroller = $state<HTMLElement>()

  let typing = $derived(query.trim() !== '')
  let active = $derived(typing || focused)
  let found = $derived(lookUp(index, dishes, query))

  /*
   * The bottom nav gets out of the way for as long as the keyboard is up. The
   * cleanup is the load-bearing half: leave the tab mid-word and the nav has to
   * come back, or there is no way out of the shopping list. See shell.svelte.ts.
   */
  $effect(() => {
    setNavHidden(active)
    return () => setNavHidden(false)
  })

  // The best match is the first tile, so a new letter starts from the top again.
  $effect(() => {
    void query
    scroller?.scrollTo({ top: 0 })
  })

  async function add(result: Result) {
    const typed = query
    const { entry } = found
    query = ''
    const ok = await onAdd(result, entry)
    // Don't lose what somebody typed because the signal dropped — unless they
    // have already moved on to the next thing.
    if (!ok && query === '') query = typed
  }

  function submit(event: Event) {
    event.preventDefault()
    const first = found.results[0]
    if (first) void add(first)
  }

  function addParts(parts: string[]) {
    const looked = parts
      .map((part) => lookUp(index, dishes, part))
      .filter((each) => each.results.length > 0)
    if (looked.length > 0) onAddMany(looked)
  }

  /** Every change to the field comes through here, so a comma can act as Enter. */
  function type(value: string) {
    const parts = splitEntries(value)
    query = (parts.pop() ?? '').trimStart()
    if (parts.length > 0) addParts(parts)
  }

  /*
   * A one-line field silently glues pasted lines together ("milkeggsbread"), so
   * a paste with line breaks in it is read here before the browser does that.
   */
  function paste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? ''
    if (!/[\r\n]/.test(text.trim())) return
    event.preventDefault()
    addParts(splitEntries(`${query}${text}`))
    query = ''
  }

  function clear() {
    query = ''
    field?.focus()
  }

  function hold(item: PickerItem) {
    // A sheet is about to open, and it wants the room the keyboard is using.
    field?.blur()
    onHold(item)
  }

  /** Keeps the keyboard up while something in a panel is tapped. */
  function keepFocus(event: MouseEvent) {
    event.preventDefault()
  }

  function hintFor(result: Result): string | null {
    if (result.kind === 'new') return strings.shopping.hintNew
    if (result.kind === 'dish') return strings.shopping.hintDish
    const row = rows.get(result.item.id)
    if (row) return row.checkedAt ? strings.shopping.hintInTrolley : strings.shopping.hintOnList
    return result.via
  }

  function stateFor(result: Result): 'list' | 'checked' | 'pick' | 'new' {
    if (result.kind === 'new') return 'new'
    if (result.kind === 'dish') return 'pick'
    const row = rows.get(result.item.id)
    if (!row) return 'pick'
    return row.checkedAt ? 'checked' : 'list'
  }
</script>

<div class="dock" class:active>
  {#if added && !typing}
    <div class="added" role="presentation" onmousedown={keepFocus}>{@render added()}</div>
  {/if}

  {#if typing && found.results.length > 0}
    <div class="results">
      <div
        class="scroll"
        role="presentation"
        bind:this={scroller}
        onmousedown={keepFocus}
        style:--columns={columns}
      >
        {#each found.results as result, i (result.key)}
          <ItemTile
            name={result.kind === 'new' ? result.name : result.item.name}
            icon={result.kind === 'new' ? null : result.item.icon}
            emoji={result.kind === 'new' ? null : result.item.emoji}
            state={stateFor(result)}
            hint={hintFor(result)}
            lead={i === 0}
            quantity={i === 0 ? found.entry.quantity : null}
            note={i === 0 ? found.entry.note : null}
            onclick={() => void add(result)}
            onlongpress={result.kind === 'item' ? () => hold(result.item) : undefined}
          />
        {/each}
      </div>
    </div>
  {:else if focused && !typing && quick.length > 0}
    <div class="quick" role="presentation" onmousedown={keepFocus}>
      {#each quick as item (item.id)}
        <button
          class="chip"
          aria-label={strings.shopping.addNamed(item.name)}
          onclick={() =>
            void onAdd(
              { kind: 'item', key: item.id, item, via: null },
              { name: item.name, quantity: null, note: null },
            )}
        >
          <GroceryIcon icon={item.icon} emoji={item.emoji} name={item.name} size={20} />
          {item.name}
        </button>
      {/each}
    </div>
  {/if}

  <form class="search" onsubmit={submit}>
    <!--
      Fill the list, beside the field (round 15): one half of "what goes on this
      list?" you answer by typing, the other by letting the app remember. Not
      `disabled` when it can't do anything — it is drawn quiet and says why when
      tapped. It makes way once you are typing, because the word needs the room.
    -->
    {#if !typing}
      <button
        type="button"
        class="magic"
        class:ready={magicReady}
        aria-disabled={!magicReady}
        aria-label={strings.shopping.magicOpen}
        onclick={onMagic}
      >
        <MagicIcon size={22} />
      </button>
    {/if}

    <div class="field">
      <!-- enterkeyhint="enter": on some keyboards "done" also closes the
           keyboard, which is the opposite of what the next item needs. -->
      <input
        type="text"
        bind:this={field}
        bind:value={() => query, type}
        placeholder={strings.shopping.searchPlaceholder}
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        enterkeyhint="enter"
        aria-label={strings.shopping.searchPlaceholder}
        onpaste={paste}
        onkeydown={(event) => {
          if (event.key === 'Escape') query = ''
        }}
        onfocus={() => (focused = true)}
        onblur={() => (focused = false)}
      />
      {#if query !== ''}
        <button
          type="button"
          class="clear"
          aria-label={strings.shopping.clearSearch}
          onmousedown={keepFocus}
          onclick={clear}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg>
        </button>
      {/if}
    </div>

    {#if typing}
      <button
        type="submit"
        class="add"
        disabled={found.results.length === 0}
        onmousedown={keepFocus}
      >
        {strings.shopping.addNewWord}
      </button>
    {/if}
  </form>
</div>

<style>
  .dock {
    position: fixed;
    right: 0;
    bottom: calc(var(--nav-height) + env(safe-area-inset-bottom, 0px));
    left: 0;
    z-index: calc(var(--z-nav) - 1);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    /* A percentage, not a viewport unit. `interactive-widget=resizes-content`
       shrinks the layout viewport when the keyboard opens, and a percentage on a
       fixed element resolves against exactly that — so the dock is capped at
       what is really left above the keyboard, whatever `vh` decides to mean. */
    max-height: 100%;
    max-width: var(--content-max);
    margin-inline: auto;
    pointer-events: none;
  }

  /* The nav is gone while this is in use, so the dock drops into its place. */
  .dock.active {
    bottom: env(safe-area-inset-bottom, 0px);
  }

  .dock > * {
    flex: none;
  }

  .added,
  .quick {
    pointer-events: auto;
  }

  /* ---- Results ----------------------------------------------------------- */

  .results {
    pointer-events: auto;
    /* `min-height: 0` is what lets this give way first when room runs out. The
       field must never be the thing that gets squeezed. */
    flex: 0 1 auto;
    min-height: 0;
    max-height: 42vh;
    display: flex;
    flex-direction: column;
    margin: 0 var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    box-shadow: var(--shadow-2);
    overflow: hidden;
  }

  /* No arriving and leaving animations here, unlike every other grid. The
     results change with each letter, and tiles still fading out from the last
     one would push the new best match out of first place while they go. */
  .scroll {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: var(--space-2);
    padding: var(--space-3);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* ---- Quick picks ------------------------------------------------------- */

  .quick {
    display: flex;
    gap: var(--space-2);
    padding: 0 var(--space-4);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .chip {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap-min);
    padding: 0 var(--space-4) 0 var(--space-3);
    border: 1px solid var(--color-pick-border);
    border-radius: var(--radius-full);
    background: var(--color-pick-soft);
    color: var(--color-pick);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }

  .chip:active {
    transform: scale(0.96);
  }

  /* ---- The field --------------------------------------------------------- */

  /* Floating: no bar. Behind it is only a short fade to the page colour, so
     tiles dissolve as they pass under instead of being sliced in half. */
  .search {
    display: flex;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    background: linear-gradient(
      to bottom,
      transparent 0%,
      color-mix(in srgb, var(--color-bg) 70%, transparent) 45%,
      var(--color-bg) 100%
    );
    pointer-events: none;
  }

  .dock.active .search {
    padding-top: 0;
    background: none;
  }

  .search > * {
    pointer-events: auto;
  }

  .field {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  input {
    width: 100%;
    min-height: var(--tap-min);
    padding: 0 var(--tap-min) 0 var(--space-4);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    background: var(--color-surface);
    box-shadow: var(--shadow-2);
    color: var(--color-text);
    font: inherit;
    /* 16px floor, or the page zooms when the field takes focus. */
    font-size: var(--text-base);
  }

  input:focus {
    border-color: var(--color-accent);
    outline: none;
    box-shadow:
      var(--shadow-2),
      inset 0 0 0 1px var(--color-accent);
  }

  input::placeholder {
    color: var(--color-text-muted);
  }

  .clear {
    position: absolute;
    top: 0;
    right: 0;
    display: grid;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
    color: var(--color-text-muted);
  }

  .clear svg {
    width: 1.25rem;
    height: 1.25rem;
  }

  .magic {
    display: grid;
    flex: none;
    place-items: center;
    width: var(--tap-min);
    height: var(--tap-min);
    border: 1px solid var(--color-border-strong);
    border-radius: var(--radius-full);
    background: var(--color-surface);
    box-shadow: var(--shadow-2);
    color: var(--color-text-faint);
  }

  /* Wearing the accent is how it says it has something to offer: a colour
     change survives a phone held at arm's length better than an opacity one. */
  .magic.ready {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .magic:active {
    transform: scale(0.94);
  }

  .add {
    flex: none;
    min-height: var(--tap-min);
    padding: 0 var(--space-5);
    border-radius: var(--radius-full);
    background: var(--color-accent);
    color: var(--color-accent-ink);
    font-weight: var(--weight-medium);
    box-shadow: var(--shadow-2);
  }

  .add:disabled {
    opacity: 0.4;
  }
</style>
