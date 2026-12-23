# Niu — roadmap

One entry per round: what changed, what it looks like, how to test it.

---

## Round 1 — The skeleton

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What changed

The empty repo became a running, installable app with nothing in it yet.

- **Project set up:** Vite + TypeScript (`strict`) + Svelte 5 in runes-only mode, plain
  SPA, no SvelteKit. The Svelte compiler is configured to *reject* Svelte 4 patterns, so
  an old-style snippet can't sneak in unnoticed.
- **Installable:** a web app manifest, four generated PNG icons (including a maskable one
  for Android's round/squircle launchers) and a service worker. The worker caches
  **nothing** — offline support is still deferred. It exists only because Chrome won't
  offer "Install app" without one.
- **Navigation:** a bottom bar with three tabs — Compra, Menús, Calendari — plus a
  Settings icon in the top right. Each screen is an empty state describing what will live
  there. Tabs are real links, so Android's back button walks back through them.
- **Design tokens:** `src/styles/tokens.css` — colours, spacing, radius, type, motion,
  touch sizes. Light and dark. This is the first pass, up for reaction.
- **Deploy:** a GitHub Action builds and publishes to GitHub Pages on every push to
  `main`, after type checks and unit tests pass.

### What it looks like

Warm off-white paper, clay-orange accent, system rounded type. Each tab has its own quiet
tint: clay for shopping, sage for meals, blue-grey for the calendar. Dark mode is a warm
near-black, not a cold grey. Header on top, one scrolling area in the middle, nav pinned
to the bottom above the gesture bar.

### How to test it

Open `https://marxal.github.io/niu/` on the phone, install it from the Chrome menu, and
check the three tabs and the Settings icon.

### Deliberately not done

Supabase, Google sign-in, any real data, offline caching, notifications.

### Next up

Google sign-in + the households table with its RLS policy.

---

## Round 1.1 — Fix: stop hard-coding the repo name in the URL

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What went wrong

Round 1 built the site with `base: '/niu-/'`, because that was the repo name. The repo was
then renamed to `niu`, and the published page went looking for its JavaScript and CSS at
`/niu-/assets/…` — a path that no longer exists. Every asset 404'd, so the page came up
white.

### The fix

`base: './'`. Every URL in the built site is now relative to the folder it's served from,
so the app works at `/niu/`, at any other repo name, at a custom domain later, or from a
different folder entirely — with nothing to keep in sync. Verified by serving the same
build from two differently-named folders and checking that the assets, the icons, the
service worker scope and all four screens come up clean in both.

Also dropped the `id` field from the manifest, which was the other place the old repo name
was written down. With no `id`, the spec says the app's identity is its `start_url`, which
is already relative.

**One consequence:** the app's identity changed, so if Niu was already on the home screen
it's now a different app to Chrome. Remove the old icon and install it again.

---

## Round 1.2 — Fix: interface into English

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What went wrong

Round 1 was written in Catalan on a guess, without checking. It also hand-typed the
strings inline in five different components, so changing the language meant editing every
one of those files a second time.

### The fix

Pulled every piece of user-facing text into one file, `src/lib/strings.ts`, and wrote it
in English. Every component now reads its copy from there — none of them hard-code text
any more. `index.html`'s `lang` attribute and the manifest's `lang` field were updated to
match.

This also sets up whatever comes next on language: if Niu ever needs Catalan too, this
file is what becomes `en.ts` sitting next to a `ca.ts` with the same keys. Right now
there's no switching mechanism, just the one file.

### How to test it

Reload the installed app (see the note on updates in the round 1 message) — every screen,
the nav labels, and Settings should now read in English.

---

## Round 2 — Google sign-in and the household

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What changed

Niu has a backend and knows who you are.

- **Google sign-in.** The app now sits behind a sign-in screen. Signing out lives
  in Settings, next to the account you're signed in as.
- **Households, with Row Level Security.** Two tables — `households` and
  `household_members` — and the policies that mean a member can only ever read
  their own household. `supabase/migrations/0001_households.sql`.
- **You get a home on first sign-in.** A database function, `ensure_household()`,
  creates one the first time you sign in and hands back the existing one every
  time after, so two devices signing in at once can't leave you with two homes.
- **A guard against the wrong key.** The build refuses to start if the key in the
  bundle looks like a Supabase `service_role` key, which would bypass every
  policy above. Unit tested.

### Two decisions worth knowing about

**PKCE, not the default flow.** Supabase's OAuth defaults to the implicit flow,
which returns the session in the URL hash (`#access_token=…`). Niu routes on the
hash, so that would have landed on top of the router and opened the app on a
junk route. PKCE returns `?code=…` in the query string instead and cleans it up
itself, leaving the hash alone.

**The app still works with no backend.** If the Supabase settings are missing,
the app skips sign-in and behaves exactly as it did in round 1, with Settings
explaining why. `main` deploys automatically, so this round had to be able to
land before the Supabase project existed without turning the live site blank.

### Deliberately not done

Inviting a second person, and any actual shopping/meal/calendar data. The tables
have no insert or delete policies yet — no policy means no access, which is the
safe direction to be wrong in. Those arrive with the invite flow.

### Next up

The shopping list: its table, its RLS policy, and realtime so both phones stay
in sync.

---

## Round 2.1 — Fix: Google sign-in redirecting to the wrong place

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What went wrong

Signing in redirected to `http://localhost:3000/?code=…`, which the phone can't
connect to — Supabase's default fallback address, not Niu's.

The cause was in `authRedirectTo()`: it resolved the app's relative base path
(`'./'`) against `window.location.origin`. An origin has no path on it
(`https://marxal.github.io`, nothing after the domain), so `new URL('./',
origin)` collapsed straight to the domain root and silently dropped the `/niu/`
folder the app is actually served from. Supabase received a redirect address
that didn't match anything on its allow-list, and fell back to its own default.

### The fix

Resolve against `window.location.href` (the full current address) instead of
just the origin. Pulled the URL math into its own module, `src/lib/url.ts`, with
a unit test that pins the exact regression down — this bug only shows up once
the app is served from a sub-folder, which nothing in local development does,
so it's the kind of thing that's easy to reintroduce without a test catching it.

### One thing to check in Supabase

If sign-in still lands on `localhost:3000` after this deploys, the fix isn't
enough on its own — it also needs, under **Authentication → URL Configuration**
in the Supabase dashboard:
- **Site URL** set to `https://marxal.github.io/niu/`
- **Redirect URLs** including that same address

Supabase falls back to the Site URL whenever the address the app sends doesn't
match the allow-list, and a fresh project's Site URL defaults to
`localhost:3000` — which is exactly what was seen.

---

## Round 3 — The shopping list

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What changed

The first real feature. One list, shared by the household, live on both phones.

- **A catalogue of 361 grocery tiles**, grouped into 10 supermarket categories.
  You tap a tile and it moves to the list — you almost never type.
- **Tapping something already on the list does nothing**, per NIU.md §4.1. That
  rule is enforced by a unique index in the database, not just by the UI, so two
  phones tapping at the same moment still can't produce two rows.
- **Typing a new word adds it immediately**, with a generated first-letter tile
  as its icon, and puts it on the list in the same action.
- **Ticking off** greys the tile and drops it into "In the trolley" below, with
  a Clear button to empty it.
- **Quantity, unit, note and urgency** are an optional edit afterwards — never a
  step in adding. Press and hold a tile to reach them.
- **Urgent items float to the top** of whatever sort order is in play.
- **A NEW tag** on items the other person added, so you can see what changed
  without a notification.
- **Live sync** over Supabase realtime: add something on one phone and it
  appears on the other.
- Sort switches between shop order, most recently added, and by category.

### On the shop order

NIU.md §4.1 wants the default order *learned* from the order things get ticked
off, per shop. That can't do anything until there's tick history to learn from,
so this round ships the hand-picked category order it starts from, and records
`checked_by` and `checked_at` on every tick from day one — that's the raw
material the learned order will need. `sortItems()` already takes the mode as an
argument, so the learned order slots in beside the others rather than replacing
anything.

### How the security was checked

The Row Level Security policies were run against a real PostgreSQL 16, not just
read over. Two households were created and, as the second one, every crossing
attempt was tried: reading the other's list, inserting into it, ticking their
items off, deleting them, adding a word to the shared catalogue everyone sees,
and forging `added_by` to look like someone else. All were refused, and the
first household's list was verified intact afterwards. The "can't add twice"
rule and the quantity constraint were tested the same way, and all three
migration files were run twice to confirm they're safe to re-run.

### Deliberately not done

Multiple shops each learning their own order, the "you usually need…" suggestion
strip, and dishes appearing in the catalogue — the last of those depends on the
meal planner (§4.2), which doesn't exist yet. All three need either real usage
data or a feature that isn't built.

### Next up

Either the meal planner, or inviting your wife so the sharing is real rather
than theoretical.

---

## Round 4 — The Bring!-style redesign

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What changed

The shopping tab was rebuilt around the reference app's shape.

- **Line-art icons, one colour.** 69 hand-drawn outline icons replace the emoji.
  Everything takes the tile's colour, so a grid reads as one set. About 95% of
  the 361 items have a drawing; the rest show their **outlined initial**, drawn
  in the same weight and colour so it looks deliberate rather than missing.
- **No more "Add items" button.** The catalogue sits directly under the list, so
  adding never leaves the screen. The search field took the button's place,
  pinned above the nav where a thumb reaches.
- **Categories are collapsible and closed by default.** Ten open categories over
  360 items would bury the list itself.
- **The first tiles you see are learned.** A new `catalogue_usage` table counts
  how often each household puts each item on the list, and the top row is
  ordered by it. Before there's any history it falls back to a hand-picked order
  of ~20 things nearly everyone buys, so the row is useful on day one.
- **Press and hold a catalogue tile to remove it for good**, with a confirmation.
- **Grid animations.** Adding or ticking something scales it in or out in place
  while the neighbours glide to their new cells (FLIP), so the grid visibly
  rearranges rather than items sliding up and down a list.
- **An illustration on the empty state** — a line-drawn basket, same language as
  the icons.
- **Light / dark / match-phone selector** in Settings.

### On "remove for good"

It's a hide, not a delete, and that is deliberate. Most of the catalogue is the
shared seed that belongs to no household — one household deleting `anchovies`
must not remove it for everyone else, and the policies rightly forbid that. A
per-household `catalogue_hidden` row is the only thing that can mean "gone, for
us". It also destroys nothing, so unhiding later is possible.

### How it was checked

The four migrations were run in order against a real PostgreSQL 16, then run
again to confirm they're re-runnable. As a second household, every crossing
attempt was refused: hiding a tile in someone else's household, forging
`hidden_by`, and writing an arbitrary number into the usage counter (there is no
insert policy — the counting function is the only writer). Hiding milk for one
household was confirmed to leave it visible for the other.

The UI was driven in a real Chromium at 412×915 in both themes: category rows
closed by default, opening one, search replacing the categories, the new-word
Add button, long-press opening the remove dialog, the theme selector actually
switching `data-theme`, and the empty state. Zero console errors.

### Known rough edge

A handful of the 69 icons are more abstract than others at 28px — `croissant`,
`meat` and `shrimp` in particular lean on the label underneath. Every tile shows
its name, so nothing is unidentifiable, but they're worth another pass.

### Next up

The meal planner, or inviting a second person.

---

## Round 5 — Trolley, colours, and two display preferences

**Branch:** `claude/vite-svelte-pwa-skeleton-g39cik`

### What changed

- **The trolley is a marked temporary space.** Boxed in a dashed border, faded,
  with its own trolley icon and a line saying you can tap anything to put it
  back. While there's still something to buy the action is a quiet "Clear"; once
  the list is empty it becomes a full-width green **"Shopping done!"**.
- **Trolley order is most-recently-ticked first.** Whatever you just tapped is
  what you might have tapped by mistake, so the correction is always at the top.
- **Three tile colours**: red still to buy, green in the picker, grey in the
  trolley. Both reds and greens are muted well below full saturation.
- **An icon style preference** — Lines or Colour. Colour uses the phone's emoji
  where an item has one, desaturated with a CSS filter, and falls back to the
  line drawing otherwise.
- **The icon set grew from 69 to 88**, and coverage from 95% to **99%** — only
  two of the 361 items now fall back to a letter.
- **Long-press a catalogue tile** now opens a small menu: change its icon, or
  remove it for good. Picking an icon opens the whole set in a grid, with a way
  back to the default.
- **The search field floats** — no bar, no background, just the field with a
  shadow over a short fade to the page colour.
- **A view preference**: grid of 4 (default), grid of 3, or a single-column list.

### On going back to the coloured icons

Worth recording, because the premise turned out to be wrong. The old "coloured
pack" was not an icon set — it was emoji, rendered by the phone's own font. It
covered **136 of 361 items (37%)**, leaving 225 showing bare letters. The line
set covers 359 of 361 (99%). So the old set looked more varied because it was
multicolour, not because it had more in it.

Rather than choose, Colour mode layers the emoji *on top of* the line set: emoji
where one exists, line drawing everywhere else. That keeps 99% coverage and adds
the colour back. Saturation is pulled down with `filter: saturate(0.62)` so a
grid of them doesn't shout.

### How it was checked

All five migrations run in order against a real PostgreSQL 16 and re-run to
confirm they're idempotent. As a second household: setting an icon in someone
else's household and forging `set_by` were both refused, my icon choice was
invisible to them, and the shared catalogue row was untouched.

Every view mode and both icon styles were rendered in a real Chromium at
412×915, plus the all-ticked state to confirm "Shopping done!" only appears once
nothing is left to buy, and that the trolley really does order most-recent-first.

### Next up

Inviting a second Google account into the household — currently every account
gets its own, which is why syncing only works within one account.

---

## Round 6 — Sync the whole shop, and a simpler item form

**Branch:** `claude/shopping-sync-form-fixes-e164qi`

> A note on numbering, because two counts have drifted apart. This file counts
> **build rounds**; `NIU.md` §10 counts **feature rounds**, and it said the
> shopping list would take "two or three rounds". It took four: build rounds 3–6
> are all feature round 3. Round 7 below is where feature round 4 starts.

### What changed

Five fixes, all found by using the thing on a phone.

- **Clearing the trolley now reaches the other phone.** Adding and ticking off
  always synced; emptying never did. Diagnosis and fix below — it was a database
  setting, not app code.
- **A missed sync now heals itself.** The list is re-read whenever the app comes
  back to the foreground, and after any reconnection. Android suspends the
  websocket when the screen goes off, so a phone in a pocket misses everything
  that happens meanwhile and had no way to find out.
- **The item form is three controls.** How many (with − and + buttons), two
  tags, a note. **The unit field is gone.**
- **Quantity shows on the tile**, as a `×3` pill. It never did before — the old
  form bound a text field to `<input type="number">`, which Svelte coerces to a
  number, and the save path then called `.trim()` on it and threw. So typing a
  quantity looked like it worked and saved nothing.
- **A long note can't stretch the grid any more.** It is clipped to one line with
  an ellipsis; the whole note is in the sheet.
- **The Done button clears the keyboard.**
- **A third icon style, and a celebration.** Both below.

### Why "Clear" wasn't syncing

Realtime subscribes with a filter — `household_id=eq.<us>` — so each phone only
receives its own household's changes. On an insert or an update the whole new row
goes into Postgres's write-ahead log, so the filter can read `household_id` off
it. On a delete there is no new row: Postgres logs only the *replica identity* of
what was deleted, which by default is the primary key and nothing else. The event
arrived carrying `{id: …}`, the filter looked for a `household_id` that wasn't
there, and dropped it. Supabase documents exactly this limitation.

`alter table list_items replica identity full` makes Postgres log the whole
deleted row. Verified rather than assumed: a logical replication slot on a real
PostgreSQL 16 shows the delete carrying no `household_id` before the change and
carrying it after.

### "If convenient", and where things sit

Urgent floats an item to the top. **If convenient** is the other end of the same
question — get it if you pass it — and sinks to the bottom. The two are mutually
exclusive: the sheet only lets you pick one, and a check constraint means that's
true of the data too, not just of the screen.

### The third icon style: Inked

`NIU.md` §6 said OpenMoji needed checking before we committed to it. Checked, and
written up in `docs/OPENMOJI.md`: CC BY-SA 4.0, credit required (it's in
Settings), share-alike only bites on *modified* icons — so we ship them
byte-for-byte as published and desaturate with a CSS filter at display time
instead. Selling Niu later stays possible. **The €15 icon budget wasn't needed.**

Coverage: all 97 emoji the catalogue uses have an OpenMoji drawing. 257 kB of
static files, none of it in the JavaScript bundle, and only the icons on screen
are ever fetched.

So Settings now offers **Lines / Emoji / Inked**, and long-pressing a tile →
Change icon opens the same three as tabs. A picture picked for one item beats the
style preference — a preference is about the whole grid, a pick is about that one
thing.

### How it was checked

All six migrations run in order against a real PostgreSQL 16 and re-run to
confirm they're idempotent. As the second household: reading, changing and
deleting the first household's rows were all refused, the new `if_convenient`
column included, and the first household's row was intact afterwards. Setting
both flags at once was refused by the database.

Every state was rendered in a real Chromium at 412×915 in both themes and all
three icon styles: quantity pills, a 90-character note, both tags, the row
layout, the detail sheet, the icon picker's three tabs and the celebration. The
sheet was measured against a simulated 320px keyboard — the Done button's bottom
edge lands 16px clear of it. Zero console errors.

### How to test it

1. Reload the app (open it, then swipe it away and open it again).
2. **Long-press anything on the list.** Press − and + a few times, tap **Urgent**,
   then tap **If convenient** — urgent should switch itself off. Type in the note.
   **The Done button should stay visible above the keyboard.**
3. Close the sheet. The tile shows `×3`, the urgent one has floated to the top and
   the "if convenient" one has sunk to the bottom.
4. Give something a very long note and check the tiles around it don't grow.
5. **Settings → Icons → Inked.** Then long-press a catalogue tile → Change icon,
   and try all three tabs.
6. **Both phones**, with the app open on each: tick everything off on one and
   press **Shopping done!** The other phone's trolley should empty within a second
   or so, and both should show the celebration.

### Known rough edge

`interactive-widget=resizes-content` is the main keyboard fix and it's Chrome on
Android. The measured fallback covers other browsers, but if you ever open Niu in
Firefox and a sheet still hides behind the keyboard, that's why.

### Next up

Feature round 4: order and learning.

---

## Round 7 — Order and learning

**Branch:** `claude/shopping-sync-form-fixes-e164qi`

This is feature round 4 in `NIU.md` §10: the round where the app starts getting
better with use rather than staying exactly as good as the day it shipped.

### What changed

- **The list sorts itself into the order you walk the shop.** Every time you
  finish a shop, Niu records roughly where in it each thing was picked up, and
  sorts the next list by that.
- **Each shop learns its own order.** Add Willys alongside ICA in Settings; a chip
  row appears at the top of the list to say which one you're in. The order you
  walk one has nothing to do with the other.
- **"You usually need…"** — a quiet strip of things that look due, based on how
  often you actually buy them. It never adds anything: every tile is a tap, like
  the picker below it.
- **Per-item statistics:** how many times each thing has been bought, when it last
  was, the time before that, and a rolling average of the gap in days. Statistics,
  not a history — there is nowhere in the schema to put a purchase record, which
  is what §5 asked for.
- **A list-order choice** in Settings: shop order (the learned one, and the
  default), recently added, by category, or most bought.

### How the learning works

Two separate mechanisms, because they answer different questions and neither
should be derived from the other — buying milk every week says nothing about
which aisle it is in.

**Where things are.** At the end of a shop, each ticked item gets a position:
`rank / (total + 1)`, a fraction of the way through the shop rather than a place
in a queue. Raw positions can't be averaged across shops of different sizes —
third out of five and third out of forty are not the same place in a supermarket.
That fraction is averaged into whatever the shop already knew, one shop at a time.

Turning those numbers into an order for a list that also contains things nobody
has ever bought is the interesting half, and it lives in `src/lib/shop-order.ts`
with 11 tests:

1. **What we know about this item** — its own learned position, trusted more the
   more shops it is based on, completely after three. One shop is an anecdote:
   you might have doubled back for the milk.
2. **What we know about its neighbours** — a first-time item inherits the average
   position of the things in its category that *have* been learned, at half
   weight. If the tinned food is at the back of this shop, a tin nobody has
   bought before is probably at the back too.
3. **The hand-picked order**, which everything falls back to and which is exactly
   what a brand-new household still sees.

Every position is blended with the seed order rather than replacing it, so the
list drifts rather than lurching.

**How often things are needed.** An item is worth mentioning when about as long
has passed as usually passes: `elapsed / average gap ≥ 0.8`, with at least two
purchases behind it. The gap is an exponentially weighted average — 70% of what
we thought, 30% of what just happened — rather than a plain mean, because habits
drift and a plain mean over a year of shops would take months to notice.
`src/lib/suggest.ts`, 12 tests.

### Two decisions worth knowing about

**The shops are shared; which one you're standing in is not.** The list of shops
belongs to the household and syncs. The current shop is device-local, because you
two can be in different shops at once and pushing that choice across would
reorder someone else's list mid-aisle.

**The app can read the numbers but cannot assert them.** Neither statistics table
has an insert or update policy. The only writer is `record_shop()`, a security
definer function that does the learning and empties the trolley in one
transaction — because the tick order exists only until those rows are deleted,
and a delete that succeeded while the learning failed would lose it for good.

### How it was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
then re-run to confirm they're idempotent. Two shops walked in the same order
produced exactly the positions the arithmetic predicts (0.2 / 0.4 / 0.6 / 0.8),
and two walked in opposite orders averaged to a flat 0.5, which is the honest
answer. The gap average was checked against hand arithmetic: a 10-day gap from
nothing gives 10.00, then a 2-day gap gives 7.60.

As the second household, every crossing attempt was refused: reading, renaming or
deleting the first household's shops, reading their statistics, and calling
`record_shop()` against their shop. Trying to rewrite the two statistics tables
directly changed **0 rows** from the app's own role. A second "main" shop was
refused by the index.

The new screens were rendered in a real Chromium at 412×915 in both themes: the
shop chips, the suggestion strip, the four-way list-order control, the shops card
and its inline remove confirmation. Zero console errors. 80 unit tests pass.

### How to test it

**Straight away, before it has learned anything:**

1. **Settings → Shops.** There should be one called "Main shop". Add a second one
   — name it after a shop you actually use.
2. Go back to Shopping. **A row of shop chips has appeared at the top.** Tap
   between them; nothing should change yet, because neither has learned anything.
3. **Settings → List order.** Try the four options and watch the list reorder.
   Leave it on **Shop order**.

**Then the real test, which needs a real shop:**

4. Do a normal shop: tick things off **in the order you actually pick them up**,
   then press **Shopping done!**
5. Next time you shop, put the same things on the list and look at the order.
   After **three** shops in the same shop it should be walking your route.
6. Do the same in the second shop and check the two orders stay separate.

**And in a few weeks:** once something has been bought twice and enough time has
passed, **"You usually need…"** appears above the picker. It should be things you
genuinely buy on a rhythm.

### Deliberately not done

- **Renaming a shop.** Remove and add is the workaround, and it costs that shop's
  learned order, so this is worth adding if it ever comes up.
- **Stock inference** (§5) — deliberately late, and it needs months of the data
  this round has only just started collecting.
- The **"Often bought"** picker row still counts how many times something has been
  *added to the list*, which is not quite the same as how many times it has been
  *bought*. Both numbers now exist; whether the row should switch to the new one
  is a question for after some real use.

### Next up

Feature round 5: dishes — the bridge to the meal planner.

---

## Round 7.1 — Fix: the real app icon

**Branch:** `claude/shopping-sync-form-fixes-e164qi`

Marçal's own "niu" wordmark replaces the placeholder bowl-and-egg mark on the
home screen, the install prompt, and every other size Android and iOS ask for.

### What changed

- `assets/brand/app-icon-source.png` — his 1254×1254 master, kept outside
  `public/` on purpose: nothing links to it directly, and `public/` is copied
  verbatim into the deployed site, so an 800+KB source file sitting in there
  would just be dead weight every visitor downloads for nothing.
- `scripts/generate-icons.mjs` rewritten to derive the four icon files from
  that source instead of drawing shapes by formula — the wordmark is a
  photograph-like 3D render, not something a distance function can describe.
  `sharp` joined as a devDependency for exactly this script; it never ships in
  the app itself.
- The **maskable** icon needed more than a resize. Android crops it to a
  circle, and the wordmark is wide — measured against the source, its own
  corners sit at ~85% of the icon's half-width from centre, well past the
  ~40%-radius safe zone a maskable icon gets. Left alone, the ends of the *n*
  and the *u* would be cut off on a lot of phones. The script now measures the
  artwork's own bounding box and shrinks it by whatever that specific image
  needs — checked by masking the output to a circle and confirming the full
  wordmark clears it with room to spare.

### What it looks like

The three "any"-purpose sizes (192, 512, the 180 iOS wants for "Add to Home
Screen") show the wordmark close to full size, matching the source's own
generous margins. The maskable one is visibly smaller within its square — that
is what a maskable icon is supposed to look like unmasked; the safe zone really
is a small centered region, and Android's own icons look the same way before
the launcher's shape is applied.

### Known inconsistency, not touched

Two other places still carry the old bowl-and-egg mark, and this round left
them alone deliberately — swapping the *symbol* for the *wordmark* in-app is a
different decision than fixing the install icon, and touches colour choices
this round wasn't asked to make:

- `public/favicon.svg` — the browser-tab icon, hand-drawn to match the old mark
- `src/components/NestMark.svelte` — shown at the top of the sign-in screen

Both are still the clay-orange bowl. Worth a decision, not an assumption:
should the sign-in screen and browser tab move to the wordmark too, and if so,
on its own dark-green identity or recoloured to the app's existing clay accent?

### How to test it

Reload the app once this deploys, remove the old Niu icon from your home
screen (its artwork changed, but its identity — see round 1.1 — didn't, so
Android will treat "update" and "reinstall" differently depending on how it
cached the old one; removing and reinstalling is the reliable path), and
install it again from **Settings → Install Niu**. Check it at the size it
actually shows on your home screen, not just this file.

### Next up

Feature round 5: dishes — the bridge to the meal planner.

---

## Round 8 — Dishes

**Branch:** `claude/round-5-dishes-8fh855`

This is feature round 5 in `NIU.md` §10, and the first round that touches the
Meals tab. It builds the dish itself and the shopping half of what a dish does;
the week it gets planned into is the next round.

### What changed

- **The Meals tab is now the dish library.** Write down what you cook: a name, a
  picture, which part of a meal it is, how much cooking it takes, and — if you
  want — the things it's made of.
- **Dishes appear in the shopping catalogue as their own category**, first in
  the list, drawn as exactly the same green tiles as everything else. Tapping
  one puts all of its ingredients on the list at once (§4.1).
- **Searching the shopping list finds dishes too**, in their own block above the
  grocery matches — because tapping a dish does something different from tapping
  a tomato, and the two shouldn't be mixed into one grid.
- **A short message says what happened** after tapping a dish: how many things
  went on, or that it was all there already, or that the dish has no ingredients
  yet. Without it, tapping a dish whose ingredients you already have looks
  exactly like tapping nothing.
- **The ingredient picker inside a dish** is the shopping picker in miniature:
  green rows to add, red rows already in, the same search, and "often bought"
  when you haven't typed anything.

### A dish with no ingredients is a real dish

§4.2 says so, and it is the one rule everything here had to stay true to: "If
the item list is empty, the dish is just a name you can plan a meal with."
"Eating out" and "leftovers" are dishes. So nothing requires an ingredient list,
the library shows such a dish as *just a name* rather than as an error, and
tapping one on the shopping tab says so plainly instead of silently doing
nothing.

### Two decisions worth knowing about

**Four cooking flags became one question with three answers.** §4.2 lists *needs
cooking, fast cook, slow cook, no cook* — but "needs cooking" is exactly "fast
or slow", so as four checkboxes three of the sixteen combinations are
contradictions. It is stored as one value: No cook / Quick / Slow. If a
genuinely independent flag ever turns up (oven-only, freezer) it gets its own
column rather than being squeezed into this one.

**The dish editor has a Save button, and the item sheet still doesn't.** That
looks inconsistent, and it is deliberate. A list item's fields are independent
and instantly valid, so saving as you type is strictly better. A dish is
neither: its name has to be unique, so saving as you type would try to create
"L", then "La", then "Las"; and its ingredients are rows in a second table that
would be written and deleted while someone was still deciding — each one landing
on the other phone. So the sheet holds a draft, Save writes it, and Cancel
means cancel.

### How the security was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
then re-run to confirm 0008 is idempotent.

The arithmetic first: a dish of three ingredients, one of which was already on
the list, added **2**; tapping it again added **0**; the list held 3 rows, not 4.
A dish with no ingredients returned 0 without erroring. `' lasagne '` was refused
against `'Lasagne'` by the name index, and both check constraints rejected a
made-up slot and a made-up cooking value.

Then as the second household, every crossing attempt was refused: their dishes
and ingredient lists read as **0 rows**, renaming and deleting one changed **0
rows**, and calling `add_dish_to_list()` against it returned 0 and put nothing on
either list. Stapling an ingredient onto their dish was refused by the policy, as
was writing a dish into their household, as was forging `created_by`. Deleting a
dish took its ingredient rows with it.

The three new screens were rendered in a real Chromium at 412×915 in both
themes: the library, the editor on an existing dish and on a new one, the Dishes
category open in the picker, the dish results while searching, and the message
after a tap. No console errors, and no screen scrolls sideways.

`add_dish_to_list()` is the first function here that is **not** security
definer. It doesn't need to be — every table it touches already has a policy
that says what the caller may do, and RLS hides another household's dish from
the lookup on its own. A function that doesn't need to escalate shouldn't.

### How to test it

1. **Meals tab → New dish.** Give it a name — something you actually cook.
   Tap the square to the left of the name to pick a picture; the emoji and
   OpenMoji tabs are both there, same as the shopping tiles.
2. Set **part of the meal** and **cooking**, then add a few ingredients: search
   the catalogue, tap a green row to add it, tap a red one to take it out again.
   **Add it.**
3. Add a second dish with **no ingredients** — call it "Eating out". It should
   save happily and show as *just a name*.
4. **Shopping tab.** Scroll to the categories: **Dishes** is the first one. Open
   it and tap your dish. Everything it needs should appear on the list, with a
   line saying how many.
5. Tap the same dish again. It should say **it is all on the list already** and
   change nothing.
6. Tap "Eating out". It should tell you there are no ingredients yet.
7. Type part of a dish's name in **I need…** — it should come up under
   **Dishes**, above the grocery matches.
8. **Both phones:** write a dish on one and watch it appear in the other's
   library and in its Dishes category without a reload.

### Deliberately not done

- **No "add to the shopping list" button inside the editor.** The specified path
  is the Dishes category on the shopping tab, and mixing "act on this dish" into
  a sheet whose job is "edit this dish" muddles both. Easy to add if reaching
  for it from the library turns out to be the natural move.
- **No search in the library.** Twenty dishes are faster to look down than to
  type into. Worth adding the day that stops being true.
- **`times_planned` / `last_planned_at`** from §7 are not columns yet. Planning a
  dish and shopping for it are different events, nothing this round would write
  them, and a column nothing writes is a column that quietly lies. They arrive
  with the planner.
- **No quantities on an ingredient.** A dish says *tomatoes*, not *400g of
  tomatoes* — quantity is an edit on the list afterwards, exactly as it is for
  anything else you tap (§4.1).

### Next up

Feature round 6: the meal planner — days, slots, and a week that fills the
shopping list.

---

## Round 8.1 — Dishes, after using them

**Branch:** `claude/round-5-dishes-8fh855`

Marçal's notes after round 8 landed. Ten of them; this round does the six that
stand alone, and the four that are really one design decision — meal parts as
coloured tags, dish tags on list items, and the dish grid — go together in the
next round rather than being done three different ways here.

### The bug first

**A hand-picked icon reverted to the letter as soon as the item reached the
list.** It was right in the picker, wrong on the list, wrong in the trolley,
right again back in the picker.

The overrides were being applied in one place — the copy of the catalogue the
picker reads — and the list was resolving its rows against the raw array, the
only copy without them. So it was not that the icon was lost; it was that the
list had never been looking at it.

Fixed by moving the override on to a `withIcons` copy of the *whole* catalogue,
with a map keyed by id beside it, and having both the picker and the list read
from there. Hiding stays a separate filter on top, because a hidden item can
still be on the list and the list still has to be able to draw it.

### What else changed

- **The icon picker has a search.** Typing filters it, and while there is a
  query the three tabs give way to all three styles at once — Lines, Emoji and
  Inked, one section each. Browsing is a per-style activity; searching is not.
- **What makes a picture findable is the catalogue itself.** Every seeded item
  names an icon, so the seed is already a dictionary of words pointing at
  pictures: "cheddar" finds the cheese drawing, "bakery" finds the bread ones.
  `src/lib/icon-search.ts`, 12 tests.
- **The ingredient picker can browse.** The whole catalogue is under the search
  box now, in the same collapsible categories the shopping tab has. Before, you
  had to know the word.
- **And it can invent a word.** Type something the catalogue doesn't have and
  **Add** appears. It writes a real catalogue item — same "Our own words"
  category as typing on the shopping tab — and puts it in the dish. The word
  survives cancelling the dish, because it belongs to the household, not to the
  dish.
- **Cooking has icons**: a leaf, a bolt, an hourglass. They show in the editor
  and in the library, where the glyph appears only once someone has actually
  said — "no cook" is the default nobody chose.
- **"Add to a dish" on a long press.** The tile menu on the shopping tab has a
  third option: pick a dish and the item goes into it, or write a new dish that
  starts with it already in. This is the moment you actually notice a dish is
  missing something — standing in the shop, not sitting in the editor.
- **The catalogue went from 361 items to 569.** Weighted towards the cupboard
  rather than the trolley (pasta shapes, tinned beans, the sauces you own rather
  than buy weekly) and towards these two kitchens in particular: crispbread,
  filmjölk, falukorv, lingonberries and glögg next to calçots, fuet, butifarra,
  mató, romesco and pimentón.

### One thing recorded rather than built

`NIU.md` §4.2 now says a meal-planner slot can hold **a plain shopping item, not
only a dish** — broccoli on a Tuesday is a complete thought and shouldn't need a
dish written for it first. That is a sentence in the spec rather than code
because it decides the planner's schema, and the planner is the next round.
Retrofitting it afterwards would be a table change.

### How it was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
and the regenerated seed run **twice**: 569 rows both times, 567 with an icon,
212 with an emoji. Nothing duplicated, because the seed updates on conflict.

The seed's own tests still hold — no duplicate name, every name inside the
length the column accepts, every category real, sort order ascending — which is
what stops 208 hand-written rows from failing on the unique index halfway
through a paste into the SQL editor.

Rendered in a real Chromium at 412×915: the icon search across all three styles
and its empty state, the editor with the cooking glyphs, the ingredient picker
with a category open and with **Add** offered for an unknown word, the "which
dish?" sheet, and the list showing a hand-picked icon that would previously have
shown a letter. No console errors, nothing scrolls sideways. 113 unit tests.

### How to test it

**The bug, first — it needs an item whose icon you have changed:**

1. **Shopping →** long-press a tile → **Change icon** → pick something obvious.
2. Tap that tile so it goes on the list. **The icon should be the one you
   picked**, on the list and in the trolley, not a letter.

**Then:**

3. Long-press any tile → **Change icon** → type **cheese** into the new search
   box. You should get the line drawing, the emoji and the OpenMoji one, all
   three at once. Try a product name that isn't an icon — **cheddar**, **naan**
   — and you should still get something sensible.
4. Long-press a tile → **Add to a dish**. Pick one, and it goes in; or **New
   dish**, and the editor opens with that item already in the list.
5. **Meals → any dish.** The cooking row has three glyphs now. Scroll to **What
   it needs**: under the search box the whole catalogue is browsable by
   category.
6. In that same search box type something Niu has never heard of — **gochujang**
   — and tap **Add**. It joins the dish *and* the shopping catalogue under "Our
   own words".
7. **Shopping →** open a couple of categories. There should be noticeably more
   in them: nine pasta shapes, tinned beans, crispbread, fuet, glögg.

> **Run `supabase/migrations/0003_catalogue_seed.sql` again** in the Supabase SQL
> editor before testing step 7 — that is where the 208 new items live. It
> updates on conflict, so nothing you already have is duplicated or reset.

### Deliberately not done

- **Items 1, 3 and 10** — dish tags on list items, meal parts as multiple
  coloured tags, and the dish grid. One design decision, next round.
- **Sorting the icon search results by how well they match.** They come out in
  set order, which for a handful of hits is fine and for a long tail is
  arbitrary. Worth revisiting if searching starts returning too much.
- **New emoji.** The added items use emoji only where an OpenMoji drawing is
  already shipped; the rest use their line icon. Fetching more is a script run,
  not a code change, and can happen any time.

---

## Round 9 — Parts of a meal, and who asked for what

**Branch:** `claude/round-5-dishes-8fh855`

The other four of Marçal's notes, done together because they are one idea rather
than four: a dish can belong to several parts of a meal, those parts have
colours the household chooses, the library shows them, and the shopping list
says which dish put each thing on it.

### What changed

- **A dish can be several parts of a meal at once.** A lasagne is protein *and*
  carbs. Round 8 made you pick one of four, and the fourth was "other", which
  was a shrug rather than an answer.
- **The parts are yours.** Three arrive to start with — Protein, Carbs,
  Vegetables — and from the first load they are your rows: rename them, recolour
  them, delete them, write your own. Where "Other" used to be there is now
  **Add**.
- **Eight colours, and they are the whole palette.** Picked from swatches, not a
  wheel.
- **The list says which dish wanted each thing.** Tap Lasagne and its tiles wear
  a small mark with the lasagne's own picture, in the colour of its first part.
  Tap Bruschetta too and the tomatoes wear both — including when the tomatoes
  were already on the list before either dish was tapped.
- **The library is a grid of three.** Each tile carries its colour, a dot per
  part, how much cooking it is, and the glyphs of what it is made of.

### Why the colour is a name and not a colour

`dish_tags.colour` holds `'clay'`, never `#a44f36`. The app turns that into
`var(--color-tag-clay)`, so the one rule this project's design has — no colour
written down outside the token file — stays true even for a colour the *user*
picked.

That is not bookkeeping. It is what makes the eight safe: each has a light value
and a dark one, and every one of the sixteen clears 4.5:1 against the fill it
sits on. Checked with arithmetic, not by eye — five of them didn't, first time
round, and were darkened until they did. A free colour wheel can produce
yellow-on-white, and on a list two people read in a supermarket that is a real
problem rather than a matter of taste.

### The bug the test found

`add_dish_to_list()` writes `list_item_dishes`, which deliberately has **no**
insert policy — the tag has to match the dish's real ingredient list, so nobody
should be able to staple one on by hand. But round 8 made that function
`security invoker` on the principle that it needed no privilege the caller
hadn't got. With RLS applying to its own writes, the one thing allowed to write
that table couldn't write it either: every tap returned "1 added" and silently
tagged nothing.

It is `security definer` now, and the household check that came free from RLS is
made by hand instead — the same shape as `record_shop()` in round 7. Verified:
as the second household, tapping the first household's dish still returns 0 and
touches neither list.

### How it was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
then re-run to confirm 0009 is idempotent — including the backfill, which
carries each existing dish's old `slot` into the matching tag and skips
'other'.

The tagging arithmetic, in full: tomatoes put on the list by hand, then Lasagne
tapped — **1** row added (the pasta) and **both** its ingredients tagged,
including the tomatoes that were already there. Then Bruschetta — the tomatoes
carry **2** tags. Tapping Lasagne again adds nothing and changes no tag.
Finishing the shop deletes the rows and takes all four tags with them. Deleting
a part leaves every dish standing and removes only that link.

A hex value and an invented colour name were both refused by the check
constraint; a duplicate part name by the index. As the second household:
their tags, links and list tags all read as **0 rows**; recolouring and deleting
changed **0 rows**; stapling a tag onto their dish, claiming a tag for their
household, and asserting a list tag by hand were each refused by a policy.

Rendered in a real Chromium at 412×915 in both themes: the library grid, the
editor's chip row, the colour picker, and the list wearing dish marks in both
the tile and the row view. No console errors, nothing scrolls sideways. 133
unit tests, 22 of them new.

### How to test it

> **Run `supabase/migrations/0009_dish_tags.sql`** in the Supabase SQL editor
> first. Any dish you already made keeps its part of a meal — the migration
> carries it across.

1. **Meals.** The library is a grid of three now. Each tile is in the colour of
   its first part, with a dot per part and the glyphs of its ingredients along
   the bottom.
2. **Open a dish.** The "Part of the meal" row is chips: tap to add and remove,
   as many as you like. Tap **Add** to write a new one — give it a name and a
   colour.
3. **Long-press a chip** to rename or recolour it, or delete it. Deleting takes
   it off every dish that had it; the dishes stay.
4. **Shopping →** put something on the list by hand that one of your dishes also
   needs — say tomatoes.
5. Open **Dishes** and tap that dish. Every one of its ingredients now wears a
   small mark with the dish's picture, **including the tomatoes you had
   already**.
6. Tap a second dish that shares that ingredient. The tomatoes should wear
   **both** marks.
7. Switch **Settings → List view → List**. In row view the first mark shows the
   dish's name in words.
8. Finish a shop. The marks go with the rows — they last exactly as long as the
   reason for them does.

### Deliberately not done

- **Reordering the parts by hand.** They keep the order they were written in.
  A drag handle on a chip row is fiddly on a phone and this is a list of four.
- **Filtering the library by part.** The colours make it scannable; a filter is
  worth adding the day the library is long enough to need one.
- **Untagging one thing from one dish.** The rows can be deleted — the policy
  allows it — but nothing in the app does it yet. The tag disappears when the
  thing is bought, which covers the ordinary case.
- **`dishes.slot` is still a column.** Backfilled and then never read again.
  Dropping a column is the one change re-running a migration cannot undo, and
  the same call was made for `list_items.unit` in round 6.

### Next up

Feature round 6: the meal planner — days, slots, and a week that fills the
shopping list. `NIU.md` §4.2 now carries the two things this round settled that
it will need: a slot can hold a plain shopping item as well as a dish, and a
dish's parts are a set rather than one value.

## Round 10 — The meal planner

**Branch:** `claude/meal-planner-day-week-views-xn4saf`

Feature round 6 in `NIU.md` §10, and the round the Meals tab stops being a
cupboard and starts being a plan. Both directions between the plan and the
shopping list are here, which was Marçal's stated objective: *"so it can go both
ways."*

### What changed

- **The Meals tab is the planner.** Two views of one week: **Days**, a vertical
  scroll of day cards, and **Week**, all seven days on one screen. The dish
  library moved one tap behind it, to `#/meals/dishes`.
- **A meal holds anything.** A dish, a plain catalogue thing ("broccoli on
  Tuesday"), leftovers, or a night out.
- **Long-press a card and drag it** to another day or meal, in either view.
- **Shop for this week** previews everything the week needs — with the dish that
  wants each thing beside it — then writes it all in one call.
- **What can we make?** ranks your dishes by how much of each you already have,
  and the same "4 of 5" appears beside every dish while you are picking one.
- **Cook, then repeat** is drawn rather than asked for. Plan lasagne two nights
  running and the second reads as a repeat.
- **Which meals a day has** is in Settings — breakfast, lunch, dinner.

### The one decision the whole schema rests on

**A meal is a bag, not a set of slots.** `NIU.md` §4.2 asked for fixed slots
defaulting to protein / carbs / vegetables. But round 9 had already turned those
exact three words into *dish tags* — free-form, household-owned, several per
dish, precisely because a lasagne is protein *and* carbs. Building slots as well
would have been two systems for one idea, and would have forced every lasagne to
pick one home.

So a meal holds any number of entries in the order you put them there, each
carrying its colour from its dish's tags. "A protein, a carb and a vegetable" is
now something you can *see* in a row of three coloured cards rather than a shape
you are made to fill. Marçal's call, and `NIU.md` §4.2 now says so.

### Shop → plan, without waiting for months of data

§5 files "what can we make" under stock inference and defers it, warning it needs
months of history. That turned out to be true of the *inference* and not of the
question. Two things were already in the app:

- what is on the shopping list right now, and
- `item_stats.last_bought_at`, written by `record_shop()` since round 7.

So `plannable.ts` answers a smaller question honestly — *how many of this dish's
ingredients are on your list or were bought in the last few days* — and can say
something useful on day one. It never claims to know what is in the cupboard;
the sheet's own subtitle says exactly what it is counting.

Both halves are needed, and that is not obvious. On shopping day the list is the
answer. The morning after, the list is empty and the food is in the fridge —
which is exactly when someone opens the planner. Either half alone has a hole
where the feature is meant to be useful.

### The drag, and the bug a real one found

Marçal chose long-press-and-drag over the safer tap-to-lift-tap-to-drop, so it is
the real gesture. Four things make that work on a phone, all in
`src/lib/drag.svelte.ts`: a long press that cancels the moment the finger moves
(so the page never starts scrolling), a non-passive `touchmove` that keeps it
that way, a fixed-position copy that follows the finger while the original stays
put, and auto-scroll near the edges that re-tests the drop target every frame —
because during it the finger is still and the *page* is moving.

Driving it in a real Chromium found a bug that no amount of reading would have.
Pointer capture was being taken on the first move *after* the lift. A quick
flick's first move event is already a hundred pixels away, so it never lands on
the card, capture is never taken, and every later move and the pointerup go
somewhere else. The card sat still, no target lit up, and — worst — `finish()`
never ran, leaving a ghost stuck to the finger and the page unscrollable until
reload.

Capture is taken at the moment of lifting now, where the pointer is by definition
still on the card. Window-level `pointerup`/`pointercancel` listeners are the
second, independent guarantee that a drag always ends.

### How it was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
then 0010 re-run to confirm it is idempotent.

The shape constraint first: a `dish` entry with no dish, an `item` entry pointing
at a dish, an `out` entry carrying one, a made-up meal and a made-up kind were
all refused — **0 rows**. A bare `leftovers` entry with no dish was accepted, as
it must be; a bare `item` was not. The trigger counted the cook and not the
leftovers: Lasagne `times_planned` **1** across a dish entry and a leftovers
entry of itself.

Then the arithmetic. A week of five entries — a lasagne, its leftovers, a
bruschetta, a planned broccoli and a night out — with tomatoes already on the
list by hand. `add_plan_to_list()` added **3**, not 4, and tagged: tomatoes with
*both* Bruschetta and Lasagne including the ones already there, spaghetti with
Lasagne, butter with Bruschetta, broccoli with nobody, which is right — nobody's
dish asked for it. Called again: **0** added, 4 rows, 4 tags, nothing changed. A
backwards range and a null one both returned 0. Deleting Lasagne took both its
entries off the week and left the other four standing.

As the second household, every crossing attempt failed: forging `created_by`,
planning the first household's dish, writing into their week — all refused by
policy. Their `add_plan_to_list()` returned **0** and touched neither list;
their `update` and `delete` against the first household's plan changed **0 rows**;
they read **0** of its entries.

The screens were rendered in a real Chromium at 412×915 in both themes: both
views, the picker with its "what can we make" group, the shop preview, the
makeable sheet, and the entry sheet. No console errors, and nothing scrolls
sideways in either view. A real drag was driven end to end — press, hold, carry
to another day, release — and asserted on: the target highlights, the entry
lands on the new day, the drag state is fully cleaned up, and a short tap still
opens the sheet rather than being eaten.

191 unit tests, 58 of them new.

### How to test it

> **Run `supabase/migrations/0010_meal_plan.sql`** in the Supabase SQL editor
> first. Nothing you already have changes — it adds the plan's own table and two
> columns.

1. **Meals tab.** It opens on the plan now, this week, days first. Your dishes
   are one tap away under **Dishes**, top right.
2. **Tap + under a dinner.** The sheet offers your dishes, then plain things from
   the catalogue, then **Leftovers** / **Eating out**. Pick a dish.
3. Put the **same dish on the next night too**. The second one should draw
   quieter, dashed, with a small round-again mark — that is the cook-then-repeat
   rhythm, worked out rather than asked for.
4. **Press and hold a card for about half a second.** It should lift, buzz, and
   follow your finger; every meal it passes over lights up green. Drop it on
   another day. Drag near the top or bottom of the screen and the plan scrolls
   itself.
5. **Switch to Week.** All seven days at once — this is the easier place to drag
   something from Monday to Friday.
6. **Tap a card** (a short tap, not a hold). Mark it as leftovers, add what it
   needs to the list, write a note, edit the dish, or take it off.
7. **Shop for this week**, at the bottom. It should list everything the week
   needs with the dish that wants each thing, tick the ones already on your list,
   and offer to add the rest. Tap it, then check the **Shopping** tab: the new
   things are there, each wearing the mark of the dish that asked for it.
8. **What can we make?** Put a few things on the shopping list first, or finish a
   shop. Dishes you have most of come up with "you have it all" or "2 of 3 —
   minced beef". Tap one and pick a meal to drop it into.
9. **Settings → Meals in a day.** Turn breakfast on; every day grows a third
   meal. You cannot turn the last one off.
10. **Both phones:** plan something on one and watch it appear on the other's
    week without a reload.

### Deliberately not done

- **The month view.** §4.2 wants one. On a 412px screen thirty days of meal names
  can only be coloured dots, and that answers "what did we eat a fortnight ago"
  rather than a daily question. Worth building, worth building on its own.
- **Auto-suggest a week.** With no planning history it could only rank by
  times-added — which is the picker you already have. `times_planned` starts
  recording now, so it has something to learn from by the time it is built.
- **Reordering within one meal.** A card can be dragged to another meal but not
  shuffled above its neighbour. Two or three cards in a meal read fine in any
  order; worth revisiting if a meal ever holds five.
- **Undo on a drop.** A wrong drop is fixed by dragging it back, which is one
  gesture and is already learned. An undo bar would be a second way to do the
  same thing.
- **The planner in the empty-list state.** §8 wants "tonight's dinner" on the
  empty shopping list. The data is all here now; the empty state is a separate
  screen and a separate decision.
- **`dishes.slot`** is still an unread column, as round 9 left it.

### Next up

Feature round 7: the calendar — events, the month grid, quick add, avatars, and
the one-way push to a shared Google calendar.

## Round 10.1 — The planner, after using it

**Branch:** `claude/meal-planner-day-week-views-xn4saf`

Nine notes from Marçal after a day with round 10. All nine done.

### What changed

1. **The day view starts at today.** It still thinks in weeks — the week view
   shows all seven — but planning Monday's dinner on a Wednesday is not a thing
   anyone does, and two dead days at the top were two screens of scrolling before
   the question you opened the app to answer. A week you have deliberately
   stepped back to still shows all seven; see `planningDays()` in `plan.ts`.
2. **Swipe a card sideways to take it off the plan**, either view, with a bin
   showing behind it as it goes and an **Undo** in the message afterwards.
3. **The picker is rebuilt.** Eating out / Leftovers / Cook it across the top,
   three grids of tiles in the middle, search and New dish pinned to the bottom.
4. **Two buttons pinned above the nav**: *Shop for this week* and *What's home*.
   The shop preview is now a list you **tick**, so you can leave out the things
   you know you have.
5. **A dish written from the picker lands on the day you were adding to**, with a
   small arrival flourish. It used to write the dish and drop you back on an
   empty meal, which looked exactly like the tap had failed.
6. **The dish editor**: cooking is one inline row, "What it needs" is now
   **Ingredients** with a one-word hint, the search box **sticks to the top**,
   and the results are a grid of four.
7. **A shopping item's category can be changed**, and all four tile-menu options
   have icons now.
8. **Dishes reads as a button** rather than a link with a chevron.
9. **The app icon's logo is more than twice the size it was.**

### Cook it, and what it is not

`meal_entries.to_cook` is a hand-set mark meaning *somebody has to cook this
tonight*. Three things it is deliberately not:

- **Not `dishes.cook`.** That says a lasagne is a slow one, which is true
  forever. This is about the evening.
- **Not a fifth `kind`.** It is orthogonal to what an entry *is* — a plain item
  can need cooking too, and that broccoli won't roast itself. As a `kind` it
  would have meant 'dish' and 'dish-to-cook' as separate values, then the same
  again for items.
- **Not inferred.** The planner already works out the *opposite* mark — a repeat,
  from the same dish two nights running — and it would be easy to infer this one
  as its negation. But then every card in the week would be asserting something
  about cooking, and the value of this one is that it is a note you left
  yourself. Marçal's call, and reversible: turning it automatic is a one-line
  default, and the column still holds the override.

Two ways to set it: the sticky **Cook it** toggle in the picker catches it on the
way in, and the card's own sheet catches it afterwards.

### "What's home", and the line it does not cross

`NIU.md` §5 defers stock inference — it needs months of data and a wrong answer
is worse than none. This is the honest half of it and stops well short of that
line: **it counts purchases, it does not model shelf life.** A fish and a bag of
rice bought on the same Saturday are treated identically, because nothing here
knows which is which.

What it does have is each item's own purchase rhythm, learnt since round 7. So
there are two bands rather than one cut-off:

- **Bought this week** — inside the last five days. Barely a guess.
- **Double-check** — longer ago than that, but not yet as long ago as this
  household usually leaves between buying it. Might be there.

One cut-off would have been more confident and less true. And the tap on a
double-check row — *out of it, add to the list* — is the point rather than a
convenience: §5 says the correction is the half that eventually teaches the
shelf-life guess, and this is where those corrections would come from.

### Three gestures on one card

A card now answers to a vertical scroll, a sideways swipe and a long-press drag.
They are told apart by the first thing the finger does, decided once at the first
movement past the tolerance and never revisited — which is what stops a drag
turning into a delete halfway across the screen.

The swipe test asks for movement that is clearly sideways, 1.4× more horizontal
than vertical, rather than merely more sideways than not. A diagonal flick is far
more likely to be a scroll than a delete, and deleting is the one outcome here
that loses something. That is also why the swipe is the only message in the app
with an **Undo** button: it is the one gesture that removes something, can be
started by accident, and leaves nothing behind to put back.

### The icon was a unit bug

The maskable icon's logo was at 44% of the tile. The safe zone for a maskable
icon is a circle whose **diameter** is 80% of the icon's width — so its radius is
40% of the width. `measureMark()` reports distances as a fraction of the icon's
**half** width, in which unit that safe radius is 0.40 / 0.50 = **0.80**.

Round 7 wrote `0.38` there, having read "40% radius" and taken it as a fraction of
the half-width. Out by a factor of two, and the wordmark — whose corners sit at
0.858 half-widths — was duly scaled to 0.38 / 0.858 = 44%.

It is 0.78 now, which puts the mark at **91%**, and the corner arithmetic still
clears a circular crop: 0.858 × 0.91 = 0.781. Nothing clips.

### How it was checked

Every migration run in order against a real PostgreSQL 16 on a fresh database,
then 0011 re-run to confirm it is idempotent — and `add_plan_to_list` confirmed
to exist exactly once, with three arguments, rather than as two overloads
PostgREST would have to guess between.

The subset arithmetic: a week wanting spaghetti, tomatoes, butter and broccoli,
asked for only the tomatoes and the butter, added **2** and tagged both — tomatoes
carrying *both* Bruschetta and Lasagne. An explicitly empty selection added **0**
rather than everything, which is the distinction the whole ticking UI rests on.
A null selection then added the remaining **2**.

Category overrides: writing one worked; writing into the other household's,
forging `set_by`, and a blank name were each refused. As the second household,
our categories and plan read as **0 rows**, their `add_plan_to_list` returned
**0**, and their update and delete against ours changed **0 rows**.

Rendered in a real Chromium at 412×915 in both themes: both planner views, the
rebuilt picker with the Cook it toggle on, the tickable shop list, What's home,
the entry sheet, the dish editor, the shopping tile menu and the category picker.
No console errors, nothing scrolls sideways.

The gestures were driven for real, and each of the five cases asserted:

- a clearly sideways swipe removes the card and offers Undo
- **Undo puts it back** — which is how a genuine bug was found: the flash sat
  inside a wrapper with `pointer-events: none`, so the button could not be
  tapped at all
- a short sideways nudge springs back and removes nothing
- a mostly-vertical drag scrolls the page and removes nothing
- press-and-hold still lifts and moves the card rather than deleting it

Also driven: writing a new dish from the picker, which lands on the right day
with the arrival animation actually running mid-flight; and the ingredient
search, sampled at four scroll positions, pinning flush to the sheet's top edge
from 600px down.

205 unit tests, 14 of them new.

### How to test it

> **Run `supabase/migrations/0011_planner_tweaks.sql`** in the Supabase SQL
> editor first.

1. **Meals.** The day view starts at **Today**. Step to next week and all seven
   days are back.
2. **Swipe a card left or right.** A bin appears behind it, it flies off, and the
   message offers **Undo**. Try a small nudge — it springs back. Try swiping
   diagonally down — that should scroll, not delete.
3. **Tap + on a meal.** Eating out, Leftovers and **Cook it** are across the top;
   Cook it stays lit and marks whatever you pick next. Everything is tiles now,
   three across, and the search and **New dish** are pinned at the bottom.
4. **New dish → give it a name → Add it.** It should appear **on that meal**
   straight away, with a small bounce.
5. **Tap a planned card.** There is a "Mark as one to cook" toggle in the sheet
   too.
6. **Shop for this week**, bottom left. Untick anything you already have; the
   button counts down. **All** / **None** are there for a long week.
7. **What's home**, bottom right. Two groups: bought this week, and
   double-check. Tap **Out of it** on anything you know you've run out of and it
   goes on the shopping list.
8. **Meals → Dishes → open a dish.** Cooking is one row now, ingredients are four
   across, and scrolling down keeps the search box stuck to the top.
9. **Shopping → long-press a tile you haven't got on the list.** Four options
   with icons, including **Change category**.
10. **The app icon.** Remove Niu from your home screen and add it again — the
    wordmark should be more than twice the size.

### Deliberately not done

- **Deciding between "What can we make?" and "What's home".** They overlap and
  you said to keep both for now. One reads the *plan's* ingredients, the other
  reads *purchases*; after a week of use it should be obvious which is the one
  you actually open.
- **Reordering within one meal.** A card can be dragged to another meal but not
  shuffled above its neighbour.
- **Making the cook mark automatic.** Recorded above as a one-line change if the
  manual version turns out to be tedious.
- **A "hidden" undo for the other destructive actions.** Deleting a dish and
  hiding a tile still ask first, which is the older pattern and fine; the swipe
  needed an undo precisely because it doesn't ask.

### Next up

Feature round 7: the calendar.

## Round 10.2 — Small adjustments, and the swipe that didn't work

**Branch:** `claude/meal-planner-day-week-views-xn4saf`

Six notes. No migration — all of it is the front end.

### The swipe bug, which was a `touch-action` bug

Round 10.1 shipped swipe-to-remove and it did not work on Marçal's phone: the
card moved a few pixels and sprang back. It passed every test here, and that is
the interesting part — **the tests drove it with a mouse, and a mouse never has
this problem.**

The card left `touch-action` at its default of `auto`, which promises the
compositor nothing, so the compositor kept the right to claim the gesture as a
pan. On a real device it does exactly that the moment a sideways drag starts,
and the page then fires `pointercancel` at the card — which sprang it back,
mid-swipe.

`touch-action: pan-y` is the fix, and it is a statement of intent rather than a
workaround: *vertical panning is yours, horizontal is mine.* The compositor
stops stealing sideways drags, the cancel never happens, and scrolling over a
card still works natively. As a second guarantee, `pointercancel` no longer
rewinds a swipe — it ends at the last position the finger was actually seen at,
so a cancel arriving after a long deliberate swipe still removes the card.

The lesson is recorded in `drag.svelte.ts`: **gestures have to be driven with
real touch events.** Every gesture assertion in this round uses CDP
`Input.dispatchTouchEvent` rather than the mouse.

### What else changed

- **A bin, while a card is in the air.** The two pinned buttons become a bin for
  exactly as long as something is being dragged, and it fills solid red under the
  finger. A bin that were always there would be a permanently armed delete under
  your thumb; one that appears only when something is actually being carried
  cannot be hit by accident, and lands where a thumb already is at the end of a
  downward drag.
- **You can still scroll while dragging**, which the bin threatened: it sits in
  the strip the downward auto-scroll band used to occupy. The band now sits
  *above* the bin — `edgeScroll()` takes its floor from the bin's own top edge
  rather than from the bottom of the screen.
- **The dish editor**: "Cooking" is a heading again like "Part of the meal", and
  what is inline is each option's own icon and word. The ingredients a dish
  already has are on the same grid as the ones you are choosing from.
- **The shop preview is boxes.** The whole row toggles, not the checkbox: a
  1.6rem target is below this project's tap floor, and aiming at one while
  walking is precisely what the floor is for. Ticked rows carry a tint as well as
  a mark, so the shape of what you are buying reads without checking eight boxes
  one at a time.
- **"What's home"** lost its three-line caveat to a discreet ⓘ — the caveat still
  matters, but as a paragraph above the content it was read once and scrolled
  past forever while pushing the answer below the fold.
- **Hold an item in "What's home" and drag it straight onto a day.**
- **"Or just a thing" is now "Recently bought"**, and shows what this household
  actually bought last rather than a hand-picked guess about households in
  general. Typing turns it back into ordinary catalogue search, so anything is
  still reachable.
- **The two pinned buttons are "Shop" and "At home"**, floating over the content
  with only a gradient fade behind them — the same way the shopping tab's search
  field does it. Side by side at 412px with a count badge each, there was room
  for a word and not a sentence.
- **Lists no longer carry a 40px indent.** `global.css` reset `margin` but not
  `padding`, so every `<ul>` in the app had one. It showed up as the unexplained
  left margin on both the shop preview and "What's home".

### Carrying something out of a sheet

Holding an item in "What's home" had to survive the sheet getting out of the way
— you cannot aim at a week you cannot see. The first attempt closed the sheet
and the carry died on the first move.

The reason is worth writing down: **a touch pointer is implicitly captured by the
element it started on.** Remove that element and the browser releases the capture
and fires `pointercancel`. Window-level listeners do not save you, because there
is no longer a path from the detached row up to the window for anything to bubble
along.

So the sheet is *hidden*, not unmounted — invisible and inert while the finger is
down, unmounted by `onEnd` once it lifts. That one distinction is the difference
between the gesture working and not existing.

### How it was checked

Gestures driven with real touch events, and each asserted:

- `touch-action` on a card reads `pan-y`
- a sideways touch swipe removes the card (this is the case that was broken)
- the bin is absent at rest, present while dragging, lit while the finger is over
  it, and deletes on drop
- the page still scrolls while a card is being dragged, with the finger just
  above the bin, and the bin does *not* light up there
- holding a row in "What's home" hides the sheet, carries the item, lights a slot
  under it, plants it on drop, and leaves nothing stuck to the finger

Rendered in a real Chromium at 412×915 in both themes: the day view with the
floating dock, the picker with "Recently bought", the shop preview ticked and
unticked, "What's home" with its ⓘ open and closed, and the dish editor. No
console errors, nothing scrolls sideways.

211 unit tests, 6 of them new.

### How to test it

No migration this time — just reload.

1. **Swipe a card sideways.** It should actually go now. Try it in both views.
2. **Hold a card until it lifts.** The two buttons at the bottom turn into a
   **bin**; drag onto it and it fills red; let go and the card is gone.
3. **While still holding**, move the finger to just *above* the bin — the week
   should scroll under it. The bin must not light up while you are there.
4. **Meals → Dishes → a dish.** "Cooking" is a heading, each option is a glyph
   and a word side by side, and the ingredients it already has are tiles.
5. **Shop** (bottom left). Tap anywhere on a row to include or exclude it — the
   whole box, not the little square. No odd indent on the left any more.
6. **At home** (bottom right). The explanation is behind the small **ⓘ**.
   **Hold an item** — the sheet gets out of the way and the item follows your
   finger. Drop it on any meal.
7. **Tap + on a meal.** The third group is **Recently bought** now. Type
   something and it goes back to searching the whole catalogue.

### Deliberately not done

- **A bin for the swipe.** Swiping already removes and already offers Undo; the
  bin is for the drag, which had no way to delete at all.
- **Undo on a bin drop.** It uses the same path as a swipe, so it gets the same
  Undo — nothing extra was needed.
- **Reordering within one meal**, still.

## Round 11 — The calendar

**Branch:** `claude/calendar-r7-events-confirmations-htn01h`

Feature round 7 in NIU.md §10's numbering. The third of the three things Niu is
for, plus the thing that had been quietly missing since round 2: a second person.

### What changed

**People, at last.** Round 2 built households and deferred the invite flow, and
nothing since had needed it — a shopping list shared by one person works fine.
The calendar is the first feature that cannot exist without it: "who goes" needs
faces and "send it to her to confirm" needs a her. So `household_members` grew a
name, a colour, an emoji face and an email, and a household grew a **six-character
join code** you read out across the kitchen. No email invite: sending email needs
a server, and this project has neither one nor a budget for one (§1).

**The month grid**, with the selected day's list underneath it. The grid answers
*where* and the list answers *what*, which is the only way a month works at
412px: a cell is 52px wide, which is room for a number and three coloured dots.
Today is a filled circle and the selected day is a ring — two marks, because they
are two facts and usually two different days.

**Events**, with the fields §4.3 asked for: title, day, start and end time, all
day, more than one day, who goes, where, notes, colour. The sheet shows four
things — title, time, faces, Save — and hides the rest behind **More**. Nine
evenings out of ten the other five are empty, and a form that shows ten fields to
collect two is a form people stop using.

**Reminders**, which Marçal asked for this round: "x day remember to do x thing",
faster than an event. Same table, fewer fields, and one thing an event doesn't
have — **a checkbox**. A reminder that just slid into the past never told you the
permit got renewed.

**Send it for confirmation.** The feature this round was really about. Tap *Ask
Marta to confirm* on any event and it appears on her phone with **Yes** and
**Can't** beside it, at the top of her calendar screen, above the grid, wherever
in the year the event actually is. The Calendar tab wears a count, so it is
visible from the shopping list too.

An unconfirmed event is **dashed, not hidden**. That is the one design decision
worth arguing about and it went this way on purpose: an event that only appeared
once the other person had agreed to it would be an event you cannot talk about.
It is on the calendar the moment it is written; the dashes say she hasn't seen it
yet.

**Moving the time asks again.** Edit an event people have already answered, and if
the day, the time or the place changed, the old answers are cleared and everyone
is asked afresh — with a line saying so. A "yes" to Thursday is not a yes to
Saturday. A fixed typo changes nothing.

**One-way push to Google**, as §4.3 wanted, with one deviation described below.
Everything goes: events, reminders, multi-day, the lot. A reminder crosses over
with an alarm on it, so Google's own notification is what buzzes the phone — which
is the promise §9 made when it deferred push notifications, now actually kept.

### The Google deviation, and why it is better

§4.3 imagined **one shared Google calendar that both accounts subscribe to**.
That is not what got built, and the reason is worth writing down.

Niu asks Google for exactly one permission:
`https://www.googleapis.com/auth/calendar.app.created` — *"make secondary Google
calendars, and see, create, change and delete events on them."* It is the
narrowest scope that can do the job, and with it **Niu is incapable of reading
anyone's other calendars**. §4.3's promise stops being a promise about our
intentions and becomes a fact about the token.

The price is that the scope covers only calendars this app made *for this user*,
and it cannot write sharing rules — so one account cannot be given write access to
the other's calendar. Each member therefore gets **their own calendar called
"Niu"**, and each phone pushes the household's events into its own copy. On the
phone the result is identical to what §4.3 described. NIU.md has been updated.

### Three decisions inside the sync

**The Google event id is derived, not stored.** Google lets the caller choose an
event's id as long as it is base32hex — lowercase a–v and digits. Our uuids are
hex, which fits, so the Google id is `niu` + the uuid. That is worth more than the
column it saves: a push that half-fails can simply be retried, because the retry
hits the same id and *updates* rather than making a second copy of Thursday's
dinner. It is also why deleting still works after our row is gone, and why the
tombstone table is three columns instead of a join.

**Google's all-day end date is exclusive and ours is inclusive.** A holiday from
the 1st to the 7th is stored here as ending on the 7th and has to be sent as the
8th. That conversion happens in exactly one function and it has the most
important test in the file — get it wrong and every multi-day event is a day
short, which is the kind of bug nobody notices for a month.

**An all-day reminder is pushed as a 09:00 appointment.** Not a preference — a
hard limit. Google counts a reminder in minutes *before* an event, an all-day
event starts at midnight, and the number cannot be negative. So an all-day
reminder could only ever buzz at midnight or the day before. Sending it as a
short 09:00 slot is what makes "Tuesday, renew the permit" arrive on Tuesday
morning. In Niu it stays a day's task with no time on it, which is what it is.

### Why there is a Sync button

Getting a Google token in a browser needs a popup, and a browser only opens one
for a page that asked because somebody tapped. So **the first sync after opening
the app is a tap**, and everything for the next hour goes across on its own.

Rather than hide that behind a background job that silently does nothing, the
calendar shows a **Sync 3** pill with the count on it. The alternative was a
Supabase Edge Function holding the Google client secret — which is the right
answer eventually and is what round 11.1 needs anyway for push notifications, but
which is a deploy step and a stored refresh token in exchange for a problem
Google already solves for browser apps.

The token is kept **in memory only**, never in localStorage. A bearer token in
storage outlives the tab and is exactly what an XSS would go looking for, and the
cost of not storing it is the tap that was needed anyway.

### A refactor that came along the way

The date arithmetic moved out of `plan.ts` into **`src/lib/dates.ts`**, and the
planner now imports it from there. The calendar needed every line of it, and two
copies of "which day is this" is precisely the bug this project cannot afford.
`plan.ts` re-exports the lot, so nothing else changed.

### How it was checked

104 new unit tests, 315 in total, all passing. The ones that matter:

- the inclusive→exclusive all-day conversion, in both directions
- a timed event with no end time at 23:30 rolling its *day* forward, not just its
  hour — an end before its start is a 400 from Google
- the month grid: whole weeks always, every day of the month exactly once, four
  rows for a February that starts on a Monday and six for a 31-day month starting
  on a Saturday
- one "no" outweighing a missing answer
- the sync queue: nothing pushed twice, nothing deleted that Google was never
  told about, nothing deleted twice
- `GOOGLE_SCOPE` pinned by a test, so widening it to the read-everything scope is
  a deliberate act rather than an edit

Rendered in a real Chromium at 412×915 in both themes: the month with a busy day,
the day list, the event sheet, the reminder sheet, and the "Waiting on you" card.
No console errors, nothing scrolls sideways. Two things the render caught that
reading the code had not: the unanswered dot was invisible at 6px (it is a ring
in the page colour now), and the last event of a busy day sat permanently under
the floating Add button.

### How to test it

**Run `supabase/migrations/0012_calendar.sql` in the Supabase SQL editor first**,
then reload. `docs/SUPABASE_SETUP.md` has the whole round written out, including
the Google Cloud part.

1. **Settings → You.** Give yourself a name, a colour and a face. Do the same on
   her phone after step 2.
2. **Settings → Add someone → Show the code.** Read the six characters out. On
   her phone: sign in with Google, **Settings → Join a household**, type it,
   **Join**. Her name should appear in your list without a reload.
3. **Calendar tab → + Event.** Type a title, keep 18:00, tap both faces, **Add
   it**. It lands on today with two small faces on the row and a dot on the grid.
4. **Tap the event → Ask <her name> to confirm.** The row goes dashed and says
   "Waiting on <name>". **On her phone**, the Calendar tab grows a red 1, and the
   event is at the top of the screen with **Yes** / **Can't**. Tap Yes. Your
   phone should stop being dashed without a reload.
5. **Move the time and save.** Everyone gets asked again, and the sheet says why
   before you press Save.
6. **⏰ Reminder.** Type "Renew the parking permit", leave it All day, **Add it**.
   It gets a checkbox on the left. Tap the box — it fills, the title strikes
   through and the row drops to the bottom of the day.
7. **A holiday.** + Event → title → **All day** → **More** → **More than one
   day** → pick a day a week out. The row says "1–8 Sep · 8 days" and every one
   of those days wears a dot on the grid.
8. **Step months** with ‹ ›, tap any day, and use **Today** in the day heading to
   come back.
9. **Google** (only once the Cloud setup is done). **Settings → Google Calendar →
   Connect**. Accept the warning about the unverified app. Then open Google
   Calendar on the phone: there is a new calendar called **Niu** with everything
   in it. The reminder should buzz at 09:00 on its day.
10. **Both phones:** add something on one and watch it appear on the other's
    month without a reload.

### Deliberately not done

- **Push notifications.** Marçal's call this round: confirmations land in-app and
  on the tab badge now, and a real phone notification is round 11.1 on its own.
  It needs three new things — a service worker that handles push, a VAPID key
  pair, and one small Supabase function holding the private key — and it is the
  part most likely to need two or three goes on a real Android phone. Worth
  getting right rather than bolting on. This round deliberately built the thing
  the notification will point at.
- **Typed quick-add** — "Thursday 18:30 dinner". §11's first open question,
  which said to decide in round 7. **Decided: not now.** Reliable date parsing
  across English, Catalan and Swedish is a real project, and §4.3 says the
  structured flow "must be excellent on its own" regardless. Revisit once the
  structured flow has been used for a month and it is clear what typing would
  actually save.
- **Recurrence.** §4.3 wants "repeats X times per week or month; ends after X
  times", and it is a genuine third of the calendar — the recurrence itself, the
  "this one or all of them?" question on every edit and delete, and the same
  again on the Google side, where it means RRULE. It earns its own round.
- **Event categories with names.** §4.3 wants categories that have colours *and*
  are distinguishable from people's colours. Half of that shipped: an event has
  one of the eight colours, and a person's colour shows as their avatar's ring,
  so the two never collide. Named categories can wait until there is evidence
  anyone wants to filter by one.
- **Reading a Google calendar back.** Still explicitly not a feature (§4.3), and
  now not even possible with the scope Niu asks for.
- **An old-tombstone sweep.** `event_tombstones` keeps three columns per deleted
  event forever. A household making a few hundred a year will not notice; if it
  ever matters it is one scheduled delete.

## Round 11.1 — The calendar, after using it

**Branch:** `claude/calendar-r7-events-confirmations-htn01h`

Nine notes from Marçal after a day with round 11. Eight are here; the ninth —
people without accounts, photos, and your face in the nav — is round 11.2,
because it needs Supabase Storage with its own security policies and that is a
round rather than a note.

### What changed

1. **The month grid draws events, not dots.** Small boxes with the title in
   them, and **a holiday running Friday to Tuesday is one unbroken bar** rather
   than five separate blobs. The maths is in a new `src/lib/grid-layout.ts` and
   it is the only genuinely algorithmic part of the calendar, so it is pure and
   has 19 tests of its own.
2. **A week view**, with a Month / Week switcher above it. Seven days down the
   screen, each written out in full, using the same rows the day list uses.
3. **The sheet opens straight into the title with the keyboard up.** No "What is
   it?" label, no example title — just *Add a title* on a line of its own.
   Pressing Enter saves.
4. **Start and end time, side by side, on the basics.** The end says
   "(optional)" and has an × to clear it; the multi-day toggle stayed behind
   *More*, because that is the rarer thing.
5. **Six colours in one line**, out of the eight the dish library uses. Sage sits
   too close to moss to be told apart in a 7px box, and stone is the colour of
   having no colour.
6. **Coming up says which day each thing is on.** It was three events with no
   dates, which is the one thing a calendar must never be.
7. **The top bar is gone.** Settings moved into the bottom bar as your own face.
8. **The planner's drop-to-remove bin is twice as tall.**

### The week view starts at today

The first version opened on Monday and showed three spent days before today.
That is exactly the problem round 10.1 solved for the meal planner, so it now
uses exactly the same rule — the current week starts at today, any other week
shows all seven — and the rule itself moved into `dates.ts` as `weekDaysFrom()`,
with `planningDays()` in the planner calling it. One implementation.

### Why a bar cannot live inside a day cell

A box that spans five days cannot be drawn by any one of those days: a cell
cannot paint outside itself. So a week row is now two layers — seven buttons
underneath carrying the dates, the taps and the "+2", and one CSS grid on top
where a box is literally `grid-column: 3 / span 5`.

The layer of boxes takes no taps at all. That is deliberate: a 17px-tall box is
not a touch target, and the list below is where an event is meant to be read and
opened. The grid answers *where*, the list answers *what*.

**Longer events get their lane first.** Not an optimisation — a bar that changes
lane halfway across a week reads as two different events, so the long ones take
the low lanes and the single days shuffle around them.

### The nav, and what it bought

Removing the top bar wins 57 pixels — more than a whole row of the month grid —
and the screen title it held was already being said by the tab bar underneath.

Settings is **not** a fourth equal tab: it is a place you visit monthly, and four
equal items would have shrunk the three you use daily from 137px to 103px. It is
your avatar on the right instead, in a narrower slot, divided off by a hairline.
It reads warmer than a gear and it is the same avatar the calendar draws beside
an event. Settings grew its own heading; the dish library already had a back row.

### How it was checked

335 unit tests, 19 of them new, all passing. The grid layout ones are the ones
that matter: a bar clipped at a week boundary appears in both weeks with the
correct column and span, a long event keeps one lane the whole way across, a
short event sits beside a bar it does not touch, and what does not fit is
counted per *day* rather than per week.

Rendered in a real Chromium at 412×915 in both themes: the month with a busy
week, the week view, the event sheet and the reminder sheet. No console errors,
nothing scrolls sideways. Three things the render caught that reading the code
had not:

- every box came out wordless — the "is this wide enough for a word" test was
  set at two columns, and one column is five characters, which is a word
- the time fields were 112px tall. `.time` carries a flex *basis* for the row it
  sits in elsewhere, and inside a column a basis is a height
- the week view opened on three empty days, which is what led to the rule above

### How to test it

No migration this round — just reload.

1. **The top bar is gone**, and your face is at the bottom right. Tap it for
   Settings; it turns into a way back to where you were.
2. **Calendar → a busy week.** Events are boxes with words in them now. Put a
   holiday across a weekend (**＋ Event → All day → More → More than one day**)
   and it should draw as *one* bar straight through, including across the join
   between two weeks.
3. **Week**, top left. Seven days down the screen. This week starts at today;
   step back with ‹ and you get all seven.
4. **＋ Event.** The keyboard should already be up with the cursor in the title.
   Type and press Enter — it saves without you reaching for the button.
5. **Times.** Start and end are both there now, side by side. Set an end, then
   tap the × beside it to take it off again.
6. **Colours** are six, on one line, under the faces.
7. **Empty day → Coming up.** Each row says which day it is on.
8. **Meals → hold a card.** The bin is about twice as tall as it was.

### Deliberately not done

- **People without accounts, photos, and the Google profile picture.** Round
  11.2. It needs a Storage bucket with its own policies, a table for people who
  have no account to attach to, and image resizing on the phone — which is a
  round, not a note.
- **Tapping a box in the month grid.** They are 17px tall; the day underneath
  takes the tap and the list below opens the event. Worth revisiting only if
  reading the list ever feels like a detour.
- **Swiping between months.** A horizontal swipe on the grid fights Android's
  own back gesture at the screen edges, which is the one gesture that must keep
  working.
- **A month view for the meal planner.** Still open from round 10, still a
  separate thing.

## Round 11.2 — People, not members

**Branch:** `claude/calendar-r7-events-confirmations-htn01h`

The ninth of Marçal's round-11 notes, held back from 11.1 because it needed
Supabase Storage with its own security policies and a change to the data model.

### What changed

**People without a phone.** Kids, grandparents — anyone who is part of the
family's plans without being part of its logins. They have a name, a colour and
a face, they can be put on events, and they are never asked to confirm
anything. **Settings → Who lives here → Add a person.**

**Photos.** Any person can have a real photograph instead of an emoji, taken or
picked with the phone's own picker. Your Google profile picture is captured on
first sign-in, so a new account has a face before anybody has done anything.

**One sheet for everybody.** Tapping a person in Settings opens the same editor
whether they have an account or not — name, photo, emoji, colour. The separate
"You" card is gone; you are simply the first row of the household, with a tag.

### The model change, which is the actual round

Until now a person *was* a `household_members` row, which is a row about an auth
user. A child has no auth user. The obvious move — a second table for
account-less people — would have meant every list of people being a union of two
tables and every attendee row pointing at one of two things.

So there is now one table of **people**, with a nullable `user_id`. A person with
an account and a person without are the same kind of row; the account is a
property, not a category. `household_members` keeps its old job and only that
job — it is the *access* record, the thing RLS reads — while `household_people`
is the *identity* record. Joining a household makes you a person, by trigger, so
every route in produces the same result.

`event_attendees.user_id` became `person_id`, backfilled inside the same
migration. `event_confirmations` was deliberately left keyed on auth users: only
somebody with an account can be asked anything.

The app renamed to match. `members.svelte.ts` is `people.svelte.ts`,
`MemberAvatar` is `PersonAvatar`, and "member" no longer appears in any user-
facing string. That was the point of the rename — the old word was quietly
telling us the model was wrong.

### Three decisions about the photos

**The bucket is private.** These are photographs of a family including children;
a public bucket means anybody holding the address can view them forever. Private
costs one signing call on load — batched, so a household of four is one request
rather than four — and it is the right way round for this content.

**The path is the permission.** Every object is `household_id/person_id.jpg`, and
every Storage policy reads the household out of that first folder. Not a naming
convention: the security model. The helper that does the reading returns null
rather than casting, because a policy that *throws* on a badly shaped path fails
the whole query — including for objects in other buckets, since SQL does not
promise to evaluate `bucket_id` first.

**Resizing happens on the phone.** A photo off an Android camera is four or five
megabytes; an avatar is drawn at 48 pixels. It is cropped square and shrunk to
256px before it goes anywhere, which makes the upload about 20KB. The
alternative is resizing on a server, and this project has no server (§1). The
crop arithmetic is in `src/lib/photo.ts`, pure and tested; the canvas work
around it is thin on purpose.

**Google's picture is kept as an address, not as bytes.** Downloading it into our
bucket would depend on the image being readable cross-origin into a canvas,
which is not something to build on — and the address works perfectly well as an
image source. If Google ever stops serving it, the emoji fallback is there.

### How it was checked

351 unit tests, 16 of them new: the cover-crop rectangle stays inside the image
for a spread of awkward sizes including odd overhangs and 1×1, the output size
caps without ever blowing a small photo up, the file guard lets an empty MIME
type through (some Android pickers report none for a perfectly good JPEG) and
refuses a video, and the storage path puts the household first.

Rendered in a real Chromium at 412×915 in both themes: the household card with
four people of four different face kinds, the person sheet for a child, for
yourself and for somebody else's account, and the event sheet's attendee row.
Two things the render caught:

- `.tag.quiet` on the "No phone" chip was silently inheriting a `.quiet` text
  button's 48px min-height from elsewhere in the same file, making a 18px chip
  48px tall. Renamed to `.outline`.
- the selected state inverted the circle, which works for a letter and turns an
  emoji into a muddy blob. Only the letter inverts now; a photo or an emoji says
  "chosen" on its edge instead.

### How to test it

**Two setup steps this round, and the first is not SQL** —
`docs/SUPABASE_SETUP.md` has both written out:

1. **Storage → New bucket**, named `avatars`, **not public**.
2. Run `supabase/migrations/0013_people_and_photos.sql` in the SQL Editor.

Then reload and:

1. **Settings → Who lives here.** You and anyone who has joined are listed, you
   with a **You** tag. Your Google profile picture should already be your face.
2. **Add a person** → type a child's name → **Add**. Their sheet opens straight
   away, because naming somebody and giving them a face is one thought.
3. **Choose a photo.** The phone offers the camera and the gallery. Pick
   anything — it should come back cropped to a circle in about a second, and it
   is a 20KB upload, not a 5MB one.
4. **Tap a person in the list** to edit them again. Try tapping your partner:
   their name and face are read-only, and the sheet says why.
5. **Calendar → ＋ Event → Who goes.** Everyone is there, kids included. Tap the
   child; the ring goes solid. Save, and the row on the calendar wears their
   face.
6. **Ask to confirm** still only ever names somebody with an account. A child is
   never asked.
7. **Both phones:** add a person on one and watch them appear in the other's
   list, with their photo, without a reload.

### Deliberately not done

- **Cropping by hand.** The crop is the middle square, which for a phone photo
  of a person is where the face is. A pinch-and-drag cropper is a real piece of
  work and worth building only if the automatic one turns out to be wrong often.
- **A photo for the household itself.** Nothing asks for one yet.
- **Removing somebody with an account.** Leaving a household is its own act and
  needs its own confirmation flow; the database refuses it from here for now.
- **`household_members`' old profile columns.** Left in place, unread, so a phone
  running the previous version does not show blanks. Droppable in a later round
  once both phones have certainly updated.

## Round 11.3 — Choosing the square, and saying what actually went wrong

**Branch:** `claude/calendar-r7-events-confirmations-htn01h`

Marçal, after trying round 11.2's photos: *"do the cropping feature because most
pictures get denied. It says Couldn't save that photo. Try another one."*

Two separate problems in one sentence, and the second one is the one that was
costing him pictures.

### The message was lying

"Couldn't save that photo. Try another one." was shown for **three** different
failures, only one of which had anything to do with which photo you picked:

- there is no `avatars` bucket
- Storage refused the write, because 0013 has not been run
- the upload worked and the row update afterwards did not

Advising somebody to try another photo when the bucket does not exist sends them
through their whole camera roll getting the same sentence. That is worse than no
message: it names an innocent cause confidently.

So each cause now gets its own line, and the two that are setup rather than
usage say exactly what to do — *"In Supabase: Storage → New bucket → name it
avatars, leave it private"* and *"Run migration 0013 in the SQL editor"*.
Anything unrecognised falls through with Supabase's own wording attached.
"Fail soft" has to mean degrading *and* telling the truth; the first half alone
is a shrug.

**Worth checking first:** if photos are still refused after this deploys, the
message will now name the reason. Almost certainly one of those two setup steps.

### And the type allowlist was refusing real photos

`checkPhoto` had a list of five accepted MIME types. Anything else — `image/avif`,
`image/jxl`, whatever a particular Android build labels its camera output — was
rejected outright as "That isn't a picture."

That list added no safety. The picker is already `accept="image/*"`, and the
*decoder* is the thing that actually knows whether the bytes are an image. It now
accepts any `image/*` and lets the decoder be the gate, which is where the real
answer was all along.

### The cropper

Round 11.2 took the middle square without asking, reasoning that a phone photo of
a person has the person in the middle. That is a decent guess and a poor
decision: a photo of two people has neither of them in the middle, and a portrait
of somebody standing up has their face in the top third.

So there is a cropper now. **Drag to move, pinch to zoom**, a circle showing
exactly what the avatar will be, and **Centre** to start again. It opens on the
same middle square 11.2 would have taken, so doing nothing gives the old result;
everybody else gets their face.

Nothing is uploaded until the crop is confirmed, so backing out costs nothing and
leaves nothing in the bucket.

**The one rule the maths keeps:** the picture always covers the hole. No gap, at
any zoom, in any position — so there is no way to produce an avatar with a
transparent corner. `crop.ts` is pure and has 28 tests, and several of them are
that invariant asserted across a spread of image shapes and pan extremes.

Two things in there are less obvious than they look:

- **Zooming happens around the point between the fingers**, not the corner. That
  is the whole feel of a pinch — the picture grows where you are holding it.
- **The clamp writes `min(0, max(offset, viewport - width))` in that order.** For
  an image exactly the viewport's size in one axis both bounds are zero, and the
  other way round they cross and produce NaN — which is the case that happens
  every single time somebody crops a square photo.

### What the render caught

The mask was drawn as two mismatched circles. A `radial-gradient` defaults to
`farthest-corner`, so on a square `100%` reaches the corner — about 1.41× the
half-width — and the clear circle came out visibly bigger than the rim drawn
under it. `circle closest-side` makes 100% the inscribed circle, which is the one
the avatar actually crops to.

The gestures were driven with real drags in Chromium rather than eyeballed: the
picture follows the pointer, and after dragging thirty times further than the
image can go, the measured gap between the picture and the stage is zero on every
edge.

### Also

`coverCrop`, `outputSize` and `photoVersion` are gone, along with their tests.
The cropper supersedes the first two and the third was never called. Dead code
with tests around it is worse than dead code — it reads as load-bearing.

369 tests, 28 of them new.

### How to test it

No migration this round — just reload. If your photos were being refused, the
message will now tell you which of the two setup steps is missing.

1. **Settings → tap yourself → Choose a photo.** Pick a wide picture with a face
   off to one side.
2. **The cropper opens on the middle.** Drag the picture until the face is in the
   circle. Pinch to zoom in on it.
3. **Drag it as far as it will go.** It should stop at the edge of the picture
   rather than pulling away and leaving a gap.
4. **Centre** puts it back. **Cancel** leaves without uploading anything.
5. **Use it.** The avatar in the list, in the bottom bar and on any event should
   be the square you chose.
6. **Try a photo that was refused before.** If it still is, read the message — it
   now names the cause.

### Deliberately not done

- **Rotation.** A photo that arrives sideways would need EXIF orientation
  handling, and `createImageBitmap` already applies it on the browsers this app
  runs on. Worth revisiting only if a sideways face actually turns up.
- **A zoom slider.** Pinch is the gesture everybody already knows, and a slider
  would be a second control for the same thing on a screen with no room for it.

## Round 12 — Repeats, dots, swiping, and a time you don't have to give

**Branch:** `claude/calendar-recurrence-navigation-2bvlbn`

Four notes from Marçal after a fortnight of real use. Three of them were on
round 11's own "deliberately not done" list, which is the right way for that
list to get shorter.

### 1. Repeating events

*"Every sunday there's gym for 10 times from x time to x time. Then when editing
one of this events the system should ask the user if they want to update them
all or just that day."* — which is §4.3's recurrence, in the exact shape §4.3
asked for it.

**Ten rows, not one rule.** The usual way to store a repeating event is one row
carrying a rule, expanded on the fly whenever a calendar needs drawing. That is
how Google does it, and it is why Google's API has `recurringEventId`, instance
ids, and a vocabulary for "this occurrence is an exception".

Niu writes the ten rows. Each occurrence is an ordinary event that happens to
share a `series_id`, and **everything built before this round keeps working
untouched**: the grid draws them, the day list sorts them, RLS protects them,
attendees and confirmations attach to them, and the Google push sends ten
ordinary events whose ids come from their own uuids. No RRULE on either side,
and no exception machinery — because an occurrence you edited on its own is not
an exception here, it is a row with different values in it.

The price, stated plainly: a series is **finite**, capped at 60. "Every Monday
forever" cannot be written down. §4.3 asked for the finite version, so this is
the shape of the feature and not a corner cut around it.

**In the sheet:** a *Repeats* row — Once / Daily / Weekly / Every 2 weeks /
Monthly — with a count that starts at 10 and a line underneath reading
"10 times · last one Sun 8 Nov". Set when you write the thing down, not
afterwards; opening an occurrence later shows "Weekly · number 3 of 10" as a
statement rather than a control.

**Monthly clamps rather than skips.** The 31st of January plus a month is the
28th of February, not nothing and not the 3rd of March. Google's RRULE would
drop February entirely, which is defensible for a spec and wrong for a rent
reminder. Each step is measured from the *original* date, so March comes back to
the 31st instead of dragging February's clamp through the rest of the year.

### The interesting half: what "all of them" means

Not "make all ten identical" — that would be the wrong answer often enough to
make the button untrustworthy. The third gym session may already have been moved
to a Monday, and changing the *title* of the series should not drag it back to
Sunday.

So an "all of them" edit applies **the change, not the result**:

- a field you touched is copied to every occurrence
- a field you left alone is left alone on every occurrence
- moving the day **shifts** every occurrence by the same number of days, so
  "gym is on Mondays now" keeps the weekly rhythm rather than collapsing ten
  events onto one Monday
- changing the length gives every occurrence that length, measured from its own
  start

That is `applyChange` in `src/lib/recurrence.ts`, and it is the function to read
before changing anything in there.

The question itself takes over the sheet's **footer** rather than opening a
second sheet: a sheet over a sheet at 412px is two backdrops and a lost thread.
It is skipped when it has only one answer — a one-off, or an edit that changed
nothing, where Save is a Cancel.

**Writing is one statement.** Ten rows go in with one insert: on mobile data, ten
round trips is ten chances to leave half a term of gym on the calendar. Editing
all of them is also one statement when the days did not move (a new time, a new
title), and one per row only when each needs its own dates.

### 2. One event shows the text; more than one shows dots

*"In the month view, if there's more than one event it gets too crowded."*

The rule is per day and it is his:

| on that day | drawn as |
|---|---|
| one thing | a box with the title in it |
| more than one | a dot each, on one line |

with one exception, which is the reason the boxes exist at all: **a multi-day
event is always a bar.** Five dots on five days say five things happened, not
that one thing lasted five days. So a day carrying a holiday *and* a birthday
draws the bar and turns the birthday into a dot — which is still the rule.

A dot is 6px against a box's 17px, so a day with four things on it costs one line
instead of three, and a busy September stops pushing the day list off the bottom
of the screen. Four dots fit across a cell; past that the "+2" the grid already
had takes over.

Writing the tests turned up **dead code**: a single-day event that reaches the
lane search is by definition the only thing on its day, so nothing can be
occupying that column and lane 0 is always free. The "no room, fall back to a
dot" branch could never run. It is gone, and the invariant is written down where
it used to be.

### 3. Swiping between months, and week numbers

**The swipe** was round 11's "deliberately not done", for a real reason: *"a
horizontal swipe on the grid fights Android's own back gesture at the screen
edges, which is the one gesture that must keep working."* That is a description
of where a swipe may not *start*, not a reason to have none. A gesture beginning
within 24px of either edge is never ours — no listener, no preventDefault,
nothing to interfere with the system animation. Everywhere else, which is 90% of
a 412px screen, turns the page.

Round 10.2's lesson is applied rather than relearned: `touch-action: pan-y` on
the swipe surface, so the compositor cannot claim a sideways drag and cancel it
mid-way; the direction decided once at the first movement and never revisited;
and 1.4× more horizontal than vertical before it counts, so a diagonal scroll
never turns the page. The content leans a little way with the finger and springs
back — there is deliberately no half-drawn next month sliding in behind it, which
would double the grid's work every frame to say what the lean already says.

**Week numbers** are on by default and switchable off in **Settings → Week
numbers**. ISO-8601, which is what both of this household's countries actually
use, and which is the only definition that agrees with the app's Monday-first
week. The Thursday is the whole algorithm: a week belongs to the year owning its
Thursday, so 1 January 2027 is week 53 of 2026 and 30 December 2024 is already
week 1 of 2025. In the month they sit in a narrow column outside the seven, which
is what keeps the bars layer's arithmetic seven-based whether they are showing or
not; in the week view the number sits beside the date range in the heading.

### 4. A start time you don't have to give

*"Start is set to 18 by default, can we find a way or a flow where start time is
not required?"*

The answer was already in the data model. A null start time **is** all day (§7) —
there is no boolean beside it that could disagree — so an event with no time is
not a half-finished event, it is a complete one that happens on a day rather than
at an hour. Round 11 was making everybody say *when* before they had decided
there was a when.

So a new event and a new reminder now start the same way: a title and a day. The
same single chip that said "All day" says **"＋ Add a time"** when there isn't
one, and fills in 18:00 when tapped — the same one tap the old chip cost in the
other direction, with the lower-commitment default. 18:00 has not gone anywhere;
it is `DEFAULT_START_TIME` and it is what that tap writes.

### How it was checked

**413 unit tests, 44 of them new.** The ones worth naming:

- monthly recurrence clamping to 28 February and coming *back* to the 31st in
  March, and finding 29 February in a leap year
- "all of them" shifting days rather than copying them, and leaving a note that
  only one occurrence had
- ISO weeks across all four awkward boundaries — 1 Jan on a Thursday, on a
  Friday, on a Sunday, and a Monday in December that already belongs to next year
- the box-or-dot decision made day by day, a bar surviving a busy day, and dots
  sorted the way the day reads

**Gestures driven with real touch events** (CDP `Input.dispatchTouchEvent`, never
a mouse — that is what made round 10.1's swipe look fine here and do nothing on
his phone). Asserted: a leftward swipe pages forward and a rightward one back; a
swipe starting in either 24px edge strip does nothing at all; a vertical drag
scrolls 516px and turns no page; a tap on a row inside the surface still opens
it; and a swipe that *ends* over a row pages the calendar without also opening
that row.

Rendered in a real Chromium at 412×915 in both themes: the month grid with week
numbers on and off, a five-day bar crossing a week join, a day with six things on
it, the new-event sheet with and without a time, the repeat chips with their
summary line, and both footer questions. Nothing scrolls sideways; no console
errors.

The render caught one thing: `content: '＋ '` on the "Add a time" chip was being
read into the button's accessible name, so it announced as "＋ Add a time". The
glyph is now a real `aria-hidden` span, the way the dock buttons already did it.

### How to test it

**One migration this round.** In Supabase → SQL Editor, run
`supabase/migrations/0014_recurrence.sql`. Then reload the app.

1. **＋ Event → "Gym"**. Note there is no time on it — just Sunday. Tap
   **＋ Add a time**; it fills in 18:00. Set an end if you want one.
2. **Repeats → Weekly.** The counter says 10 and the line beside it should read
   *"10 times · last one Sun 8 Nov"*. **Add it**, and ten Sundays appear.
3. **Open the third one and change the time.** Save. The footer asks *"Change
   this one, or all 10?"* — tap **All 10** and every Sunday moves.
4. **Open a different one and change only that day** — Save → **Just this one**.
   Then go back to any other one, change the *title*, and choose **All 10**: the
   one you moved keeps its own day and gets the new title.
5. **Open one and Remove.** The same question, in red: **Just this one** or
   **All 10**.
6. **A busy day.** Put three things on one Saturday. The grid shows three dots
   instead of three boxes; a day with one thing still shows its name; a holiday
   across a weekend is still one unbroken bar.
7. **Swipe the grid left and right** to change month. In **Week**, the same swipe
   moves a week. **Then swipe from the very edge of the screen** — that must
   still be Android's back gesture, not ours.
8. **Week numbers** are down the left of the month and beside the date range in
   Week. Turn them off in **Settings → Week numbers → Hide**.
9. **If you use Google Calendar:** tap **Sync**. Ten gym sessions go over as ten
   ordinary events. Deleting all ten and syncing again takes all ten away.

### Deliberately not done

- **"This and everything after."** Google's third option. §4.3 asks for two, and
  a third answer to a question that already has a right one is a third thing to
  read at the moment you are trying to move one dinner.
- **Turning an existing one-off into a series**, or changing a series' rhythm
  after the fact. Both mean writing or deleting rows from inside an edit, which
  is a different operation wearing an edit's clothes. Delete the series and write
  it again — with ten occurrences that is about fifteen seconds.
- **Repeating forever.** See above: a series is rows, so it has to end somewhere.
  60 is the ceiling — over a year of weekly, two months of daily.
- **Re-asking confirmations across a series.** An answer is about one evening, so
  it lives on one occurrence. Changing the time of all ten re-asks on the one you
  had open, and leaves the others' answers alone.
- **Tapping a box or a dot in the month grid.** Still 17px and 6px; the day
  underneath takes the tap and the list opens the event.
- **A month view for the meal planner.** Open since round 10, still a separate
  thing.

## Round 13 — The sheet, rebuilt around the way you actually fill it in

**Branch:** `claude/calendar-recurrence-navigation-2bvlbn`

Nine notes from Marçal after round 12. No migration — all of it is the front
end, and most of it is the event sheet.

### When, the way Google does it

The biggest one, and the one that made four other things simpler. Out goes the
"When" heading, the "All day" chip and the "More than one day" toggle; in comes
one **All-day switch**, then two lines — *Starts* with a date and a time,
*Ends* with a date and a time.

**More than one day stopped being a mode.** It used to be a chip that revealed a
second date field; now the second date is always there, and a holiday is simply
what happens when you change it. One control fewer, and the state that control
used to hold is visible in the field itself.

Round 12 had made a time optional by opening with none at all, which was the
right answer to *"start is set to 18 by default"* and the wrong shape. With a
switch in plain sight, the untimed case no longer has to be the one you land on
— so a new event is timed again, at **12:00 to 13:00**. Midday is the least
wrong guess for something that could be anything, and an hour is what Google
assumes for an event with no end anyway. A reminder still opens with no time:
"remember to renew the permit" is about a day.

**Moving the start now takes the end with it.** A three-day trip moved to the
following week is still three days. Round 12 collapsed it back to one, which
meant moving a holiday's first day quietly changed how long the holiday was.
The subtlety is that the gap has to be measured from the *previous* start, not
from the draft's original one — otherwise stretching an event and then moving it
loses the days you just added. Driven in a real browser: stretch to three days,
move it twice, still three days.

### Repeats, under More, on one row

Once / Daily / Weekly / **Custom**, where Custom opens the two rarer rhythms and
the number of times. Most events repeat never or weekly and cost one tap; the
four-fifths of the control those two cases do not need is no longer sitting in
the middle of the sheet. The summary line — *"10 times · last one Sun 8 Nov"* —
stays visible whichever route you took, so "Weekly" never quietly means
something you were not told.

### Ask to confirm is a switch now

It used to be a button at the bottom of the sheet you pressed *after* saving,
which meant a brand-new event could never be sent round without saving it first
and opening it again. Now it is a switch in the ordinary flow — **off by
default**, because most of what goes on a family calendar is a statement rather
than a question — and **Settings → Ask to confirm** decides whether a new event
starts with it on.

Turning it off on something already sent round withdraws the question. For a
series it asks about the **first** occurrence only: confirmations are
per-occurrence by design, so asking about all ten would put ten identical
questions at the top of the other phone's calendar.

Flipping the switch deliberately does **not** count as an edit, so it never sets
off "change this one, or all 10?" — there is nothing about a confirmation to
apply to the other nine.

### Richer cards

An event row now carries what you would otherwise have to open it to learn: the
**whole date**, the time, **3/10** for an occurrence of a series, the place, and
the first two lines of the note.

The date is on the card *even in the day list*, under a heading that already
says the day. That is deliberate: the same row appears in "Coming up", in the
week view and pinned above the grid, and a card whose meaning depends on what is
above it is a card you cannot move. Saying it twice on one screen costs less than
being wrong on the other three.

The render caught one thing worth keeping: "· Waiting on Marta" wrapped onto its
own line and left the separator dangling at the start of it. The state and the
"3/10" are small badges now rather than another "· something" — which is also
truer, since both are facts about the *event* rather than about the evening.

### The confirmation card says which Thursday

*"Can you make Thursday?"* is not answerable if you cannot see which Thursday —
and that card deliberately floats away from the day it belongs to, pinned at the
top of the screen wherever in the year the event falls. So it carries the whole
date and the time range, not just the weekday.

### Sliding months, and holding a day

**The swipe slides.** The month you are leaving goes out the way your finger was
going, and the next one arrives from the other side. Out is quicker than in
(130ms against 190) — the standard trick for making a transition feel responsive
rather than slow. The ‹ › buttons use the same slide, because a swipe that slid
while a button jumped would read as two different features. Reduced motion swaps
with no animation at all.

Only one month is ever rendered. Two on screen genuinely sliding past each other
means laying out two grids on every frame, to say what the swap already says.

**A long press on a day** opens the new-event sheet on that day, which saves the
tap-then-scroll-then-＋ the day list otherwise costs. It cancels on any real
movement, which is also how it stays out of the swipe's way: a sideways drag has
moved past the tolerance long before the timer would fire.

### The bug the touch test caught

A long press fires, the sheet opens — and then the finger lifts, and the browser
sends the **click** that always follows a touch. By then the sheet's backdrop is
covering the day that was held, so the click lands on the backdrop, whose entire
job is to close the sheet. Hold a day, and the sheet would have opened and shut
in one gesture.

Swallowing that click on the element that was held cannot work: the click never
reaches it. So the press arms a one-shot listener on the **window**, in the
capture phase, which eats whatever the next click turns out to be — and disarms
itself after half a second in case no click ever comes, because a listener
waiting forever would eventually eat a real tap.

This is round 10.2's lesson again, and it is the reason these are driven with
`Input.dispatchTouchEvent` rather than a mouse: a mouse never produces this at
all.

### Also

- **"＋ More options"** opens *and* closes now, with a chevron that turns. It was
  a one-way door.
- **"Nobody picked means all of you"** is gone.
- A **switch** component (`Toggle.svelte`), used by All day and by Ask to
  confirm. A filled chip reading "All day" says *what* rather than *whether*.

### How it was checked

415 unit tests, 2 of them new: the draft's new defaults (an event at midday, a
reminder with none, the confirmation switch coming in from the caller), and that
flipping that switch is not an edit.

**Gestures driven with real touch events**, and each asserted:

- hold a day → the sheet opens **and stays open**; the next real tap still works;
  a short press is an ordinary tap; a hold whose click never arrives does not eat
  the following one
- a sideways drag starting on a day swipes rather than holds
- the slide leaves nothing stranded — transform none, opacity 1, flag cleared
- tapping › twice quickly advances **two** months rather than dropping one
- a vertical drag over the grid scrolls 400px and turns no page

Rendered in a real Chromium at 412×915 in both themes: the new sheet with and
without people, all-day on and off, More open, Custom open, and four cards
covering a series occurrence, a waiting event, a five-day holiday with a note,
and a reminder. Nothing scrolls sideways; no console errors.

### How to test it

No migration this round — just reload.

1. **＋ Event.** The sheet is the new shape: **All day**, then Starts and Ends
   with a date and a time each, at 12:00 and 13:00.
2. **Change the second date** to two days later. That is all a multi-day event
   is now — no chip to find.
3. **Then change the first date.** The end should move with it and stay two days
   long.
4. **All day** on: the times disappear. Off: they come back at 12:00 and 13:00.
5. **Ask Marta to confirm** is a switch, off. Turn it on and **Add it** — it
   should land on her phone as a question straight away, without you saving and
   reopening. Turn it off on an existing one and the question is withdrawn.
   **Settings → Ask to confirm → On to start** if you would rather it began on.
6. **＋ More options** opens and closes. **Repeats** is in there: Once / Daily /
   Weekly / **Custom**.
7. **Look at the cards.** Each says its date, its time, where it is, and the
   first lines of any note. A gym session out of ten wears a small **3/10**.
8. **Waiting on you**, at the top: it now says the whole date.
9. **Swipe the month sideways.** It should slide out and the next one slide in.
   The ‹ › buttons do the same. Tap › twice quickly — you should get two months
   on, not one.
10. **Hold a finger on any day** in the month grid. A short buzz, and the new
    event sheet opens on that day. It must **stay** open — this is the one that
    was broken and is the thing most worth checking.

### Deliberately not done

- **A separate "no time yet" state.** A null start time *is* all day (§7) and
  there is deliberately no boolean beside it that could disagree. An event with
  no hour goes to Google as an all-day banner, which is the honest consequence.
- **Asking a whole series to confirm.** First occurrence only — see above.
- **Turning an existing one-off into a series**, still.
- **Two months on screen during a swipe.** See above.

## Round 14 — Read before you edit, and results where your thumb is

**Branch:** `claude/calendar-recurrence-navigation-2bvlbn`

Three notes. No migration.

### Repeats: no Custom, and available on an event that already exists

Round 13 put Once / Daily / Weekly on a row and hid the two rarer rhythms and
the number behind **Custom**. Marçal: *"remove custom and what's inside custom
goes out, the user always picks how many times the event repeats."* He is right
— how many times is not an advanced setting, it is half the sentence. All five
rhythms fit on one row at 412px, and the counter is always in sight with the
summary line under it.

**The bigger half: you can change it on an event you already wrote.** Round 12
deliberately did not offer this, on the grounds that a series *is* rows, so
changing the rhythm means writing and deleting them rather than editing a field.
That was a true observation and the wrong conclusion: a term of gym that turns
out to be twelve weeks is the ordinary case.

Two decisions inside `reshapeSeries`:

**The run is rebuilt from its own first day**, not from the occurrence you happen
to have open. Open the seventh session, ask for twelve, and you get twelve from
the beginning — anchoring on the seventh would silently throw the first six away.
If the same edit also moved the day, the anchor moves with it, exactly as
`applyChange` shifts everything else.

**Rows are reconciled, not replaced.** The first N days reuse the rows that
already exist, so ten becoming twelve is two inserts rather than ten deletes and
twelve inserts. That keeps the ids, which keeps Google *updating* its copies
instead of churning them, and keeps any confirmations already given on the
occurrences that survive. What it does not keep is per-occurrence differences:
redefining the run is a statement about all of it.

The scope question is skipped when the shape changed, because it has only one
answer — you cannot make one occurrence out of ten repeat fortnightly.

One thing the render caught: the summary line was counting from the occurrence
you had open, so opening number 3 of 10 and asking for ten promised a last day
three weeks later than the save would produce. It counts from the run's first
day now, which is what the save actually uses.

### An event you have written opens read-only

*"When clicking an event that's done, show the event details and add an
edit/remove button instead of going to edit straight."*

Tapping an event to check what time it is is much commoner than tapping it to
change something, and landing straight in a form made the commoner thing the
harder one: every field a target you could nudge, and a Save to think about
before backing out.

So an existing event opens as a detail panel — the title, the whole date and
time, which of a run it is, who is going, where, and the note as written —
with **Remove** and **Edit** under it. Edit turns the same sheet back into the
form it always was. A new event skips it: there is nothing yet to read.

It also carries **Yes / Can't** when it is your turn to answer. Arriving at an
event from the pinned "waiting on you" card and finding no way to reply would
be a dead end.

### Search results where the thumb already is

*"On the shopping list, when typing, it should show the matches right above the
keyboard — now the user needs to scroll to find the items they're typing."*

The cause: the field was fixed to the bottom of the screen while the results
were a section of a page that scrolls independently of it. Type "milk" with a
long list and the tile you asked for is somewhere above the fold.

The field and the results are now **one fixed stack**. The matches sit directly
on the field, which sits directly on the keyboard, and the list carries on
behind — which is the point of this screen and the reason this is a panel rather
than a takeover.

**The bottom nav goes away while a search is running** (*"there's no need to
carry up the bottom nav when searching is active"*). The nav is a row of the
shell's grid, and `interactive-widget=resizes-content` shrinks the layout
viewport when the keyboard opens, so it rides up and sits on the keyboard taking
64px out of the little that is left — a whole extra row of tiles. A one-value
module (`shell.svelte.ts`) lets the screen say so; the `$effect`'s cleanup is
the load-bearing half, because a tab you cannot leave would be a far worse bug
than a nav in the way.

**The panel is capped with a percentage, not `vh`.** A percentage on a fixed
element resolves against the layout viewport, which is exactly the box that
shrinks when the keyboard opens — so the dock can never grow past what is left,
whatever `vh` decides to mean. Checked at 412×430, standing in for the screen
with an Android keyboard up: the field stays fully visible and the matches
scroll above it.

### The other places you type

- **The planner's picker** already had its field at the bottom, but short results
  sat at the *top* of a tall box with nothing between them and the field. They
  hug it now. `margin-top: auto` on the first child rather than
  `justify-content: end` on the box — end-justification on an overflowing flex
  column pushes the top of the content past the scroll origin and makes it
  unreachable, which is a real bug and not a style preference.
- **The icon picker** returns to the top of its grid whenever the query changes.
  Without it, typing a second word leaves you looking at wherever you had
  scrolled for the first.
- **The ingredient picker** pulls its field to the top of the sheet on focus, so
  every pixel between it and the keyboard is results. Browsers scroll a focused
  field *into view*, which can leave it at the bottom with its matches hidden
  underneath the keyboard.

### How it was checked

417 unit tests, 2 of them new: that a changed rhythm or count is spotted as a
shape change while a changed title is not, and that a one-off's count means
nothing until a rule is set with it.

Rendered in a real Chromium at 412×915 in both themes: the detail view with
everything filled in, the same event's edit form with the flattened Repeats row,
and the shopping dock at rest and searching. Then again at **412×430** for the
keyboard case, with the dock's geometry measured rather than eyeballed — field
at 362–430 in a 430px viewport, results above it, nothing pushed off. No console
errors; nothing scrolls sideways.

### How to test it

No migration — just reload.

1. **Tap any event.** You get its details, not a form: date, time, who, where,
   the note, and which of a run it is. **Edit** opens the form; **Remove** asks
   as before. **Close** backs out without touching anything.
2. **If something is waiting on your answer**, tapping it from the card at the
   top now gives you **Yes / Can't** in the details.
3. **Edit → ＋ More options → Repeats.** All five rhythms on one row, and the
   number always there. It is on an existing event now, not just a new one.
4. **Change 10 to 12 on a gym session** and save. You should get twelve
   Sundays, counted from the *first* one — and the line under the counter should
   have said so before you saved.
5. **Set an existing run to Once.** The other occurrences go; the one you were
   looking at stays.
6. **Shopping → tap the search field and type.** The matches appear in a panel
   directly above the field, with the list still visible behind. The bottom nav
   is gone while you type and comes back when you clear the field.
7. **Type something with lots of matches** and scroll the panel — the field
   stays put underneath it.
8. **Meals → + on a meal → type.** The results sit against the field rather than
   floating at the top. **Settings → a tile → Change icon → type**: the grid
   jumps back to the top with each new word.

### Deliberately not done

- **Keeping per-occurrence differences through a repeat change.** A rebuild that
  preserved one moved Monday would put it back out of rhythm anyway.
- **A read-only view for a *new* event.** There is nothing to read.
- **The same dock treatment for the icon and ingredient pickers.** Both already
  put results next to the field; they needed the scroll position fixed, not the
  layout.

---

## Round 15 — The app fills it in for you

**Branch:** `claude/meal-plan-shopping-magic-m29j0d`

Five things. **One migration** — `0015_suggestion_mutes.sql`.

Marçal: *"The app should learn about the patterns on the mealplans… when there's
enough data it could suggest the meal plan and make it automatically via a magic
meal plan button. We could do the same with the shopping list."* Plus three
smaller ones that came in the same breath.

This is the round NIU.md §4.2 has been pointing at since the beginning —
*"Auto-suggest a week: yes, once there's enough data. The user always
approves."* Round 10 deliberately didn't build it, because with no planning
history it could only have ranked by times-added, which is the picker you
already had. There is history now.

### Fill the week

A second button beside **What can we make?**, above the plan. It reads the last
twelve weeks of `meal_entries` and proposes a whole week, which you then tick.

**What it learns is three counts per thing, and nothing else** (`plan-magic.ts`):

| | |
|---|---|
| **slot** | how often it turned up *on this weekday, at this meal* |
| **meal** | how often it turned up at this meal on any day |
| **total** | how often it was planned at all |

Weighted 6 / 2 / 1 and added. That ordering is the whole model, and it is why
every row on the sheet can say why it is there — "usually a Friday", "usually
lunch", "you have this often". A suggestion you cannot account for is one you
stop trusting, which is the same argument the "you usually need…" hint line has
always made.

**It places the weekday habits first, then fills in around them.** This turned
out to be the load-bearing decision and a unit test is what found it: a single
greedy scan down the week hands Friday's tacos to Monday, because Monday is
simply the first empty meal it meets. A proposal that moves taco night is a
proposal that gets rejected. So anything seen at least twice on the same weekday
at the same meal claims that day before anything else is placed.

**Repeats are copied, not avoided.** §4.2 is emphatic that the app must not shy
away from recent dishes, so there is no freshness penalty anywhere in here. Two
things follow. Each dish gets a **weekly budget** from its own history — planned
1.6 times a week on average, it may be proposed twice. And a dish this household
eats two nights running is *proposed* two nights running, as a **leftovers**
entry on the second night rather than a second dish entry: that is what the
second night actually is, and a leftovers entry never puts anything on the
shopping list, so one lasagne does not read as two shops.

**It fills gaps and never overwrites.** A meal that already holds something is
not in the proposal at all, and the sheet says so at the bottom.

A nice property that fell out of the budget: it proposes a week **the size of
the weeks this household actually plans**. Two meals a week for three weeks
gives you two cards, not a padded fourteen.

### Fill the list

The same idea on the other tab, as a round button **beside the search field** —
which is where it belongs, because it is the other half of the question the
field asks: *what goes on this list?* One you answer by typing, one by letting
the app remember.

It needed no new learning at all; per-item purchase rhythm has been in
`item_stats` since round 7. What it needed was a second band (`list-magic.ts`):

- **Due about now** — past four-fifths of the usual gap. The *same* bar the
  suggestions strip uses, so the two can never disagree about a word as strong
  as "due". Starts ticked.
- **You usually get these too** — regulars only halfway through their cycle.
  This is the half a weekly shop is actually made of: the milk you buy every
  Saturday is four days old when you buy it again and is never "due" on a
  Saturday morning. Gated twice — four purchases minimum, and a usual gap of ten
  days or less — because something you buy every two months is never a "usual".
  Starts **unticked**, deliberately: it is the band most likely to be wrong, and
  a proposal that starts by agreeing with itself about everything is one nobody
  reads.

### "Inactive" means it answers, not that it is dead

Marçal: *"If there's not enough data, the tool can just be inactive, just inform
the user when clicking that once there's enough data that function will be
available."*

Both buttons are real buttons at all times. They are drawn quiet, and tapping
one says how far off it is:

> *Not yet — plan two more weeks and Niu will know enough to fill one in for you.*

Never "not enough data" on its own. A greyed-out control teaches you nothing
about what would turn it on; this one is a thing you can wait for, with a number
attached. `aria-disabled` says the same to a screen reader without taking the
button out of reach of the explanation.

The bars: **three weeks and twelve entries** for the week (two weeks cannot tell
a habit from a coincidence — anything that happened twice looks like a rule),
and **eight items with a rhythm** for the list (below that the "shop" it
proposed would be shorter than the strip already above it).

### Swipe a What's home row away

The sheet had two answers to a row and both of them *disagreed* with it — "out
of it" puts the thing on the list, a long press carries it onto the plan. Most
rows are simply right, and reading past six things you know are in the fridge to
reach the one you were unsure about is why a sheet stops getting opened.

So a row now pushes sideways and goes, with an Undo. The dismissal is **per
device** and it **expires by itself**: it is stored against the item's
`last_bought_at`, so the next time you buy the thing the row comes back. Nothing
to clean up, and no way to permanently blind yourself to something by accident.

A dismissal is a fact about the person looking, not about the household — the
same argument `prefs.svelte.ts` makes about density — so it is `localStorage`
under `niu.athome.dismissed`, not a table. Muting a *suggestion*, below, is the
opposite call and is in the database, because "stop offering us this, ever" is
something you decide together.

The gesture is a new `swipe-away.ts`, and it applies the two lessons this
project has already paid for: `touch-action: pan-y` on the row (round 10.1
shipped a swipe that did nothing on a real phone without it), and a
`pointercancel` that ends the swipe where the finger last was rather than
rewinding it.

### Editing an item that is already on the list

The icon, the category and which dish wants a thing were only reachable by
holding its tile down in the picker — so the moment something reached the list
it became uneditable, exactly when you are most likely to be looking at it and
thinking *that icon is wrong*.

There is now a small pencil in the corner of the item sheet, beside the close
button. It opens the same menu the picker's long press does. Deliberately a
faint icon rather than a fourth big control: the three fields above it are what
you came here for nine times out of ten.

Removing a tile *for good* is not offered from the list, because the tile is on
the list precisely because somebody wants it.

### "Stop suggesting this"

The "you usually need…" tiles take a long press now, with the same menu the
catalogue's tiles have plus one item: **stop suggesting this**.

That is the other half of §5's "suggestions, never auto-add" — the app may say
it thinks the milk is due, and the household may say it would rather not be
told. Before this, silencing a wrong guess meant hiding the item from the
catalogue entirely, which is a much bigger thing to do to something you buy
every week.

A **mute is not a hide**, and that is the whole point of the new table. The tile
stays where it is, search still finds it, adding it is the same tap it always
was; all that stops is the app bringing it up. The way back is offered twice: an
Undo on the message, and "suggest this again" on the menu of any muted tile,
wherever it is opened from.

It is household data rather than device data, and realtime, because a
suggestion one person silenced still sitting on the other person's screen is the
two phones disagreeing about a decision that was made once.

### Two things found while building, not asked for

- **The realtime handler for the plan is debounced.** Fill the week writes
  fourteen rows in one statement and gets fourteen messages back; undebounced
  that was twenty-eight round trips and fourteen redraws for one button, on both
  phones. 250ms collapses the burst into one re-read.
- **The history window guards against its own answers arriving out of order.**
  Two arrow taps put two requests in flight and the network is under no
  obligation to answer them in order; the older answer landing last would leave
  the pattern reading a window one week out — a proposal subtly wrong and
  impossible to explain.

### The database

One table, `suggestion_mutes` — household id, catalogue item id, who and when.
Same shape and the same reasoning as `catalogue_hidden` in 0004: most of the
catalogue is a shared seed belonging to no household, so one household silencing
anchovies must not silence them for everybody. RLS in the same migration, as
always: read, insert and delete, all `is_household_member`.

Both magic buttons needed **no schema at all**. They read `meal_entries` and
`item_stats`, which have been there since rounds 10 and 7.

### How it was checked

**474 unit tests, 57 of them new** — 31 for the week pattern and its proposal,
17 for the shop proposal, 7 for the swipe geometry, and 2 more on the
suggestions strip for the mute filter. The one that earned its place is *"does
not let an earlier day steal a weekday habit"*: it failed on the first
implementation and is the reason the anchor pass exists.

Rendered in a real Chromium at **412×915** in both themes: both magic sheets,
the What's home sheet and the item sheet with its pencil. No sideways overflow
on any of them, in either theme, and no console errors.

The swipe was driven with **real CDP touch events**, not a mouse — which is the
only way to catch the `touch-action` trap that made round 10.1's swipe do
nothing. A 160px sideways drag dismisses; a 30px nudge, a 120px scroll and a
90×80 diagonal all correctly do not; and the "Out of it" button inside the row
is still tappable. Mid-swipe the row follows the finger, fades, and is clipped
by the sheet rather than widening the page.

### How to test it

**Run `supabase/migrations/0015_suggestion_mutes.sql` first**, in the Supabase
dashboard under SQL Editor. Do this before opening the app: the shopping tab
subscribes to the new table, and the list will not sync between phones until it
exists. Then reload.

1. **Shopping → look beside the search field.** There is a round wand button.
   Tap it. If Niu doesn't know enough yet it tells you what it is waiting for;
   if it does, you get **Fill the list** — things due at the top, already
   ticked, and things you usually get below, not ticked. Untick anything you
   have, tap **Add**.
2. **Meals → the row above the week** now has two buttons. **Fill the week** is
   the new one, and it wears the orange when it has something to offer. Tap it.
   You should get a week made of your own habits, with a line under each card
   saying why it is there. Untick a day you have plans for and tap **Plan**.
3. **Plan something into Thursday dinner first, then tap Fill the week.**
   Thursday dinner should not appear in the proposal at all.
4. **Meals → At home → push a row sideways.** It should follow your thumb, fade,
   and go, with an **Undo** in the message. Scroll the sheet up and down first —
   that must still scroll rather than throw rows off.
5. **Buy that thing again and finish the shop.** The row you pushed away comes
   back on its own.
6. **Shopping → hold a tile in "You usually need…".** The menu now has **Stop
   suggesting this** on it. Tap it; the tile leaves. **Undo** in the message
   puts it back, and so does holding it anywhere in the catalogue and choosing
   **Suggest this again**.
7. **Shopping → hold something already on the list.** The detail sheet has a
   small pencil beside the ✕. Tap it: change its icon, move its category, or
   file it into a dish — the same three things the picker's long press offers.

### Deliberately not done

- **Shuffling a proposal.** "Give me another week" sounds obvious and is not: it
  would either re-rank randomly, which makes two phones show two different
  weeks, or step down the ranking, which is worse the second time by
  construction. Unticking the two cards you disagree with is the same job in one
  gesture fewer.
- **A "things you have muted" screen in Settings.** The undo is offered twice at
  the moment it happens and on the tile afterwards, which is where anyone would
  look first. If a household ever mutes enough to lose track, the columns are
  there to build it from.
- **Learning shelf life.** Still §5's job, still deferred. Nothing here models
  how long anything lasts — Fill the list counts purchase rhythm, exactly as the
  strip does.
- **Filling more than one week at a time.** The button acts on the week you are
  looking at, because that is the week you are thinking about.

---

## Round 16 — The order where you shop, the week you already ate, and a tap to Maps

**Branch:** `claude/round-16-list-order-past-plans-maps`

No migration. Four things Marçal asked for in one breath: the list-order control
where you actually use it, past meals back on screen, the launch bug where
deleted things came back, and locations that open Maps.

### 1. List order, next to the shop

The shopping list's order was only changeable from Settings — four screens away
from the aisle you are standing in when you want it. It now has a button on the
shop row, at the top right of the list.

It sits **next to the shop chips** rather than on the *Still to buy* heading
(Marçal). The two belong together: the default order is `shop-order`, which is
learned per shop, so "which shop am I in" and "how is this sorted" are one
thought. It also means the control is always on screen — the heading it would
otherwise have lived on disappears the moment everything is in the trolley.

The button names the current order rather than showing a bare icon, so the row
answers the question without being tapped. Tapping opens a sheet with the four
orderings as full-width rows, a tick on the current one, and the line explaining
that shop order learns itself.

**Settings keeps its copy for now** (Marçal: *"keep it so far, we'll clean
settings later"*). Both write the same device-local preference, so they cannot
disagree. To stop them drifting in *wording*, the four labels moved into one
exported `SORT_MODES` in `prefs.svelte.ts` and both controls read it.

### 2. Earlier this week, folded

Round 10.1 cut the days already gone out of the day view, and that was right for
planning — nobody plans Monday's dinner on a Wednesday, and two screens of dead
days sat between the tab and the question you opened it to answer.

What it also cut out was looking back, which turns out to be the other half of
what a week is for: *"what did we have on Monday?"* is how you decide you don't
want it again on Thursday.

So they are back, **folded**. One row above the open days — *Earlier this week*
with a count — that unfolds them. Costs one line instead of two screens, and it
closes itself whenever the week on screen changes.

**Only days with something on them are counted.** An empty Monday is not
inspiration, and unfolding onto three blank meal slots would make the row look
broken. This is the current week only: step back a week and the day view already
shows all seven days, as it always has.

### 3. The launch bug: deleted things coming back

Marçal: *"deleted items briefly reload on launch before resolving on restart."*

**Found it, and it was in two stores, not one.** Every store follows the same
shape: a full read replaces a list wholesale, while local edits and realtime
events patch that same list in place. Those two race, and the read always wins
because it assigns last:

1. a read goes out; the server puts eight rows in an envelope
2. before it lands you delete one — locally it goes at once, and the DELETE is
   on its way to the same server
3. the envelope lands and overwrites local state with all eight rows

The row is back on screen, deleted in the database and nowhere else. Which is
exactly why it "fixed itself" on the next launch: **nothing was ever wrong with
the data**, only with which answer was believed.

It bites hardest at launch because launch is when the most reads are in the air
at once — the boot read, then the one the app fires when it comes to the
foreground — so the window in which a tap can be undone is at its widest exactly
when you first start tapping.

**The fix is a generation counter** (`freshness.ts`, tested). Anything that
changes local state without going through a read bumps it; a read takes a ticket
before it asks and checks it before it assigns. If the number moved while it was
waiting, the envelope is dropped — local state at that moment is the server's
answer *plus* everything since, which is strictly fresher.

Two details that matter:

- **One door, not a dozen bumps.** Every non-read write to the list goes through
  `setItems()` / `setEntries()`, because a `bump()` beside each of a dozen
  assignments is a thing some future round forgets, and the one it forgets is
  the one that brings this back.
- **A dropped foreground read asks again.** That read is the app's self-healing
  step — it recovers events Android threw away while the screen was off — so
  dropping it silently would trade a rare wrong row for a rare missing one. It
  re-reads the list once, and no more; the next foreground read covers the rest.

The same guard also drops a read that lands *after a sign-out*, which was the
same bug wearing a much worse hat: the previous account's list appearing for a
moment in the next one's session.

### 4. Locations open Maps

An event's location in the detail sheet is now a link with a pin beside it.
Tapping it opens Google Maps — the app itself on Android, via the documented
`google.com/maps/search/?api=1&query=…` scheme, not a web page.

A search rather than a pin, because Niu never geocodes anything: it does not
know where "the school" is, and Maps does. Coordinates typed in by hand work
anyway. A location that is **already a link** — a meeting URL somebody pasted —
opens as itself instead, since searching Maps for a URL finds nothing.
`maps.ts`, pure and tested, including that an address full of `&`, `#` and
accents survives the encoding intact.

### Deliberately not done

- **The location in the day-list rows.** It is inside the row's big
  tap-to-open button, and a link inside a button is invalid HTML that behaves
  differently on every phone. Splitting the row would give a fiddly `text-sm`
  target sitting right next to a 48px one, where a mis-tap throws you out of the
  app into Maps — against the thumb rule. Tap the event, tap the location: two
  taps, both of them big. Say if you want it in the row anyway.
- **Cleaning up Settings.** Marçal's call, next round.
- **Reading the location back from Google.** Niu still pushes one way (§9).

### How to test it

No migration this time — just reload.

1. **Shopping → look at the top right, above the list.** There is a button
   naming how the list is sorted — *Shop order* unless you have changed it. Tap
   it: four orderings, the current one ticked. Pick **Recently added** and the
   list reorders under it. The button now says *Recently added*. Settings still
   has the same control and the two agree.
2. **Meals, on any day that is not a Monday.** Above the days there is
   **Earlier this week** with a number on it. Tap it: the days already gone
   unfold, greyed, with what you actually ate. Tap it again to fold them away.
   Step to next week and back — it should be folded again.
3. **The launch bug.** Open the app fresh from the home screen and, as soon as
   the list appears, hold a tile and remove it — or tick a few things and press
   **Shopping done**. It should stay gone. Before this round that was the exact
   moment things came back. Then background the app for a minute, come back, and
   check the list still looks right.
4. **Calendar → tap an event that has a location.** The location has a pin
   beside it and is underlined. Tap it: Google Maps opens on that place. If you
   have an event with no location, add one first — the line only appears when
   there is something to open.

## Round 17 — The phone buzzes

**Branch:** `claude/round-17-push-notifications`

**Run `supabase/migrations/0016_push.sql`, then follow the round 17 section of
`docs/SUPABASE_SETUP.md`** — this is the one round with a piece that runs on a
server, and it needs four things done in the Supabase dashboard.

Round 7.1 in NIU.md's roadmap, and the round §9 named the three parts of two
rounds ago: a service worker that handles `push`, a VAPID key pair, and one
small Supabase Edge Function holding the private key. All three are here.

The reason it was worth building is the confirmation request. Round 11 shipped
the question, the dashed styling and the red number on the Calendar tab — and a
question that only arrives when the other person happens to open the app is a
question nobody answers in time.

### What buzzes, and what deliberately does not

Marçal's call this round: **two things only.**

- somebody asks you to confirm an event
- somebody answers a request you sent

Not every event the other person writes, and nothing at all from the shopping
list. Both were on the table and both were turned down, for the same reason: the
notification that trains you to ignore notifications is the one that arrives
when nothing is being asked of you. Two phones and a family calendar produce a
handful of these a week, which is a number you keep reading.

The hook is `event_confirmations`, which turns out to be exactly the right
table. A row appearing there *is* somebody being asked; that row's `answer`
filling in *is* somebody replying. One trigger function covers both, and neither
needed a new column.

### The thing to understand: it is told who, never what

The database trigger sends the Edge Function four identifiers — a kind, an event
id, who to tell, who did it. No title, no time, no names. Every word a person
reads on their lock screen is looked up by the function itself, from the
database, with the service role.

That is the security model rather than tidiness. The shared secret is what
should stop a forged call to the function, but if it ever leaked, the worst a
stranger could do is make a phone repeat something already true. They could not
put their own words on somebody's lock screen. A design where the trigger sends
the finished text would have handed them a megaphone.

The same instinct runs through `push_config`, the table holding the function's
URL and that secret: **RLS on, and no policies at all**, which denies everything
through the API. Not the app, not a signed-in member, not `anon` — the only
thing that can read it is the security-definer trigger. That is what makes it
safe for this migration to be committed to a public repo.

### Why a table for the config rather than values in the SQL

The function URL would have been fine to commit. The shared secret would not,
and CLAUDE.md rule 2 does not have a "mostly" in it. Splitting them would have
meant explaining which half was which every time; one row that Marçal pastes
into the SQL editor keeps the whole migration readable and public.

### Two phones, two rows

A Web Push subscription is an address for one browser on one device, not an
account setting. So `push_subscriptions` is keyed by endpoint, and its RLS is
stricter than anywhere else in the app: your own rows only, in all four
directions. Everywhere else Niu takes the line that a household shares
everything; a subscription is the exception, because there is no reason for one
member to read, move or delete the address of the other's phone.

Turning notifications off in Settings therefore turns them off on **that phone**
— which the card says out loud, because it is not obvious and would otherwise be
discovered the hard way.

Dead subscriptions clean themselves up. When Google answers 404 or 410 the
browser has thrown that subscription away — app uninstalled, permission revoked,
site data cleared — and the function deletes the row rather than failing forever.

### The library, and the one thing I want on record

The function uses `jsr:@negrel/webpush@0.5.0`, pinned. It is Deno-native, built
only on SubtleCrypto, and needs no Node shims, which is what makes it work
inside a Supabase Edge Function. I read its source rather than trusting a blog
post: the API here is verified, not recalled.

Its author says in the README that the crypto has not been reviewed by experts.
That is worth writing down. The consequence if it were wrong is that the push
service could read the two lines of text — the event's title and "so-and-so is
asking you to confirm" — that it is already relaying. It is not a route into the
database and not a route into the account. Judged acceptable for this, and worth
revisiting if Niu ever notifies about anything more private.

### Fail soft, at every one of five steps

Each piece degrades to silence, never to an error:

- no config row → the trigger returns without calling anything
- no function deployed → `pg_net` queues a call nobody answers, and saving the
  event succeeds regardless
- no subscriptions → the function returns "nobody subscribed"
- a push that fails → logged, and the other phones still get theirs
- permission refused → the card explains where Android keeps that setting,
  rather than showing a switch that would do nothing

Throughout, the confirmation still arrives in the app and still puts a red
number on the Calendar tab. The notification is a faster route to the same
question, never a replacement for it.

### Deliberately not done

- **Notifications for anything else.** See above. The plumbing is now there, so
  adding a trigger later is small — but each one should have to argue for
  itself.
- **A quiet-hours setting.** Nothing here fires at 3am on its own; it fires when
  the other person is awake and using the app. Android's own Do Not Disturb
  already covers the rest, and a setting nobody needs is a setting to maintain.
- **Deep-linking to the event.** Tapping a notification opens the Calendar tab,
  where an unanswered request is already pinned to the top from round 11. A
  per-event route would be more code for the same screen.
- **Offline.** Still deferred (NIU.md §9). The worker now handles `push` and
  still caches nothing, which is the same deliberate decision it was in round 1.
- **The one bit of logic without a unit test.** The function builds its two
  lines of text in Deno, where vitest cannot reach it, so it is kept to eight
  lines and no branching. The client-side key conversion — the fiddly half, and
  the half that fails silently when it is wrong — is `src/lib/push-key.ts` with
  eight tests on it.

### How to test it

**Do the four dashboard steps in `docs/SUPABASE_SETUP.md` § "Round 17" first.**
Until they are done the card in Settings simply says it is not set up.

Notifications need the **installed** app, from the home screen, on the real
site. A browser tab has no service worker to receive them, and neither does the
dev server.

1. **Settings → Notifications.** It explains what will buzz, in two sentences.
   Tap **Turn on notifications** and say yes to Android. The card grows a green
   **On** pill. Do the same on her phone.
2. **Close Niu completely** on her phone. Not backgrounded — swiped away.
3. **On your phone: Calendar → + Event.** Title, a time, and turn on **Ask her
   to confirm**. Save it.
4. **Her phone should buzz within a few seconds**, with the event's title on the
   top line and "Thu 3 Sep · 18:00 · Marçal is asking you to confirm" under it.
5. **Tap the notification.** Niu opens on the Calendar tab with the question
   pinned at the top. Tap **Yes**.
6. **Your phone buzzes**, saying she said yes. Your event stops being dashed.
7. **Move the event's time and save.** The answers clear, she is asked again,
   and her phone buzzes again — a yes to 18:00 is not a yes to 20:00.
8. **Turn it off on one phone** in Settings. Repeat step 3: that phone stays
   quiet, the other one still works.

If nothing arrives, the first thing to check is **Verify JWT off** on the
function. It is the one setting whose failure looks exactly like everything
working.

## Round 17.1 — Yes / Can't, no app required

**Same branch as round 17**, extended in place rather than a new one — this is
a follow-up question about round 17, not a fresh piece of work.

**Redeploy `niu-push` and add a fourth secret, `NIU_ACTION_SECRET`.** See the
round 17.1 section of `docs/SUPABASE_SETUP.md`.

Marçal, straight after testing round 17 working: "Can the notification include
a Yes/No answer straight so there's no need to open the app to answer?"

### What changed

The confirmation notification now carries two buttons, **Yes** and **Can't**.
Tapping one answers immediately — no window opens, no app is brought forward.
A second, small notification replaces it a moment later confirming what was
sent, so the tap has visible proof of working.

### The interesting part: proving who you are without a login

Writing an answer to `event_confirmations` normally goes through Row Level
Security, which checks who is signed in. A notification button has nobody
signed in — the entire idea is answering *without* opening the app, so there
is no session to check.

The function signs the proof into the notification instead, when it sends it:
which event, which person, valid for a day. The service worker doesn't read
that token or understand it — it only ever hands it back unchanged to a new
`/confirm` route on the same function, which checks the signature and, if it
holds up, makes the write itself with the service role. Possessing a valid
token *is* the authorisation; nothing else is asked.

A day's validity is deliberate: long enough that a question asked over
breakfast is still answerable from the notification shade that evening, short
enough that a screenshot of an old notification is not a standing invitation
to answer for somebody. Even a token that verifies is checked once more
against the database — a confirmation row still has to be sitting there
waiting — so a token that outlived an "unask", or an event since deleted, does
nothing.

Two secrets exist now for a reason: `NIU_PUSH_SECRET` proves a call came from
Postgres, `NIU_ACTION_SECRET` proves a button tap came from a genuine
invitation to answer. Different secrets for different proofs, so that a leak
of one can't forge the other.

### The other half: not lying about what a button can do

The background answer goes over the network, same as anything else here, and
it can fail — no signal, an expired token, the function briefly down. On any
failure the service worker falls back to opening the app to the pinned
question, rather than leaving a tap that silently did nothing. A person who
taps Yes either sees it worked, or sees the app open so they can still answer
— never a tap into the void.

The same instinct decides what happens with no `NIU_ACTION_SECRET` set at
all: the function just sends the notification without buttons, and tapping it
opens the app exactly as round 17 shipped. The feature degrades to the
version underneath it rather than to a broken one.

### Deliberately not done

- **Buttons on the "somebody answered" notification.** There is nothing to
  answer there — it is already the answer. Adding buttons that do nothing
  would be worse than none.
- **A "why" reason attached to Can't.** Google Calendar and most apps stop at
  yes/no; a text field on a notification is not a thing Android supports
  without opening a window anyway, which is the exact case this round exists
  to avoid.

### How to test it

**Redeploy `niu-push` and add `NIU_ACTION_SECRET`** per `docs/SUPABASE_SETUP.md`
first — the old deployed version doesn't have the buttons.

1. On your phone: **Calendar → + Event → Ask her to confirm → Save.**
2. Her phone buzzes with the notification now showing **Yes** and **Can't**
   underneath it.
3. **Tap Yes directly on the notification** — don't open the app.
4. It's replaced within a second by a small confirmation: "You said Yes ·
   Thu 3 Sep · 18:00". The app was never opened.
5. **Your phone buzzes** saying she said yes, same as round 17.
6. Open the event on her phone and check it shows as confirmed — the database
   agrees with what the notification said.

## Round 17.2 — Fix: the buttons didn't answer, and the badge was a blank blob

**Same branch, testing round 17.1 on a real phone.** Marçal: "the notification
has YES or Can't but tapping yes or can't doesn't take effect, it simply opens
the app," and separately, "there's a small white bubble on the left, and also
on the top of the phone" where Niu's icon should be.

**Redeploy `niu-push` once more** — no new secret this time. See the fix note
under Round 17.1 in `docs/SUPABASE_SETUP.md`.

### Bug 1: CORS

`/confirm` is called by a phone's browser, not by Postgres — the first route
in this function to ever be called from one. A browser refuses a cross-origin
request unless the server explicitly permits it (CORS), and Supabase doesn't
add that permission on its own. Every tap of Yes or Can't was failing before
the request even left the phone — a plain network error, indistinguishable
from having no signal — which tripped the exact fallback built for that case:
open the app instead of leaving the tap looking like nothing happened. The
fallback was doing its job; the job just shouldn't have been needed every
time.

Fixed by answering the browser's preflight check and echoing an
`Access-Control-Allow-Origin` header back on every response from `/confirm`,
restricted to Niu's own two origins — the same `https://marxal.github.io` and
`http://localhost:5173` already listed as "Authorized JavaScript origins" for
Google Calendar, for the identical reason. The trigger route stays exactly as
it was; a server calling a server was never subject to this in the first
place.

### Bug 2: the icon

Every existing app icon (`icon-192.png` and the rest) is a fully opaque,
full-colour image — correct for the home screen, where a launcher needs a
solid background to safely crop it into a circle or squircle. A notification
badge on Android draws from the opposite property: it reads only the image's
*transparency* and paints whatever is opaque as a plain white shape. Handed a
fully opaque square, there is nothing to trace — hence the blob.

`scripts/generate-icons.mjs` now also writes `public/icons/badge-96.png`: a
mostly-transparent 96×96 PNG containing just the nest-and-egg glyph, the same
mark `favicon.svg` already used before the photographic wordmark arrived (see
that script's own header) — a silhouette is exactly what a simple line mark is
for, and exactly what a photographic render is not. `public/sw.js` points both
`badge` fields at it. The four existing icons are regenerated byte-identical
by the same script run; nothing about the home-screen icon changes.

### How to test it

1. **Redeploy `niu-push`** with the current code.
2. Push this branch to `main` so the new service worker and badge ship —
   Yes/Can't and the icon are both client-side, unlike the function.
3. **Fully close Niu** on the phone that will receive the notification —
   swiped away — then reopen it once, so the new service worker takes over.
4. Repeat the round 17.1 test: ask to confirm, tap **Yes** straight on the
   notification. It should now genuinely answer — replaced by "You said Yes",
   the app never opening — and Niu's mark, not a blank circle, should be the
   small icon both in the status bar and on the notification itself.

## Round 17.3 — The colour goes over too, and the Sync tap is rarer

**Same branch**, two small answers to questions Marçal asked about the
existing Google Calendar push: "does deletion sync the other way round? does
the colour carry over? why is there a Sync button at all?"

Deletion is answered by what already exists rather than a change: sync is
one-way, Niu → Google, on purpose (§4.3) — editing or deleting an event
straight in Google Calendar is not seen, and the next push from Niu will
recreate or overwrite it. That is unchanged by this round.

### What changed

**1. An event's colour now reaches Google.** Google Calendar events don't
take an arbitrary colour — only one of its own fixed set of eleven, numbered
1–11 (`colorId`), the same eleven Google's own event colour picker offers.
`google-event.ts` maps each of Niu's six on-offer colours to the closest
distinct one of those eleven (clay→Tangerine, amber→Banana, moss→Basil,
sky→Peacock, plum→Grape, rose→Flamingo) and sends it with every push. It's a
matching exercise, not a true conversion — Google's palette isn't Niu's — but
an event now reads the same colour family on both calendars instead of
whatever the "Niu" calendar's own default happens to be.

**2. A quiet sync now also fires on opening the app, and on returning to it**
(`watchAutoSync` in `google-sync.svelte.ts`), on top of the existing
after-every-edit one. In practice this means the ordinary case — open Niu,
it's already caught up by the time you look at the calendar — needs no tap at
all. The Sync button and its count still exist, and still matter: any of
these quiet attempts only does something while this device's Google token is
still live, which lasts about an hour after the last time it was asked for
(see the long note in `google.svelte.ts` on why a real background job isn't
this round's answer). Open the app the next morning, before that hour, and
there's nothing to piggyback on — the pill and the tap are still there for
exactly that case.

### How to test it

1. Pull this branch, connect Google Calendar in Settings if not already
   connected, and add or edit an event with a colour on it.
2. **Sync it**, then check Google Calendar (the "Niu" calendar): the event
   should show a colour close to the one you picked, not Google's default.
3. Edit another event, wait a few seconds without touching Sync, then
   **background the app and reopen it** (or switch tabs and back). Check
   Google Calendar again — the edit should already be there without having
   tapped Sync, as long as it's within about an hour of the last time you
   connected.
4. Leave the app closed for longer than that (or just trust the code) — the
   Sync pill with a count is still exactly where it was for the case that
   needs a real tap.

## Round 17.4 — The Yes/Can't buttons come back out

**Same branch.** Marçal, after testing round 17.1/17.2 for real: tapping
**Yes** on the notification reliably recorded **Can't** — both buttons, in
fact, landed on Can't. Bisected together: a temporary log on the confirm route
showed the raw payload the phone sent already said `"answer":"no"` for a Yes
tap, on a single freshly created event with nothing else queued — so the
phone's own browser was misreporting which button was pressed, before any
code in this repo had a chance to be wrong. That's a platform bug on his
device, not something a server-side fix can reach.

A confirmation is exactly the kind of thing where a silently wrong answer is
worse than an inconvenient one — "he can't make it" landing in the calendar
when he actually said yes is a worse failure than an extra tap ever could be.
So the buttons are gone rather than shipped-but-untrusted.

### What changed

- `public/sw.js`: a push notification is a plain notification again. Tapping
  it — anywhere on it, there is no separate button to tell apart — opens the
  app on the calendar screen.
- That was already enough: the calendar's **"waiting on you"** card (round 11)
  sits above the grid whatever day is showing, with its own Yes/Can't buttons,
  answered through a real logged-in session rather than a signed token. That
  card is now the only place Yes/Can't lives.
- `supabase/functions/niu-push/index.ts`: the whole `/confirm` route, the
  token signing and verifying, and the `NIU_ACTION_SECRET` secret are gone
  with it — there is no longer anything for them to authorise.
- `docs/SUPABASE_SETUP.md` has a new section on redeploying and removing the
  now-unused secret.

### Deliberately not chased further

Not trying to find *why* the phone reported the wrong button — that is
somewhere between Android, Chrome, and this specific device, well outside
anything `src/` or the Edge Function controls, and not worth more of a
zero-budget project's time chasing a platform bug when the fallback (open the
app, answer there) already works. If a future Chrome update fixes whatever
this was, the two-tap version buried in `git log` is still there to bring
back.

### How to test it

**Redeploy `niu-push`** with the current `index.ts`, and remove the
`NIU_ACTION_SECRET` secret in the Supabase dashboard (harmless to leave, but
nothing reads it any more). Push this branch to `main`, then **fully close
Niu on the phone** — swiped away — and reopen it once, so the new service
worker without the button code takes over.

1. Ask to confirm an event.
2. The other phone buzzes with a plain notification — no Yes/Can't on it now.
3. Tap it. The app opens on the calendar, and the event is sitting in the
   **"waiting on you"** card above the grid.
4. Tap **Yes** there. It should record correctly this time — check the event
   shows as confirmed, and that the asking phone gets its own "they said yes"
   notification a moment later, same as round 17.

## Round 18 — Sync bookkeeping stops growing forever

**Branch:** `claude/round-17-push-notifications`. Follows a free-tier capacity
analysis: a settled household's data barely dents Supabase's 500 MB limit, but
two tables tied to Google Calendar sync — `event_sync` and
`event_tombstones` — had no cleanup at all, so they grew by roughly one row
per member per calendar edit, forever. That was the one finding worth acting
on now; two others from the same analysis (a row cap on the catalogue query,
pruning old `meal_entries`) turned out on closer inspection not to be real
problems for this app at its current scale, and were left alone.

### What changed

- `src/lib/google-sync.svelte.ts`: `recordRemoved` now **deletes** its
  `event_sync` row the moment a member's phone has told Google to remove an
  event, instead of just stamping `removed_at` on it and keeping it forever.
  `syncPlan()` already treated a missing row exactly like a removed one, so
  this changes nothing about how sync behaves — it just stops leaving a row
  behind once its job is done.
- The same file now calls a new `cleanup_event_tombstones()` function after
  every sync. A tombstone (the record that lets a phone which hasn't synced
  in a while learn an event was deleted) is only safe to remove once *every*
  household member has caught up — a cross-member check that `event_sync`'s
  own privacy rule ("another member's sync state is none of your business")
  won't let a client make directly. The function runs with elevated
  privilege to do that one check, same pattern as `record_shop()`, and never
  exposes another member's row to anyone.
- `supabase/migrations/0017_sync_cleanup.sql`: adds that function, plus a
  one-off sweep of any `event_sync` rows the old stamp-not-delete behaviour
  already left behind.

### How to test it

1. **Run `0017_sync_cleanup.sql` once** in the Supabase dashboard's SQL
   Editor (safe to re-run).
2. Nothing changes visibly in the app — the calendar and the Sync pill work
   exactly as before. To confirm the cleanup itself: delete a calendar event
   that's already been pushed to Google, wait for the Sync pill to clear (or
   tap it), then in the Supabase Table Editor check that the matching
   `event_sync` row for your account is gone rather than sitting there with
   `removed_at` set.

## Round 19 — More icons: general-purpose emoji, and a bigger face row

**Branch:** `claude/round-17-push-notifications`. A study round: the icon
picker's line drawings, emoji and OpenMoji "inked" pictures were all
grocery-shaped by design — every one exists because a catalogue item uses
it — which meant the search field in that picker could only ever find a
grocery. Typing "party" or "sunny" for a dish's icon found nothing, even
though nothing about the *drawing* stopped it working there.

### What changed

- `src/lib/icon-extra.ts` — a new, independent list of 47 general-purpose
  emoji (celebration, weather, activities, tools, work) with their own search
  keywords, deliberately kept separate from `catalogue-seed.ts` so none of
  them can accidentally turn up as a shopping list item.
- `scripts/fetch-openmoji.mjs` now reads emoji out of both that file and the
  seed catalogue, so the Emoji and Inked tabs in the icon picker carry all
  144 drawings (97 grocery + 47 general-purpose) — up from 97.
  `src/lib/icon-search.ts` indexes the new file's keywords the same way it
  already indexed the catalogue's, so searching "gift", "football" or
  "birthday" now turns up a result on any item or dish, not just groceries.
- `src/components/PersonSheet.svelte` — the fixed row of face emoji for a
  person's avatar grew from 12 to 20 (added 🐶 🐱 🐢 🦄 🌻 🎸 🚀 🔥), same
  "reads as a person, not as fruit" spirit as the original set.
- `docs/OPENMOJI.md` updated with the new counts and the second source.

### What it looks like

No screen changed shape. The icon picker (long-press an item or open a
dish's icon) now shows more pictures in its Emoji/Inked grids, and its search
field answers to more words. The person-editing sheet shows eight more faces
to choose from.

### How to test it

1. **Shopping list or a dish:** long-press a tile (or open a dish and tap its
   icon) to open the picker, switch to the Emoji or Inked tab and scroll —
   more pictures than before, things like 🎉🎁⚽🔧🚗 mixed in with the food.
2. Type "party", "gift", "football" or "birthday" into the search field —
   each should now return a match, where before typing anything non-food
   returned nothing.
3. **A person:** Settings → tap a household member → the face row under
   their name now has 20 options instead of 12, including a dog, cat,
   turtle, unicorn, sunflower, guitar, rocket and flame.

## Round 20 — Picking a start time keeps the end time honest

**Branch:** `claude/round-17-push-notifications`. Picking a start time in the
event sheet left the end time wherever it already was, so changing an
evening's start from 12:00 to 20:00 quietly left an end still sitting at
13:00 — before the new start. Nothing stopped Save; `cleanDraft` just turned
it into an open-ended event with no end time at all, silently.

### What changed

- `src/lib/dates.ts` — a new `addMinutesToTime(time, minutes)` helper: a
  `HH:MM` shifted by some minutes, wrapping at midnight, saying how many
  midnights (`days`) it crossed.
- `src/components/EventSheet.svelte` — picking a start time now moves the end
  time to exactly one hour later. If that shift crosses midnight on what was
  a single-day event, the end date rolls forward a day with it, so a start
  picked at 23:30 still produces a sensible 23:30–00:30 rather than tripping
  the check below.
- The same file now refuses to save — button disabled, a red line under the
  time fields — if a hand-edited end time still lands at or before the start
  on the same day. Before, this saved silently and `cleanDraft` dropped the
  end time without telling anyone.
- `src/lib/strings.ts` — the new error line, `timeOrderError`.

### What it looks like

Add or edit a timed event and tap the start-time field: the end time jumps
to an hour later automatically. If you then drag the end time back before
the start by hand, the field row gets a red line — "The end time has to be
after the start time." — and Save is greyed out until it's fixed.

### How to test it

1. **Calendar → +Event**, tap the start time and set it to something like
   20:00. The end time field should update to 21:00 on its own, no extra tap.
2. Now open **More** isn't needed — tap the end-time field directly and set
   it to something before 20:00 (e.g. 19:00). Save should grey out and a red
   line should appear under the time fields.
3. Set the end time back to after the start — the red line disappears and
   Save works again.

## Round 20.1 — A push reminder on an event, and the sheet reordered

**Branch:** `claude/round-17-push-notifications`. Round 17 shipped push for
exactly two things — a confirmation request and its answer — and CLAUDE.md
named adding a third trigger as the thing to ask about first. Marçal asked:
an event or reminder can now arm a push nudge, three offsets to choose from,
and it always fires — there's no separate switch on top of it.

### What changed

- **`src/lib/dates.ts`** — a new `localInstant(day, time, minutesBefore)`:
  turns a day and a wall-clock time into the real instant they name on this
  device, minus a number of minutes. Everywhere else in the app a day stays a
  day (see the file's own header on why) — this is the one place that has to
  turn one into a moment, because `pg_cron` compares against a real clock.
- **`src/lib/calendar.ts`** — a `ReminderOffset` type (`'on_time' | '15_before'
  | 'day_before'`), `remindOffset` on `CalendarEvent`, `remind` on
  `EventDraft`, and `remindInstant(draft)` which computes the ISO instant to
  arm, or `null` for no reminder. An untimed event defaults to 9am, same
  reasoning as pensar's own due reminders.
- **`src/lib/calendar.svelte.ts`** — `remind_offset` read and written
  alongside the existing columns; `remind_at` recomputed on every save via
  `remindInstant`, so the cron below only ever re-arms when it actually moved.
- **`supabase/migrations/20260902150000_event_reminders.sql`** — three new
  columns on `events` (`remind_offset`, `remind_at`, `reminder_fired_for`),
  and a `pg_cron` job every five minutes that calls the same Edge Function
  round 17 already set up, this time addressed to a whole household's
  subscriptions rather than one recipient. Mirrored into `pensar`'s own
  migrations folder per CLAUDE.md — the two apps share one migration history.
- **`supabase/functions/niu-push/index.ts`** — a third `kind`, `'remind'`:
  reads the event and every push subscription for its household (not just
  one person — "for the connected users"), and sends "Thu 3 Sep · 18:00 ·
  Reminder" to all of them. Needs a redeploy: `supabase functions deploy
  niu-push --no-verify-jwt`.
- **`src/components/EventSheet.svelte`** — a new row of three small round
  chips (On time / 15 min before / The day before) under **Ask to confirm**.
  Tapping one arms it; tapping the same one again turns it off — there's no
  separate switch, picking an offset *is* the instruction. The sheet's order
  is now: title, when, **Ask [name] to confirm**, **Remind**, **Who goes**,
  **Colour**, then More. A reminder already armed shows as a line in the
  read-only detail view too.
- **`src/lib/strings.ts`** — `remindLabel`, `remindNames`, `remindHint`,
  `remindSet`.

One design call worth flagging: "in a circle or small bow" was read as a
small row of round chips, matching the repeat/colour rows already in the
sheet — say if you pictured something more literal (icon-only round buttons,
say) and it should look different.

### What it looks like

Opening an event or reminder now shows, right after the confirm-to-ask
switch, a **Remind** row with three small pill buttons. None are on by
default. Tapping one turns it on (and turns off any other); tapping it again
turns it off. A hint appears underneath while one is on: "Buzzes everyone's
phone, whether the app is open or not."

### Before this works on a phone

Same as round 17's own rollout — three things Marçal has to do once, from a
real terminal (not Claude Code's sandboxed shell):

1. `supabase db push` — writes the new columns, the cron job and the pg_cron
   extension.
2. `supabase functions deploy niu-push --no-verify-jwt` — redeploys the Edge
   Function with the new `'remind'` branch. No new secrets: it reuses round
   17's `NIU_VAPID_KEYS`, `NIU_PUSH_SECRET`, `NIU_CONTACT_EMAIL` and the
   existing `push_config` row.
3. Nothing else — `push_subscriptions` and `push_config` already exist from
   round 17. If confirmation pushes already work on a phone, reminders will
   too the moment the migration and the function are both live.

### How to test it

1. **Calendar → an event → New (or edit one) → tap "15 min before"** in the
   new Remind row. It should light up; tapping it again should turn it back
   off — try both before saving.
2. Set an event's start time to a few minutes from now, arm **On time**, and
   Save. Around that time (cron polls every 5 minutes, so allow a little
   slack) the phone should buzz with the event's title and "Reminder" in the
   body — even with the app closed.
3. Tap that notification — it should open the app, same as round 17's
   confirmation pushes.
4. Reopen the event: the Remind row should still show the offset you picked,
   and the read-only view (tap Close instead of Edit) should show a
   "Reminder: On time" line.

## Round 20.2 — Untangling two things both called "reminder"

**Branch:** `claude/round-17-push-notifications`. Round 20.1 gave the app two
different features called "reminder" in the UI at once — the kind of item
you add from the calendar's second button (a day and a thing to do, no time
required), and the new push nudge on an event. Marçal's fix: rename the
first one **Task**, so "reminder" only ever means the push nudge from here
on. He also asked for the confirm switch to look like the rest of the group
instead of standing out as the one field with a different control, and for
both explanations to say less.

### What changed

- **`src/lib/strings.ts`** — the item kind is "Task" everywhere it showed as
  "Reminder": the calendar's add button, the sheet's heading, the empty-state
  blurb, and the hint under an all-day one. Nothing about the data changed —
  `kind: 'reminder'` is still the column value, same as `kind: 'event'`; only
  the word shown for it did.
- **`src/screens/CalendarScreen.svelte`** — the add-task button's icon
  changed from ⏰ to ✅, since the alarm clock now reads as the push reminder
  instead.
- **`src/components/EventSheet.svelte`** —
  - **Set up a reminder** (renamed from "Remind") now comes **first** in the
    group, before Ask to confirm: deciding whether something needs a nudge
    comes before deciding whether it needs agreeing on.
  - **Ask to confirm** is no longer a switch. It's now a chip, in the same
    row style as Remind and Who goes: a label saying what the field is for,
    one button below naming who it goes to (their name, or "Everyone").
    Tapping it toggles the same as before.
  - The armed-reminder explanation now says who it actually notifies —
    "You'll get notified" alone, "You and Marta will get notified" with one
    other account, or "Everyone will get notified" with more than one —
    rather than round 20.1's generic sentence.
- **`src/lib/strings.ts`** — `askHint` shortened from "It goes to the top of
  their calendar with Yes / Can't on it." to "They get a Yes / Can't to
  answer."; `askOne`/`askEveryone` retired in favour of the chip just showing
  the name, with `askLabel` ('Ask to confirm') and `askChipEveryone`
  ('Everyone') taking their place.

### What it looks like

The calendar's second button now reads **✅ Task** instead of ⏰ Reminder.
Opening an event now shows, in order: title, when, **Set up a reminder**
(three round chips), **Ask to confirm** (one chip with the other person's
name, or "Everyone"), **Who goes**, **Colour**. Arming a reminder shows a
one-line explanation of who gets buzzed; tapping the confirm chip shows a
shorter one ("They get a Yes / Can't to answer.") underneath.

### How to test it

1. **Calendar screen** — the second button at the bottom now says **Task**
   with a ✅, not **Reminder** with an ⏰. Tap it: the sheet still opens the
   same day-only form as before, just relabelled — heading says "New task".
2. **Calendar → an event → New (or edit one).** The first field under the
   time picker should now be **Set up a reminder**, with Ask to confirm
   right below it as a single tappable chip with your partner's name on it
   (or "Everyone" if there's more than one other account).
3. Tap the Ask to confirm chip — it should highlight and show "They get a
   Yes / Can't to answer." underneath. Tap it again — both disappear.
4. Arm any reminder offset — the line underneath should say "You and
   [name] will get notified." (or "Everyone will get notified" with a bigger
   household).

## Round 21 — Settings, step one: People and Install

**Branch:** `claude/round-17-push-notifications`. Marçal wants Settings
reorganised end to end — People clearer, Notifications tidier, Appearance
grouped properly, a compact per-app layout (Shopping / Meals / Calendar), and
a new feature to reorder or turn off tabs entirely. That's several rounds of
work, so this one is step one: the two self-contained, low-risk pieces —
People's copy and layout, and hiding the Install card once it's pointless.
The rest stays a backlog for the next rounds.

### What changed

- **`src/components/HouseholdCard.svelte`** — the two always-open "Someone
  without a phone" / "Someone with a phone" blocks are now one "Add someone"
  block behind a two-way toggle (same segmented-control look as Settings),
  showing only the form for whichever you picked. "Join a household" — a
  once-ever action, not a way of adding someone — now stays collapsed behind
  a quiet "Have a code for a different household?" link until tapped, instead
  of always showing its input and warning text.
- **`src/lib/strings.ts`** — `addBody` and `inviteBody` shortened; `addTitle`
  is now the shared "Add someone" heading; `inviteTitle` retired (no longer a
  separate heading); new `addModePhone` and `joinToggle` strings. Also
  dropped `installedBody` (see below), and bumped the version string, which
  had been stuck at "round 11.3" since round 11.3 — nobody had touched it in
  ten rounds.
- **`src/screens/SettingsScreen.svelte`** — the Install card now disappears
  entirely once `install.installed` is true, instead of staying on screen to
  announce "you've already got it installed." The phone's own home screen
  already proves that; the card was just a scroll nobody needed.

### What it looks like

Settings → your household card now shows one "Add someone" block with a
**Has a phone / No phone** toggle above a single form, and a quiet "Have a
code for a different household?" link where the always-open Join block used
to be. Below, the Install card is simply gone once Niu is already installed
— nothing appears in its place.

### How to test it

1. **Settings**, signed in. Under "Who lives here," you should see one
   **Add someone** block with two buttons, **Has a phone** and **No phone**.
   Tap between them — the form below should switch between the invite code
   and the name field, not show both at once.
2. Tap **No phone**, add a name, confirm it drops you into that person's
   sheet as before.
3. Tap **Has a phone**, tap **Show the code** — the six-character code
   should appear, same as before.
4. Below that, you should see a small **Have a code for a different
   household?** link instead of an always-open join form. Tap it — the join
   form (input, Join button, the "this leaves your current household"
   warning) should appear.
5. If Niu is already installed on your phone (it should be, by now): scroll
   Settings — there should be **no** "Install Niu" card at all, not even one
   saying it's already installed. If you test this in a desktop browser tab
   where it isn't installed, the card should still appear with its Install
   button as before.

## Round 22 — Two search-field fixes

**Branch:** `claude/round-17-push-notifications`. Two small annoyances
Marçal hit while adding products on the shopping list.

### What changed

- **`src/screens/ShoppingScreen.svelte`** — the bottom nav now hides as soon
  as the search field is *focused*, not only once something is typed into
  it. Before, tapping the field opened the keyboard while the nav was still
  there, so it rode up and sat on top of the keyboard for a moment before
  disappearing on the first keystroke. Tracked with a new `fieldFocused`
  state, `onfocus`/`onblur` on the input, feeding the same `setNavHidden`
  call the query already drove.
- Tapping a search result to add it now clears the field afterwards
  (`handleAddFromSearch`), the same way submitting a brand-new word already
  did. Before, the name of the item you just added sat in the field and had
  to be cleared by hand before typing the next one.
- That tap used to also blur the field — tapping any button steals focus by
  default — which closed the keyboard right after adding, so the field
  cleared but you had to tap it again to keep going. The results panel now
  calls `preventDefault()` on `mousedown` before it reaches a tile's button,
  which blocks the browser's default focus-shift without blocking the tap
  itself. Field stays focused, keyboard stays up, cleared and ready for the
  next product in one motion.

### How to test it

1. **Shopping tab**, tap the search field. The bottom nav should disappear
   the moment the keyboard opens — before you've typed anything.
2. Type a product name, tap one of the results to add it to the list. The
   field should go blank right away, keyboard still up, ready to type the
   next product straight away — no re-tapping the field, no clearing it
   yourself.

## Round 23 — The shopping list, made fast to type into

**Branch:** `claude/shopping-ui-ux-overhaul-54df78`, built on top of round 22 (which
was pushed but not yet in `main`, so merging this brings both). Marçal asked for the
shopping area to feel like a top app: easy to search, easy to type into. No
database change.

### What was wrong

- Pressing Enter on "milk" did nothing, and on "mil" it created a word called "mil".
- Matches came in aisle order, so "tea" showed beef s*tea*k above tea.
- One typo, or a Catalan, Spanish or Swedish word, found nothing.
- Something already on the list was left out of the results, so searching for it
  said "Nothing matches".
- Adding waited for the server, though the comments said it didn't.

### What changed

- **`src/lib/search.ts`** (new, tested) — ranks matches, forgives typos, reads
  amounts, and decides what goes first. One rule: **Enter adds the first tile.** A
  half-typed word is finished for you; a general word like "chicken" is offered as
  itself rather than turned into chicken breast, unless you buy that already.
- **`src/lib/search-words.ts`** (new) — the Catalan, Spanish, Swedish and American
  words for over 300 items. Plain text, safe to add to.
- **`src/components/SearchDock.svelte`** (new, out of ShoppingScreen) — the field and
  its results. Quick picks above the keyboard before you type; a clear button; a
  comma acts as Enter; a pasted message is split into items.
- **`src/components/AddedBar.svelte`** (new) — "Milk added − 1 + Undo", five seconds.
- **`src/lib/shopping.svelte.ts`** — adding is instant now. Ticking or editing
  something before its save has landed waits for it, so nothing is lost. If a save
  fails, the word goes back in the field.
- **`src/screens/ShoppingScreen.svelte`** — a progress line while shopping, category
  headings when sorted by category, placeholders instead of a false "nothing on the
  list" while loading, a Try again button, and a short buzz on add and tick.
- **`src/components/ItemTile.svelte`** — small hints under search results, and the
  tail of a "g" is no longer cut off.

### Deliberately not done

- The search boxes inside a dish and in the meal planner still use the old matching.
  They could take the new one, but that is the Meals tab and its own round.
- Tile names stay in English (NIU.md §11, question 5 is still open).

### How to test it

1. **Shopping tab**, tap the field. Quick picks appear above the keyboard; tap one
   and the keyboard stays up.
2. Type `mil`, press Enter. Milk is added, the field clears, the keyboard stays.
   Tap **+** on the bar to make it two.
3. Type `2 potatis`, then `brocoli`, then `llet`. Each finds the right tile.
4. Type `eggs, butter, ` — each goes on the list at its comma.
5. Copy a list with several lines from a message and paste it into the field.
6. Add something, then tap **Undo**.
7. Tap the order button, choose **By category**: the list gets headings.

## Round 24 — The calendar, rebuilt around using it

**Branch:** `claude/calendar-ux-ui-overhaul-c45446`. Marçal asked for the calendar to
be more practical, intuitive and pleasant: how it looks, how things are added, how
they are shared. No database change, no new notification, no new dependency.

### What was wrong

- **A bug that damaged data.** Editing one of a series and choosing "all" moved every
  one of them onto the same day. Even a rename did it. Fixed, with a test. A series
  already hit by it stays on one day: remove it and add it again.
- Changing only the reminder on a series saved it on one and not the rest.
- If a save failed, the sheet had already closed and what you wrote was gone. Tapping
  outside it, or going back, also threw it away without a word.
- "Today" went stale if the app was left open overnight.
- Days in quiet weeks were 28px tall, too small for a thumb.
- The form did not fit on the screen, and every card repeated its date.

### What changed

- **Type it as you would say it.** "Dinner with Anna friday 18:30" fills in the day,
  the time and the person. English, Catalan, Spanish and Swedish.
  (`quick-add.ts`, `draft-edit.ts`, both tested)
- **One Add button**, with Event / Task inside. The rare options are a row of
  buttons that show their value. Typing the name of something you have had before
  offers the same again.
- **Month, Week and List.** List is everything ahead, with a search. The app opens on
  the view you last used. Tap the month's name to jump to any month.
- **Month:** every day is a full thumb tall, weekends are tinted, past days quieter,
  and "Coming up" always follows the day.
- **Cards:** time in its own column, "Now" on what is happening, faded when over.
- **Clashes** are mentioned in the sheet and on a question you have been asked.
- **Share** and **Copy** on every event. Copy lands a week later.
- **Undo** on removing. A series, or an event with answers, has none.
- **Back** closes the sheet and asks first if you had written something.
- After saving, the calendar goes to the day the event landed on.

`EventSheet.svelte` was 1,300 lines and is now six smaller files.

### Earlier decisions this changes

- The date is no longer on a card whose heading already says it (round 13).
- One Add button instead of Event and Task side by side.
- Removing a single event no longer asks "Remove this?"; it offers Undo.

### Worth knowing

- The "add to your calendar" link in a shared event is a Google address that is
  widely used but not officially documented. If it ever stops, the text still works.
- Undo writes the event back as a new one, so Google sees one removed and one added.
- Tested against made-up data at 412×915, light and dark. Not tested on a real phone:
  Android's own share menu, the keyboard, the back gesture, and live updates.

### How to test it

1. **Calendar → Add.** Type `Dinner friday 18:30`. The line under it says what it
   understood. Tap **Add**: the calendar goes to Friday.
2. Tap that dinner, then **Share**, and send it to yourself. Tap the link in it.
3. Tap it again, **Remove**, then **Undo**.
4. Add `Test tomorrow every week`, open it, **Edit**, rename it, save, **All 10**.
   Swipe through the months: each stays on its own week. Then remove all ten.
5. Tap **Add**, write something, and swipe back. It asks before throwing it away.
6. **List**, and search for a name or a place.
7. Tap the month's name and jump to next summer. **Today** brings you back.
8. Hold a day in the month: the form opens on that day.

## Round 25 — Google's 3D icons

**Branch:** `claude/ecstatic-bell-9483ed`. Marçal asked whether Google's icons, the ones
in Bito Mini, are more complete than ours. They aren't: like OpenMoji they are emoji, and
there is no emoji for yoghurt, flour or shampoo. But they look good, so they are here as
a fourth style. No database change.

### What changed

- **Settings → Appearance → Icons** offers Lines / Emoji / Inked / **3D**. Lines is still the default.
- **Change icon** has a 3D tab, and its search shows 3D matches too. A 3D picture picked
  for one item stays 3D whatever the style, like the others.
- **144 pictures** in `public/noto/`, the same list as Inked. 737 kB in total, none of it
  in the JavaScript, and each loads only when it scrolls into view.
- **`scripts/fetch-noto.mjs`** (new) downloads them. **`scripts/emoji-sources.mjs`** (new)
  is the list of emoji it shares with the OpenMoji script.
- Licence: free, also if Niu is ever sold. Details in `docs/NOTO.md`.

### Worth knowing

- 3D covers the 212 products (of 569) that have an emoji. The other 357 keep their line
  drawing, exactly as in Emoji and Inked. More line drawings is what would fix that.
- The style is per phone, but an icon picked for one item is shared. A phone still on the
  old version shows a letter for a 3D pick until the app is reloaded.

### How to test it

1. Close Niu fully and open it again.
2. **Settings → Appearance → Icons → 3D.**
3. **Shopping:** apples, eggs and cheese are 3D; yoghurt and flour are still lines.
4. Long-press a tile → **Change icon** → **3D** → pick one. It changes on the tile.
5. In the same sheet, type `cheese`. Four sections: Lines, Emoji, Inked, 3D.
6. **Settings → Appearance → Icons → Lines.** The icon you picked in step 4 stays 3D.

## Round 26 — Settings rebuilt, and a menu you arrange yourself

**Branch:** `claude/preferences-ui-reorganization-36d1be`. Finishes the backlog round 21
left: Settings reorganised, and tabs that can be reordered or switched off. No database
change.

### What changed

- **Settings is one short page** instead of a long scroll: Your home, Your menu, This
  phone, Account. Each row says what it is set to now, and opens a page of its own.
  Android's back button steps out of a page.
- **Your menu** (`src/components/MenuCard.svelte`) — drag a row by its dots to reorder,
  tap its name for that tab's options, use the switch to hide it. Niu opens on the top one.
  The last tab can't be switched off. Arrow keys work on the dots too.
- **`src/lib/menu.ts`** (new, tested) — the rules: order and hidden tabs are kept
  separately, so a tab switched back on returns to its old place.
- Stored in `niu.prefs`, so it is **per phone**. Hiding a tab deletes nothing, and
  everything keeps syncing behind it.
- **Meals off also takes dishes out of Shopping** on that phone: the Dishes category, the
  dishes in search, and "add to a dish".
- **Calendar off still opens from a notification** (`public/sw.js`), so a request to
  confirm can always be answered.
- **Notifications** is one switch instead of a card of four paragraphs. Yes/no options
  are switches everywhere, and the explanations are shorter.
- Shared pieces, so the pages match: `Segmented`, `SettingsGroup`, `SettingsRow`,
  `SwitchTrack`, `Chevron`, and one small file per page.

### Worth knowing

With the calendar off, the badge counting events to confirm goes with it. A phone with
the calendar *and* notifications off won't hear about a request at all.

### How to test it

1. Tap your face, bottom right. Drag **Calendar** to the top by its dots. The bar
   underneath changes as you let go.
2. Close Niu completely and open it: it opens on the calendar.
3. Back in Settings, switch **Meals** off. It leaves the bar, and the Dishes category
   leaves Shopping. Switch it on: it returns to the same place.
4. Switch off two tabs. The last switch goes pale and can't be tapped.
5. Tap the word **Shopping** in the menu: list order, tile size and shops are there. The
   phone's back button returns to Settings.
6. Tap **Appearance**, then **Household**, and check everything you used is there.
7. Check **Notifications** still shows the state this phone had before.
