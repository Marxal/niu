/*
 * Every piece of user-facing text in the app, in one place.
 *
 * Why this file exists: round 1 shipped with Catalan hand-typed inline across
 * five components, on a guess about who'd be using it. Guessing wrong meant
 * editing every one of those files a second time. Keeping the strings here
 * instead means a future translation (or a language switch) touches this file
 * only — no component needs to change.
 *
 * This is English text with no translation mechanism behind it yet. If Niu
 * ever needs a second language, this file is what becomes `en.ts`, sitting
 * next to a `ca.ts` with the same keys.
 */

export const strings = {
  app: {
    name: 'Niu',
    description: 'Our household organiser: shopping, meals and the calendar.',
  },

  tabs: {
    shopping: { label: 'Shopping', title: 'Shopping list' },
    meals: { label: 'Meals', title: 'Meal planner' },
    calendar: { label: 'Calendar', title: 'Shared calendar' },
  },

  header: {
    settings: 'Settings',
    closeSettings: 'Close settings',
  },

  nav: {
    label: 'Main sections',
  },

  placeholder: {
    tag: 'Not built yet',
  },

  screens: {
    shopping: {
      heading: 'The shopping list',
      blurb: "This is where the shared list will live, ordered the way you two walk the shop.",
    },
    meals: {
      heading: 'Dishes',
      blurb: 'The things you cook, ready to drop onto the shopping list — and, next round, onto a week.',
    },
    calendar: {
      heading: 'The household calendar',
      blurb: 'Family events and tasks, pushed to a Google calendar called Niu.',
    },
  },

  auth: {
    tagline: 'The shopping, the meals and the calendar — in one place, for the two of you.',
    googleButton: 'Continue with Google',
    signingIn: 'Taking you to Google…',
    signInFailed: "Couldn't reach Google just now. Check your connection and try again.",
    signOutFailed: "Couldn't sign out just now. Try again in a moment.",
    signOut: 'Sign out',
    privacy: 'Niu only asks Google for your name and email address.',
  },

  household: {
    title: 'Household',
    loading: 'Loading…',
    loadFailed: "Couldn't load your household just now. Pull down to try again.",
    defaultName: 'Our home',
  },

  shopping: {
    // Empty states
    emptyTitle: 'Nothing on the list',
    emptyBlurb: 'Tap something below, or type what you need.',
    // The two sections of the list
    toBuy: 'To buy',
    inTrolley: 'In the trolley',
    clearTrolley: 'Clear',
    shoppingDone: 'Shopping done!',
    shoppingDoneHint: 'Empties the trolley and starts a fresh list.',
    celebrate: 'That’s the lot. Go home.',
    trolleyNote: 'Tap anything here to put it back on the list.',
    // Picker
    searchPlaceholder: 'I need…',
    addNewWord: 'Add',
    clearSearch: 'Clear what you typed',
    // Under a search result, saying what kind of thing it is
    hintNew: 'new',
    hintDish: 'dish',
    hintOnList: 'on the list',
    hintInTrolley: 'in the trolley',
    addNamed: (name: string) => `Add ${name}`,
    // The bar after adding something: how many, and a way back
    added: (name: string) => `${name} added`,
    alreadyOnList: (name: string) => `${name} is on the list`,
    addedMany: (n: number) => `${n} things added.`,
    undo: 'Undo',
    progress: (done: number, total: number) => `${done} of ${total} in the trolley`,
    loadingList: 'Fetching the list…',
    tryAgain: 'Try again',
    ourWordsCategory: 'Our own words',
    noResults: 'Nothing matches. Tap Add to create it.',
    searchResults: 'Matches',
    close: 'Close',
    suggested: 'Suggested',
    recentlyUsed: 'Often bought',
    // The "you usually need…" strip (NIU.md §5). Never auto-adds.
    dueTitle: 'You usually need…',
    dueHint: 'Going by how often you buy these. Tap to add.',
    // Fill the list — the magic button beside the search field (round 15)
    magicTitle: 'Fill the list',
    magicOpen: 'Fill the list from what you usually buy',
    magicSubtitle: 'From how often you buy things',
    magicDue: 'Due about now',
    magicUsual: 'You usually get these too',
    magicUsualHint: 'Not due yet, but you buy them most weeks.',
    magicNone: "Nothing looks due. You are on top of it.",
    magicAdd: (n: number) => (n === 1 ? 'Add 1 thing' : `Add ${n} things`),
    magicNoneChosen: 'Nothing ticked',
    magicAll: 'All',
    magicClear: 'None',
    magicAdded: (n: number) => (n === 1 ? 'One thing added.' : `${n} things added.`),
    magicFailed: "Couldn't add those just now. Try again in a moment.",
    /*
     * What the button says when it can't do anything yet.
     *
     * With the number in it, always. "Not enough data" is the sort of message
     * that makes a button look broken; "after about four more shops" is a thing
     * you can wait for, and it is true.
     */
    magicNotYet: (short: number) =>
      short === 1
        ? 'Almost there. One more regular buy and Niu can fill the list for you.'
        : `Not yet — Niu needs to learn ${short} more of the things you buy regularly. Finish a few shops and this wakes up.`,
    allCategories: 'Everything else',
    // Long-press menu on a catalogue tile
    tileMenuTitle: 'What would you like to do?',
    editDetails: 'Edit details',
    editDetailsTitle: 'What would you like to change?',
    dontSuggest: 'Stop suggesting this',
    dontSuggestDone: (name: string) => `Niu will stop suggesting ${name}.`,
    suggestAgain: 'Undo',
    suggestAgainFull: 'Suggest this again',
    changeIcon: 'Change icon',
    changeCategory: 'Change category',
    categoryTitle: 'Which category?',
    categoryHint: 'Only for your household. Everyone else keeps it where it was.',
    categoryReset: 'Put it back where it was',
    categoryNew: 'New category',
    categoryNamePlaceholder: 'Cupboard, baby, the good stuff…',
    pickIconTitle: 'Pick an icon',
    resetIcon: 'Use the default icon',
    iconSearch: 'Search pictures…',
    iconNoResults: 'No picture matches that. Try the thing it is made of.',
    addToDish: 'Add to a dish',
    // Removing a tile from the picker for good
    hideTitle: 'Remove for good?',
    hideBody: 'It disappears from your catalogue. It stays on the list if it is already there.',
    hideConfirm: 'Remove',
    hideCancel: 'Keep it',
    // Item detail
    quantity: 'How many',
    fewer: 'One fewer',
    more: 'One more',
    note: 'Note',
    notePlaceholder: 'e.g. the big one, or a brand',
    urgent: 'Urgent',
    ifConvenient: 'If convenient',
    remove: 'Remove from list',
    done: 'Done',
    // Item badges
    newTag: 'NEW',
    // View toggle
    viewGrid: 'Grid',
    viewList: 'List',
    sortLabel: 'List order',
    // Errors
    loadFailed: "Couldn't load the list just now.",
    addFailed: "Couldn't add that just now. Try again in a moment.",
    updateFailed: "Couldn't save that just now. Try again in a moment.",
  },

  dishes: {
    // The library, on the Meals tab
    title: 'Dishes',
    hint: 'A dish is a name and, if you want, the things it is made of. Tap one in the shopping list to add all of them at once.',
    emptyTitle: 'No dishes yet',
    emptyBlurb: 'Add the things you actually cook. Even just a name is useful — the ingredients can come later.',
    new: 'New dish',
    edit: 'Edit dish',
    // The category the dishes appear as, in the shopping catalogue
    categoryName: 'Dishes',
    // The editor
    nameLabel: 'Name',
    namePlaceholder: 'Lasagne, tacos, that rice thing…',
    iconLabel: 'Picture',
    // The meal-part tags. The three a household starts with — Protein, Carbs,
    // Vegetables — are seeded by 0009_dish_tags.sql rather than named here,
    // because from the first load they are the household's own rows to rename,
    // recolour or throw away. Only the chrome around them lives in this file.
    tagsTitle: 'Part of the meal',
    tagsAdd: 'Add',
    tagNew: 'New part of a meal',
    tagEdit: 'Edit this part',
    tagName: 'Name',
    tagNamePlaceholder: 'Pudding, side, snack…',
    tagColour: 'Colour',
    tagColourNamed: (colour: string) => `Colour: ${colour}`,
    tagNone: 'None of them yet. Tap Add to write one.',
    tagDeleteTitle: 'Delete this part?',
    tagDeleteBody: 'It goes from every dish that carries it. The dishes stay.',
    tagDuplicate: 'There is already a part with that name.',
    // The chips a list item wears when a dish put it there
    forDish: (dish: string) => `For ${dish}`,
    cookTitle: 'Cooking',
    cookNone: 'No cook',
    cookFast: 'Quick',
    cookSlow: 'Slow',
    ingredientsTitle: 'Ingredients',
    ingredientsHint: 'Optional.',
    ingredientsEmpty: 'Nothing yet.',
    ingredientSearch: 'Search the catalogue…',
    ingredientSuggestions: 'Often bought',
    ingredientNone: 'Nothing matches that.',
    removeIngredient: 'Take this out',
    save: 'Save',
    create: 'Add it',
    cancel: 'Cancel',
    delete: 'Delete dish',
    deleteTitle: 'Delete this dish?',
    deleteBody: 'It goes from the library and from the shopping catalogue. Nothing on the list changes.',
    deleteConfirm: 'Delete',
    deleteCancel: 'Keep it',
    // How many things a dish is made of, on its tile and in the library
    itemCount: (n: number) => (n === 1 ? '1 thing' : `${n} things`),
    noItems: 'just a name',
    // What happens after tapping a dish in the shopping list
    flashAdded: (n: number) => (n === 1 ? 'One thing added.' : `${n} things added.`),
    flashAllThere: 'It is all on the list already.',
    flashNoItems: 'No ingredients yet — add some under Meals.',
    // Putting a shopping tile into a dish, from the long-press menu
    pickTitle: 'Which dish?',
    pickHint: 'It gets added to whichever you pick. Nothing on the list changes.',
    pickEmpty: 'No dishes yet. Write one and this goes straight into it.',
    addedTo: (dish: string) => `Added to ${dish}.`,
    // Errors
    loadFailed: "Couldn't load your dishes just now. Pull down to try again.",
    saveFailed: "Couldn't save that just now. Try again in a moment.",
    addFailed: "Couldn't add those just now. Try again in a moment.",
    duplicateName: 'There is already a dish with that name.',
  },

  plan: {
    // The planner, on the Meals tab
    title: 'Plan',
    dishesLink: 'Dishes',
    dishesBack: 'Back to the plan',
    viewDay: 'Days',
    viewWeek: 'Week',
    viewList: 'List',
    pickMonth: 'Pick a month',
    previousYear: 'The year before',
    nextYear: 'The year after',
    previousWeek: 'The week before',
    nextWeek: 'The week after',
    thisWeek: 'Back to this week',
    // The days of this week already gone, folded away above the open ones
    earlierShow: 'Earlier this week',
    earlierHide: 'Hide earlier days',
    // A meal with nothing in it
    addTo: (meal: string) => `Add to ${meal.toLowerCase()}`,
    empty: 'Nothing yet',
    mealBreakfast: 'Breakfast',
    mealLunch: 'Lunch',
    mealDinner: 'Dinner',
    // What a card can be
    leftovers: 'Leftovers',
    leftoversOf: (dish: string) => `${dish}, again`,
    out: 'Eating out',
    again: 'Again',
    againTitle: 'The same thing as the night before — no extra shopping',
    toCook: 'Cook it',
    toCookTitle: 'Someone has to cook this',
    toCookOn: 'Mark as one to cook',
    toCookOff: 'It does not need cooking',
    // Picking something to plan
    pickTitle: 'What are we having?',
    pickHint: (meal: string, day: string) => `${meal} · ${day}`,
    pickDishes: 'Dishes',
    pickItems: 'Recently bought',
    pickItemsSearch: 'Or just a thing',
    pickMarkers: 'Or neither',
    pickCookHint: 'On — whatever you pick next gets the cook mark.',
    pickSearch: 'Search dishes and the catalogue…',
    pickNone: 'Nothing matches that.',
    pickEmptyLibrary: 'No dishes yet. You can plan a plain thing instead, or write a dish first.',
    newDish: 'New dish',
    // The coverage note beside a dish while picking
    haveAll: 'you have it all',
    haveSome: (have: number, total: number) => `${have} of ${total}`,
    haveFrom: 'on your list or just bought',
    // What can we make
    makeableTitle: 'What can we make?',
    makeableHint:
      'Dishes you have most of — from what is on the list now and what you bought in the last few days.',
    makeableNone:
      'Nothing yet. Put a few things on the shopping list, or finish a shop, and this fills up.',
    makeableMissing: (n: number) => (n === 1 ? 'needs 1 more thing' : `needs ${n} more things`),
    makeablePlan: 'Plan it',
    makeablePlanned: 'Planned',
    // The entry sheet
    entryTitle: 'This meal',
    entryMarkLeftovers: 'Mark as leftovers',
    entryMarkCooked: 'Mark as cooked fresh',
    entryShopFor: 'Add what it needs to the list',
    entryOpenDish: 'Edit this dish',
    entryNote: 'Note',
    entryNotePlaceholder: "At Mum's, the good sauce…",
    entryRemove: 'Take it off the plan',
    entryMove: 'Hold a card to drag it to another day.',
    // Taking something off the plan
    removed: (name: string) => `${name} taken off.`,
    undo: 'Undo',
    // What's home
    homeTitle: "What's home",
    homeInfo: 'What this is',
    homeHint:
      'What you have bought lately and not put back on the list. Niu counts purchases — it does not know your fridge, so anything under Double-check is a guess from how often you usually buy it. Hold an item to drag it straight onto a day.',
    homeSure: 'Bought this week',
    homeCheck: 'Double-check',
    homeCheckHint: 'Bought a while ago. Might still be there.',
    homeNone:
      'Nothing yet. Finish a shop and what you bought turns up here for a few days.',
    homeAgo: (days: number) =>
      days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`,
    homeAdd: 'Out of it',
    homeAddLong: (name: string) => `${name}: out of it, add to the shopping list`,
    homeAdded: (name: string) => `${name} added to the list.`,
    homeSwipeHint: 'Swipe a row away when you know you have it.',
    homeDismissed: (name: string) => `${name} put away.`,
    // Fill the week — the magic button above the plan (round 15)
    magicTitle: 'Fill the week',
    magicShort: 'Fill the week',
    magicSubtitle: 'From the weeks you have already planned',
    magicNone: 'Nothing to add — the week is already full.',
    magicApply: (n: number) => (n === 1 ? 'Plan 1 meal' : `Plan ${n} meals`),
    magicNoneChosen: 'Nothing ticked',
    magicAll: 'All',
    magicClear: 'None',
    magicDone: (n: number) => (n === 1 ? 'One meal planned.' : `${n} meals planned.`),
    magicFailed: "Couldn't plan those just now. Try again in a moment.",
    magicKeeps: 'Anything already planned is left alone.',
    /*
     * Why one card is there. Short, because it sits under the dish's name on a
     * 412px row — and specific, because a suggestion you cannot account for is
     * one you stop trusting. Same argument as the "you usually need…" hint.
     */
    magicWhy: (reason: 'usual-day' | 'usual-meal' | 'often' | 'repeat', day: string, meal: string) => {
      switch (reason) {
        case 'usual-day':
          return `usually a ${day}`
        case 'usual-meal':
          return `usually ${meal}`
        case 'repeat':
          return 'the night after'
        case 'often':
          return 'you have this often'
      }
    },
    /** Same rule as the shopping one: never "not enough data" on its own. */
    magicNotYet: (weeks: number, entries: number) => {
      if (weeks > 0 && entries > 0) {
        return `Not yet — Niu needs ${weeks === 1 ? 'one more week' : `${weeks} more weeks`} of plans, and a bit more in them. Keep planning and this wakes up.`
      }
      if (weeks > 0) {
        return `Not yet — plan ${weeks === 1 ? 'one more week' : `${weeks} more weeks`} and Niu will know enough to fill one in for you.`
      }
      return `Almost there — a few more meals planned and Niu can fill a week in for you.`
    },
    // The bin, while a card is being dragged
    trashDrop: 'Drop here to remove',
    trashOver: 'Let go to remove',
    // Shopping for the plan
    shopWeek: 'Shop for this week',
    // The two pinned buttons. Short on purpose: side by side on a 412px phone,
    // each with a count badge, there is room for a word and not a sentence.
    shopShort: 'Shop',
    homeShort: 'At home',
    shopDay: 'Shop for this day',
    shopTitle: 'Shop for the plan',
    shopRange: (from: string, to: string) => `${from} – ${to}`,
    shopNothingPlanned: 'Nothing is planned for these days yet.',
    shopNothingNeeded: 'Everything the plan needs is already on the list.',
    shopSilentOnly:
      'Nothing to buy for these days — it is all leftovers, eating out, or dishes with no ingredients yet.',
    shopAlready: (n: number) => (n === 1 ? '1 already on the list' : `${n} already on the list`),
    shopAdd: (n: number) => (n === 1 ? 'Add 1 thing' : `Add ${n} things`),
    shopNoneChosen: 'Nothing ticked',
    shopAll: 'All',
    shopNone: 'None',
    shopAdded: (n: number) => (n === 1 ? 'One thing added.' : `${n} things added.`),
    shopAddedNone: 'It was all on the list already.',
    shopFor: (dishes: string) => `for ${dishes}`,
    shopForNobody: 'planned on its own',
    // Errors
    loadFailed: "Couldn't load the plan just now. Pull down to try again.",
    saveFailed: "Couldn't save that just now. Try again in a moment.",
    shopFailed: "Couldn't add those to the list just now. Try again in a moment.",
  },

  shops: {
    title: 'Shops',
    hint: 'Each shop learns its own order as you tick things off. Pick the one you’re in.',
    whichShop: 'Which shop',
    main: 'Main',
    makeMain: 'Make it the main one',
    addPlaceholder: 'Another shop’s name',
    add: 'Add',
    remove: 'Remove',
    removeTitle: 'Remove this shop?',
    removeBody: 'The order it learned goes with it. Nothing on the list changes.',
    removeCancel: 'Keep it',
    lastOne: 'There’s always one shop. Add another before removing this one.',
    loadFailed: "Couldn't load your shops just now.",
    addFailed: "Couldn't add that shop just now. It may already exist.",
    updateFailed: "Couldn't save that just now. Try again in a moment.",
  },

  prefs: {
    sortTitle: 'List order',
    sortShopOrder: 'Shop order',
    sortRecent: 'Recently added',
    sortCategory: 'By category',
    sortMostBought: 'Most bought',
    sortHint: 'Shop order learns itself from the order you tick things off.',
    iconsTitle: 'Icons',
    iconsLine: 'Lines',
    iconsEmoji: 'Emoji',
    iconsInked: 'Inked',
    iconsNoto: '3D',
    iconsHint: 'For groceries and dishes. Emoji are your phone’s own; Inked and 3D look the same on every phone.',
    iconsCredit: 'Inked icons by OpenMoji — CC BY-SA 4.0',
    iconsNotoCredit: '3D icons by Google — Noto Emoji',
    askTitle: 'Ask the others to confirm',
    askHint: 'New events start with this switched on. You can change it on each one.',
    weeksTitle: 'Week numbers',
    weeksHint: 'Down the side of the calendar.',
    viewTitle: 'Tile size',
    viewGrid4: 'Grid of 4',
    viewGrid3: 'Grid of 3',
    viewList: 'List',
    // The one setting here that isn't per-device: the plan is shared.
    mealsTitle: 'Meals in a day',
    mealsHint: 'Changes for everyone at home, because you share one plan.',
  },

  people: {
    // Everyone in the household, with an account or without
    title: 'Who lives here',
    someone: 'Someone',
    you: 'You',
    noAccount: 'No phone',
    loadFailed: "Couldn't load who's in your household.",
    saveFailed: "Couldn't save that just now. Try again in a moment.",
    removeFailed: "Couldn't remove them just now.",
    // Names and colours
    nameLabel: 'Name',
    namePlaceholder: 'What the others see',
    colourLabel: 'Colour',
    theirsToEdit: 'Their name and face are theirs to change, on their own phone.',
    // Faces
    faceEmoji: 'Or an emoji',
    faceChoose: 'Choose a photo',
    faceReplace: 'Change photo',
    faceRemove: 'Remove photo',
    faceClear: 'Just the initial',
    faceUploading: 'Saving…',
    // The cropper
    cropTitle: 'Move and scale',
    cropHint: 'Drag to move, pinch to zoom. What is inside the circle is the face.',
    cropUse: 'Use it',
    cropReset: 'Centre',
    // One line per cause. The round-11.2 version blamed the picture for three
    // failures that had nothing to do with it, which sent Marçal off trying
    // photo after photo. See uploadPhoto().
    photoFailed: (why: string) => `Google Storage said no: ${why}`,
    photoNoBucket:
      'There is no photo store yet. In Supabase: Storage → New bucket → name it avatars, leave it private.',
    photoNotAllowed:
      "The photo store won't accept it. Run migration 0013 in the Supabase SQL editor — it writes the rules that allow this.",
    photoSavedNotLinked: "The photo uploaded but couldn't be attached. Try once more.",
    photoNoBackend: 'Not connected to Supabase, so there is nowhere to put it.',
    photoUnreadable: "Couldn't read that picture. Try a different one.",
    photoTooBig: 'That file is too big. A photo from your camera is fine.',
    photoWrongType: "That isn't a picture.",
    photoHint:
      'You choose the square. Shrunk to a thumbnail on your phone — nothing big is uploaded.',
    // Adding someone, with or without an account
    addTitle: 'Add someone',
    addModePhone: 'Has a phone',
    addBody: 'Kids, grandparents — on the plans, never asked to confirm anything.',
    addButton: 'Add a person',
    addPlaceholder: 'Their name',
    add: 'Add',
    remove: 'Remove',
    removeConfirm: 'Remove them?',
    cancel: 'Cancel',
    done: 'Done',
    // The invite
    inviteBody: 'Read it out loud — they sign in with Google and type it in.',
    inviteShow: 'Show the code',
    inviteRefresh: 'Show it again',
    codeFailed: "Couldn't fetch the code just now.",
    // Joining someone else's household — collapsed behind joinToggle, since
    // it's a once-ever action and showing it open by default made the card
    // longer for the 99% of visits that aren't this.
    joinToggle: 'Have a code for a different household?',
    joinTitle: 'Join a household',
    joinBody: 'Got a code from someone? Type it here to share their lists.',
    joinPlaceholder: 'ABC234',
    joinButton: 'Join',
    joining: 'Joining…',
    joinWarning:
      'This leaves the household you are in now. Anything only you have added moves out of reach.',
    joinFailed: "Couldn't join just now. Check your connection and try again.",
    codeWrongLength: 'A code is six characters.',
    codeNotFound: 'No household has that code. Check the letters and try again.',
    leaveFirst: 'You are already sharing with someone. Leave that household first.',
    joined: "You're in. Everything is shared now.",
    alone: "It's just you so far.",
  },

  calendar: {
    // The month grid and the day beneath it
    title: 'Calendar',
    viewMonth: 'Month',
    viewWeek: 'Week',
    viewList: 'List',
    pickMonth: 'Go to a month',
    previousYear: 'The year before',
    nextYear: 'The year after',
    previousWeek: 'The week before',
    nextWeek: 'The week after',
    previousMonth: 'The month before',
    nextMonth: 'The month after',
    today: 'Today',
    nothingOn: 'Nothing on',
    nothingYet: 'Nothing planned yet. Enjoy it while it lasts.',
    addOnDay: (day: string) => `Add something for ${day}`,
    comingUp: 'Coming up',
    seeAll: 'See everything',
    loading: 'Fetching the calendar…',
    retry: 'Try again',
    now: 'Now',
    inDays: (n: number) => `in ${n} days`,
    daysAgo: (n: number) => `${n} days ago`,
    daysLong: (n: number) => `${n} days`,
    dayOf: (n: number) => `Day ${n}`,
    ofDays: (n: number) => `of ${n}`,

    // The list view and its search
    searchLabel: 'Search the calendar',
    searchPlaceholder: 'Dentist, school, a name…',
    searchClear: 'Clear the search',
    searchAhead: 'Coming',
    searchBehind: 'Already been',
    searchNone: (typed: string) => `Nothing called “${typed}”.`,
    searchRange: 'Looks three months back and a year ahead.',
    allDay: 'All day',
    kindEvent: 'Event',
    kindTask: 'Task',
    addButton: 'Add',
    add: 'Add something',
    loadFailed: "Couldn't load the calendar. It'll be there when you're back online.",
    saveFailed: "Couldn't save that just now. Try again in a moment.",
    deleteFailed: "Couldn't remove that just now.",
    askFailed: "Couldn't send it just now.",
    answerFailed: "Couldn't send your answer just now.",

    // The sheet
    kindLabel: 'What is it?',
    editEvent: 'Event',
    editReminder: 'Task',
    titleLabel: 'Title',
    eventPlaceholder: 'Dinner Thursday 18:30',
    reminderPlaceholder: 'Renew permit Friday',
    // The line under the title that says what the typed words were taken to mean
    understood: 'Got it:',
    keepTyped: 'Keep my words',
    sameAsBefore: 'Same as last time',
    startsLabel: 'Starts',
    endsLabel: 'Ends',
    startTimeLabel: 'Start time',
    endTimeLabel: 'End time',
    allDayLabel: 'All day',
    dayLabel: 'Day',
    addTime: 'Add a time',
    dropTime: 'Take the time off',
    clash: (what: string) => `Same time as ${what}`,
    timeOrderError: 'The end time has to be after the start time.',
    whoLabel: 'Who',
    whoHint: 'Nobody picked means everyone.',
    whereLabel: 'Where',
    wherePlaceholder: 'Optional',
    notesLabel: 'Notes',
    notesPlaceholder: 'Anything worth remembering',
    colourLabel: 'Colour',
    save: 'Save',
    saving: 'Saving…',
    saveAdd: (when: string) => `Add · ${when}`,
    share: 'Share',
    shareLink: 'Add it to your calendar:',
    shareCopied: 'Copied. Paste it wherever you like.',
    shareFailed: "Couldn't open sharing on this phone.",
    copy: 'Copy',
    addedOn: (title: string, when: string) => `${title} · ${when}`,
    addedAsked: (title: string) => `${title} · asked to confirm`,
    removed: (title: string) => `${title} removed`,
    undo: 'Undo',
    discardAsk: 'Throw away what you wrote?',
    discard: 'Throw away',
    keepWriting: 'Keep writing',
    edit: 'Edit',
    cancel: 'Cancel',
    remove: 'Remove',
    removeConfirm: 'Remove this?',
    close: 'Close',

    // Repeating (§4.3, round 12). The names are the chips; the summary is the
    // sentence under them that turns four taps into a plain statement.
    repeatLabel: 'Repeat',
    repeatShort: (rhythm: string, times: number) => `${rhythm} × ${times}`,
    timesLabel: 'times',
    repeatNames: {
      none: 'Once',
      daily: 'Daily',
      weekly: 'Weekly',
      fortnightly: 'Every 2 weeks',
      monthly: 'Monthly',
    } as const,
    repeatSummary: (times: number, last: string) => `${times} times · last one ${last}`,
    repeatChangeHint: 'Changing this rewrites the whole run, from its first day.',
    fewerTimes: 'One time fewer',
    moreTimes: 'One time more',
    seriesNote: (rhythm: string, index: number, count: number) =>
      `${rhythm} · number ${index} of ${count}`,
    // The question §4.3 asks on an edit and a delete alike.
    saveWhich: (count: number) => `Change this one, or all ${count}?`,
    removeWhich: (count: number) => `Remove this one, or all ${count}?`,
    justThisOne: 'Just this one',
    allOfThem: (count: number) => `All ${count}`,

    // Week numbers down the side of the month (round 12)
    weekAbbrev: 'w',

    // Confirmation. Round 20.2 redrew this as a chip, matching Remind and
    // Who goes rather than a switch — the label says what the field is for,
    // the chip names who it goes to, and used to say the same thing twice
    // ("Ask Marta to confirm" as both label and switch caption).
    askChip: (name: string) => `Ask ${name}`,
    askChipEveryone: 'Ask everyone',
    askedBy: (name: string) => `${name} asks`,
    askHint: 'They get a Yes / Can’t to answer.',
    waiting: 'Waiting',
    waitingOn: (name: string) => `Waiting on ${name}`,
    confirmed: 'Confirmed',
    confirmedBy: (name: string) => `${name} said yes`,
    declined: "Can't make it",
    declinedBy: (name: string) => `${name} can't make it`,
    reconfirm: 'The time moved, so everyone is being asked again.',
    yourTurn: 'Can you make this?',
    yes: 'Yes',
    no: "Can't",
    answered: 'Thanks — your answer is on their phone too.',
    badgeOne: '1 to confirm',
    badgeMany: (n: number) => `${n} to confirm`,
    confirmSheetTitle: 'Waiting on you',

    // The push reminder (round 20.1) — a nudge for everyone, not just the day
    // on the grid Google's own alarm already covers. First in the group
    // (round 20.2, Marçal): deciding whether this needs a nudge comes before
    // deciding whether it needs agreeing on.
    remindLabel: 'Remind',
    remindNames: {
      on_time: 'On time',
      '15_before': '15 min before',
      day_before: 'The day before',
    } as const,
    // Who it actually buzzes, spelled out rather than the generic sentence
    // round 20.1 shipped — three shapes, same as the confirm chip: just you,
    // you and the one other account, or the whole household.
    remindHintSolo: "You'll get notified.",
    remindHintOne: (name: string) => `You and ${name} will get notified.`,
    remindHintEveryone: 'Everyone will get notified.',
    remindSet: (name: string) => `Reminder: ${name}`,

    // Tasks (renamed from "Reminder" in round 20.2 — that word now means the
    // push nudge above, and one screen having two different things called a
    // reminder was the actual bug).
    done: 'Done',
    undone: 'Not done after all',
    doneAt: (name: string) => `Ticked off by ${name}`,
    reminderHint: 'A task is just a day and a thing to do. Give it a time if you want the nudge at a particular hour.',
  },

  google: {
    // Pushing to Google Calendar
    title: 'Google Calendar',
    body:
      'Niu can copy your events into a Google calendar called Niu, so they show up on your phone alongside everything else. It only ever writes — it cannot see your other calendars.',
    connect: 'Connect Google Calendar',
    connecting: 'Asking Google…',
    connected: 'Connected',
    connectedBody: 'Your events are being copied across.',
    expired: 'Tap Sync to carry on',
    expiredBody:
      'Google tokens last an hour. One tap when you open the app and everything after it is automatic.',
    disconnect: 'Stop syncing',
    disconnectBody:
      'Stops the copying on this phone. The events already in Google stay there; remove the Niu calendar in Google Calendar if you want them gone.',
    sync: 'Sync',
    syncing: 'Syncing…',
    syncCount: (n: number) => `Sync ${n}`,
    upToDate: 'Everything is in Google',
    unavailable: 'Not set up in this build',
    unavailableBody:
      'The Google client id is missing, so the calendar keeps its events to itself. Everything else works.',
    notSynced: 'Not in Google yet',
    // Failures, all of them things a person can act on
    scriptFailed: "Couldn't reach Google. Check your connection and try again.",
    popupFailed: 'The Google window closed before it finished. Try again.',
    denied: 'Google said no to that. Niu only asks to write its own calendar.',
    tokenFailed: "Couldn't get permission from Google just now.",
    calendarFailed: "Couldn't make the Niu calendar in your Google account.",
    someFailed: 'Some events did not reach Google. They will go on the next sync.',
  },

  push: {
    // Round 17: the confirmation request that reaches the other phone
    title: 'Notifications',
    body: 'Only when someone asks you to confirm an event, or answers you. Just this phone.',
    asking: 'Asking…',
    blockedBody:
      'You said no to notifications for Niu, and only Android can undo that: hold the Niu icon → App info → Notifications.',
    unavailableBody:
      'Notifications need the installed app on the real site — they do nothing on the dev server, and this build may not have its key yet. Everything else works.',
    // Failures, all of them things a person can act on
    failed: "Couldn't turn notifications on just now. Try again in a moment.",
    saveFailed: "This phone said yes, but Niu couldn't write it down. Try again.",
  },

  theme: {
    title: 'Theme',
    system: 'Match phone',
    light: 'Light',
    dark: 'Dark',
  },

  settings: {
    back: 'Settings',
    // The menu: which tabs, in what order
    menuTitle: 'Your menu',
    menuHint: 'Drag to reorder — the top one opens first. Switch off what you don’t use; nothing is deleted. Only this phone changes.',
    menuOptions: (name: string) => `${name} settings`,
    menuMove: (name: string, at: number, of: number) =>
      `Move ${name}, ${at} of ${of}. Use the up and down arrow keys.`,
    menuShow: (name: string) => `Show ${name} in the menu`,
    menuLast: 'Niu needs at least one of these, so the last one stays on.',
    menuOff: 'Not in your menu',
    // Headings for the groups on the first page
    homeGroup: 'Your home',
    phoneGroup: 'This phone',
    householdRow: 'Household',
    appearanceRow: 'Appearance',
    googleOn: 'Linked to Google',
    googleOff: 'Not linked to Google',
    listTitle: 'The list',
    installTitle: 'Install Niu',
    availableBody: 'Add Niu to your home screen so it opens like an app.',
    unavailableBody: "If you don't see a button, do it from the browser menu:",
    unavailableAction: 'Add to Home screen',
    installButton: 'Install',
    accountTitle: 'Account',
    signedInAs: 'Signed in as',
    notConnectedTitle: 'Not connected yet',
    notConnectedBody:
      'Niu has no backend wired up in this build, so nothing is saved. Sign-in appears once Supabase is configured.',
    version: 'Niu · round 26',
  },
} as const
