# Google's 3D icons (Noto) in Niu

The 3D icon style uses Google's Noto Emoji, the same pictures as Bito Mini,
without the animations.

## Licence

Google says two things. The repository's README puts "most image resources" under
**Apache 2.0**. Its LICENSE file has been the **SIL Open Font License 1.1** since
July 2024. The 3D images have no licence file of their own, so we follow both:

| What they ask | What Niu does |
|---|---|
| Ship the licence and copyright | Both texts and a notice are in `public/noto/` |
| Say what was changed | The notice says the files were converted to WebP |
| Don't sell the pictures by themselves (OFL) | They only ever ship inside the app |
| Keep converted files under the same licence (OFL) | They are; this doesn't reach Niu's code |

Both allow use in an app that is sold. Neither asks for an on-screen credit;
Settings has one anyway.

This is our reading of the licences, not legal advice.

## Coverage

All **144** emoji Niu uses have a 3D picture: the same list as Inked. Like Inked,
3D only shows where an item has an emoji (212 of 569 products). The rest keep
their line drawing.

## Files

`node scripts/fetch-noto.mjs` downloads them at a pinned version into
`public/noto/` and writes `src/lib/noto.ts`. Google's files are 128px PNGs of
about 17 kB; the script saves them as WebP at the same size, 737 kB for the lot.
None of it is in the JavaScript bundle, and pictures load as they scroll into view.

After adding an emoji to `catalogue-seed.ts` or `icon-extra.ts`, run this script
and `fetch-openmoji.mjs`. Both read the same list (`scripts/emoji-sources.mjs`).
