/**
 * Syncs local communities in src/routes/communities/pauseai-communities.json with the local
 * groups published by national chapters on their own sites (currently France and Germany).
 *
 * Usage:
 *   pnpm update:local-communities
 *   pnpm update:local-communities -- --dry-run               (print the would-be output)
 *   pnpm update:local-communities -- --summary <path>        (write the PR body; used by CI)
 */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import minimist from 'minimist'
import {
	buildPrBody,
	fetchChapterCommunities,
	mergeChapterCommunities,
	type RawCommunity
} from './utils/local-communities.js'

const TARGET_FILE = fileURLToPath(
	new URL('../src/routes/communities/pauseai-communities.json', import.meta.url)
)

const argv = minimist<{ summary?: string; 'dry-run'?: boolean }>(process.argv.slice(2), {
	string: ['summary'],
	boolean: ['dry-run']
})

const current = fs.readFileSync(TARGET_FILE, 'utf8')
const data = JSON.parse(current) as { communities?: RawCommunity[] }
if (!Array.isArray(data.communities)) {
	throw new Error(`${TARGET_FILE} has no communities list`)
}

const chapterCommunities = await fetchChapterCommunities(fetch)
const { communities, changes } = mergeChapterCommunities(data.communities, chapterCommunities)

for (const change of changes) {
	const label = `${change.chapter}: ${change.kind}`
	if (change.kind === 'updated') {
		console.log(`  – ${label} ${change.after.name}`)
	} else {
		console.log(`  – ${label} ${change.community.name}`)
	}
}

const next = JSON.stringify({ communities }, null, '\t') + '\n'

// The repo has no .gitattributes for JSON, so on Windows checkouts git may materialize the file
// with CRLF. Normalize before comparing (writing still uses the LF output, which git normalizes).
const normalize = (text: string): string => text.replace(/\r\n/g, '\n')
if (normalize(next) === normalize(current)) {
	console.log('✓ pauseai-communities.json is in sync with the chapter feeds')
} else if (argv['dry-run']) {
	console.log(next)
} else {
	fs.writeFileSync(TARGET_FILE, next)
	console.log('✓ Updated pauseai-communities.json')
}

// Write the PR body even when the file is already in sync: create-pull-request simply won't
// touch the PR when there is no diff.
if (argv.summary && !argv['dry-run']) {
	fs.writeFileSync(argv.summary, buildPrBody(changes))
}
