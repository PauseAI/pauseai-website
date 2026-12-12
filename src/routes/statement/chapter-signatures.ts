/**
 * Signatures gathered by national chapters on their own sites.
 *
 * Some chapters collect signatures for this statement in their own language, on their own site
 * (PauseAI France's is a translation of it). Rather than asking those people to sign twice, the
 * statement page reads each chapter's public feed at build time, adds the chapter's count to the
 * total and lists its public signatories. Nothing is copied into our own records, and
 * /api/signatories is left as it is: other sites read it, and some of them add their own count
 * on top, which would then be counted twice.
 *
 * Feed format: { "count": 123, "signatories": [{ "name", "title"?, "comment"? }] }
 * `count` includes signatories who asked not to be listed; `signatories` only has the public
 * ones. No email addresses.
 *
 * A feed that cannot be read or does not validate is left out: the page shows our own count,
 * as before, and the build never fails because of a chapter.
 */
import type { Signatory } from '$lib/types'

export type ChapterSignatureFeed = {
	/** Chapter name, as shown on the page */
	name: string
	/** Country shown next to each of the chapter's signatories */
	country: string
	url: string
}

const CHAPTER_SIGNATURE_FEEDS: ChapterSignatureFeed[] = [
	{
		name: 'PauseAI France',
		country: 'France',
		url: 'https://pauseia.fr/api/declaration/signataires.json'
	}
]

export type ChapterSignatures = {
	name: string
	count: number
	signatories: Signatory[]
}

const FEED_TIMEOUT_MS = 10_000

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

const optionalText = (value: unknown) =>
	typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

/** The chapter's signatures, or null if the feed is not in the expected shape. */
export function parseChapterSignatures(
	feed: ChapterSignatureFeed,
	body: unknown
): ChapterSignatures | null {
	if (!isRecord(body) || !Array.isArray(body.signatories)) return null
	const { count } = body
	if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) return null
	const signatories: Signatory[] = []
	for (const s of body.signatories as unknown[]) {
		const name = isRecord(s) ? optionalText(s.name) : undefined
		if (!isRecord(s) || !name) return null
		const bio = [optionalText(s.title), optionalText(s.comment)].filter(Boolean).join(' — ')
		signatories.push({
			name,
			private: false,
			country: feed.country,
			bio: bio || undefined,
			date: ''
		})
	}
	// The public list can't be longer than the total it is part of.
	if (signatories.length > count) return null
	return { name: feed.name, count, signatories }
}

/** Reads every chapter feed; chapters whose feed fails are left out. */
export async function fetchChapterSignatures(
	fetchFn: typeof fetch,
	feeds: ChapterSignatureFeed[] = CHAPTER_SIGNATURE_FEEDS
): Promise<ChapterSignatures[]> {
	const results = await Promise.all(
		feeds.map(async (feed) => {
			try {
				const response = await fetchFn(feed.url, { signal: AbortSignal.timeout(FEED_TIMEOUT_MS) })
				if (!response.ok) throw new Error(`HTTP ${response.status}`)
				const chapter = parseChapterSignatures(feed, await response.json())
				if (!chapter) throw new Error('unexpected format')
				return chapter
			} catch (error) {
				console.warn(`Signature feed for ${feed.name} unavailable, leaving it out:`, error)
				return null
			}
		})
	)
	return results.filter((r) => r !== null)
}
