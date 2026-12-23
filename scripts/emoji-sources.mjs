/*
 * Which emoji Niu needs a picture for.
 *
 * Shared by fetch-openmoji.mjs and fetch-noto.mjs so the two sets can never
 * drift apart: the Inked and 3D styles offer the same pictures, drawn twice.
 * The files are read as text rather than imported because they are TypeScript
 * and these scripts run in plain Node.
 */

import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const SEED = resolve(ROOT, 'src/lib/catalogue-seed.ts')
const EXTRA = resolve(ROOT, 'src/lib/icon-extra.ts')

/** Every distinct emoji named in the seed catalogue or in icon-extra.ts. */
export async function emojiSources() {
  const found = new Set()
  for (const file of [SEED, EXTRA]) {
    const source = await readFile(file, 'utf8')
    for (const match of source.matchAll(/emoji: '([^']+)'/g)) found.add(match[1])
  }
  return [...found].sort()
}
