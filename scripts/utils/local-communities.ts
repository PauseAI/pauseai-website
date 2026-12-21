/**
 * Local groups published by national chapters on their own sites.
 *
 * A chapter that keeps its list of local groups up to date can publish it as JSON; the
 * **Update local communities** workflow reads those feeds and proposes the updated
 * pauseai-communities.json as a pull request. This supersedes reading the feeds at build
 * time (pauseai-website#1365): the map keeps its static data, and a chapter's outage or
 * malformed feed leaves that chapter's existing entries untouched.
 *
 * Feed format: { "chapter": "France", "communities": [{ "name", "lat", "lon", "link" }] }
 */

export type RawCommunity = {
	name: string
	lat: number
	lon: number
	link: string
	parent_name?: string
}

export type ChapterCommunity = RawCommunity & { parent_name: string }

export type ChapterFeed = {
	/** National chapter name, as written in pauseai-communities.json's parent_name */
	chapter: string
	url: string
}

const CHAPTER_FEEDS: ChapterFeed[] = [
	{ chapter: 'France', url: 'https://pauseia.fr/api/groupes-locaux.json' },
	{ chapter: 'Germany', url: 'https://www.pause-ai.de/api/local-groups' }
]

export type CommunityChange =
	| { kind: 'added'; chapter: string; community: ChapterCommunity }
	| { kind: 'removed'; chapter: string; community: RawCommunity }
	| { kind: 'updated'; chapter: string; before: RawCommunity; after: RawCommunity }

const FEED_TIMEOUT_MS = 10_000

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

/** The feed's communities, or null if it is not in the expected shape. */
export function parseChapterFeed(feed: ChapterFeed, body: unknown): ChapterCommunity[] | null {
	if (!isRecord(body) || !Array.isArray(body.communities)) return null
	const communities: ChapterCommunity[] = []
	for (const c of body.communities as unknown[]) {
		if (
			!isRecord(c) ||
			typeof c.name !== 'string' ||
			c.name.trim() === '' ||
			typeof c.lat !== 'number' ||
			typeof c.lon !== 'number' ||
			!Number.isFinite(c.lat) ||
			!Number.isFinite(c.lon) ||
			Math.abs(c.lat) > 90 ||
			Math.abs(c.lon) > 180 ||
			typeof c.link !== 'string' ||
			!/^https?:\/\//.test(c.link)
		) {
			return null
		}
		communities.push({
			name: c.name.trim(),
			lat: c.lat,
			lon: c.lon,
			link: c.link,
			parent_name: feed.chapter
		})
	}
	// An empty list is more likely a fault on the chapter's side than a chapter with no groups.
	return communities.length > 0 ? communities : null
}

/**
 * Reads every chapter feed. Returns the local groups of each chapter whose feed was read and
 * validated; chapters missing from the result keep their entries in pauseai-communities.json.
 */
export async function fetchChapterCommunities(
	fetchFn: typeof fetch,
	feeds: ChapterFeed[] = CHAPTER_FEEDS
): Promise<Map<string, ChapterCommunity[]>> {
	const results = await Promise.all(
		feeds.map(async (feed) => {
			try {
				const response = await fetchFn(feed.url, {
					headers: { Accept: 'application/json' },
					signal: AbortSignal.timeout(FEED_TIMEOUT_MS)
				})
				if (!response.ok) throw new Error(`HTTP ${response.status}`)
				const communities = parseChapterFeed(feed, await response.json())
				if (!communities) throw new Error('unexpected format')
				return [feed.chapter, communities] as const
			} catch (error) {
				console.warn(
					`Chapter feed for ${feed.chapter} unavailable, keeping the static list:`,
					error
				)
				return null
			}
		})
	)
	return new Map(results.filter((r) => r !== null))
}

/**
 * Replaces each fed chapter's entries with its feed. Matching groups keep their position in the
 * file; new groups are appended, and groups the chapter no longer lists are removed. Chapters
 * without a feed keep their static entries, as written.
 */
export function mergeChapterCommunities(
	existing: RawCommunity[],
	chapterCommunities: ReadonlyMap<string, ChapterCommunity[]>
): { communities: RawCommunity[]; changes: CommunityChange[] } {
	const feeds = [...chapterCommunities].filter(([, groups]) => groups.length > 0)
	const byChapter = new Map(
		feeds.map(([chapter, groups]) => [chapter, new Map(groups.map((g) => [g.name, g]))])
	)
	const communities: RawCommunity[] = []
	const changes: CommunityChange[] = []
	const seen = new Set<string>()

	for (const community of existing) {
		const chapter = community.parent_name
		const groups = chapter ? byChapter.get(chapter) : undefined
		if (!chapter || !groups) {
			communities.push(community)
			continue
		}
		const group = groups.get(community.name)
		if (!group) {
			changes.push({ kind: 'removed', chapter, community })
			continue
		}
		const merged: RawCommunity = { ...community, ...group }
		if (JSON.stringify(merged) !== JSON.stringify(community)) {
			changes.push({ kind: 'updated', chapter, before: community, after: merged })
		}
		communities.push(merged)
		seen.add(`${chapter}\0${group.name}`)
	}

	for (const [chapter, groups] of byChapter) {
		for (const group of groups.values()) {
			if (seen.has(`${chapter}\0${group.name}`)) continue
			communities.push(group)
			changes.push({ kind: 'added', chapter, community: group })
		}
	}

	return { communities, changes }
}

function updatedFields(before: RawCommunity, after: RawCommunity): string {
	const fields: string[] = []
	if (before.lat !== after.lat) fields.push(`lat ${before.lat} → ${after.lat}`)
	if (before.lon !== after.lon) fields.push(`lon ${before.lon} → ${after.lon}`)
	if (before.link !== after.link) fields.push(`link ${before.link || '—'} → ${after.link || '—'}`)
	return fields.join(', ') || 'updated'
}

/** The PR body: an introduction plus a table of what this run changed. */
export function buildPrBody(
	changes: CommunityChange[],
	feeds: ChapterFeed[] = CHAPTER_FEEDS
): string {
	const feedList = feeds.map((feed) => `${feed.chapter}: ${feed.url}`).join(', ')
	const lines = [
		'This PR was automatically created by the **Update local communities** workflow.',
		'',
		`It refreshes \`src/routes/communities/pauseai-communities.json\` with the local groups published by national chapters on their own sites (${feedList}). A chapter whose feed is unavailable or malformed keeps its current entries.`,
		'',
		'## Changes in this run',
		'',
		'| Chapter | Group | Change | Link |',
		'| ------- | ----- | ------ | ---- |'
	]
	if (changes.length === 0) {
		lines.push('| — | — | _No changes: the map already matches the chapter feeds._ | — |')
	}
	for (const change of changes) {
		if (change.kind === 'added') {
			lines.push(
				`| ${change.chapter} | ${change.community.name} | added | ${change.community.link} |`
			)
		} else if (change.kind === 'removed') {
			lines.push(`| ${change.chapter} | ${change.community.name} | removed | — |`)
		} else {
			lines.push(
				`| ${change.chapter} | ${change.after.name} | ${updatedFields(change.before, change.after)} | ${change.after.link} |`
			)
		}
	}
	return lines.join('\n') + '\n'
}
