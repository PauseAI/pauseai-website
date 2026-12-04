/**
 * Local groups published by national chapters on their own sites.
 *
 * A chapter that keeps its list of local groups up to date on its own site can publish it as
 * JSON; the communities map reads it at build time, so a group the chapter marks active shows up
 * here on our next deploy, with nobody editing pauseai-communities.json. The chapter's site is
 * the source of truth for its local groups.
 *
 * Feed format: { "chapter": "France", "communities": [{ "name", "lat", "lon", "link" }] }
 *
 * If a feed cannot be read or does not validate, that chapter keeps the groups listed for it in
 * pauseai-communities.json: a chapter's outage never empties the map or breaks the build.
 */

export type ChapterFeed = {
	/** National chapter name, as written in national-chapters.json */
	chapter: string
	url: string
}

const CHAPTER_FEEDS: ChapterFeed[] = [
	{ chapter: 'France', url: 'https://pauseia.fr/api/groupes-locaux.json' }
]

export type ChapterCommunity = {
	name: string
	lat: number
	lon: number
	link: string
	parent_name: string
}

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
 * validated; chapters missing from the result fall back to pauseai-communities.json.
 */
export async function fetchChapterCommunities(
	fetchFn: typeof fetch,
	feeds: ChapterFeed[] = CHAPTER_FEEDS
): Promise<Map<string, ChapterCommunity[]>> {
	const results = await Promise.all(
		feeds.map(async (feed) => {
			try {
				const response = await fetchFn(feed.url, { signal: AbortSignal.timeout(FEED_TIMEOUT_MS) })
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
