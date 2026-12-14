/**
 * Reads every post in PauseAI's Substack through its public archive API, for the /news list.
 * No key: the same endpoint pauseai.substack.com/archive uses. It pages with a cursor
 * (`nextCursor`), 12 posts a page; `offset` is refused.
 */

const ARCHIVE_URL = 'https://pauseai.substack.com/api/v1/archive?sort=new'
/** Stops a runaway loop if the API keeps returning a cursor (42 posts was 4 pages in Dec 2026). */
const MAX_PAGES = 50
const REQUEST_TIMEOUT_MS = 10_000
const IMAGE_CHECK_TIMEOUT_MS = 5_000
const IMAGE_CHECK_CONCURRENCY = 8

export type SubstackPost = {
	title: string
	subtitle: string
	/** ISO date */
	date: string
	url: string
	/** Cover image URL, only when it was checked to load */
	image?: string
}

type ArchivePost = {
	title?: string | null
	subtitle?: string | null
	description?: string | null
	post_date?: string | null
	canonical_url?: string | null
	slug?: string | null
	cover_image?: string | null
	audience?: string | null
}

type ArchivePage = { posts?: ArchivePost[]; nextCursor?: string | null }

const PUBLICATION_HOST = 'pauseai.substack.com'

/** The post's link: its canonical URL only when it is https on PauseAI's Substack, else built from the slug */
function postUrl(post: ArchivePost): string | null {
	if (post.canonical_url) {
		try {
			const url = new URL(post.canonical_url)
			if (url.protocol === 'https:' && url.hostname === PUBLICATION_HOST) return url.href
		} catch {
			// Not a URL: fall back to the slug
		}
	}
	return post.slug ? `https://${PUBLICATION_HOST}/p/${encodeURIComponent(post.slug)}` : null
}

function toPost(post: ArchivePost): SubstackPost | null {
	const url = postUrl(post)
	if (!post.title || !post.post_date || !url) return null
	const date = new Date(post.post_date)
	if (Number.isNaN(date.getTime())) return null
	return {
		title: post.title,
		subtitle: post.subtitle || post.description || '',
		date: date.toISOString(),
		url,
		image: post.cover_image || undefined
	}
}

/** All posts in the archive, newest first. Throws if the first page fails; a later page failing keeps what came before. */
export async function fetchSubstackArchive(fetchFn: typeof fetch = fetch): Promise<SubstackPost[]> {
	const posts: SubstackPost[] = []
	const seen = new Set<string>()
	let cursor: string | null | undefined
	for (let page = 0; page < MAX_PAGES; page++) {
		const url = cursor ? `${ARCHIVE_URL}&cursor=${encodeURIComponent(cursor)}` : ARCHIVE_URL
		let body: ArchivePage
		try {
			const response = await fetchFn(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
			if (!response.ok) throw new Error(`Substack archive returned ${response.status}`)
			body = (await response.json()) as ArchivePage
		} catch (error) {
			if (page === 0) throw error
			console.error('Substack archive: stopped at page', page + 1, error)
			break
		}
		const pagePosts = body.posts ?? []
		for (const post of pagePosts) {
			// Paid posts would land readers on a paywall; PauseAI's are all free today. Free subscriber-only posts stay.
			if (post.audience === 'only_paid' || post.audience === 'founding') continue
			const parsed = toPost(post)
			// A post repeated across a page boundary would give the /news list a duplicate key
			if (parsed && !seen.has(parsed.url)) {
				seen.add(parsed.url)
				posts.push(parsed)
			}
		}
		// Stop when the archive ends, or if the cursor stops moving
		if (!body.nextCursor || body.nextCursor === cursor || pagePosts.length === 0) break
		cursor = body.nextCursor
	}
	return posts
}

/** Whether `url` answers with an image. Some old Substack covers now return 403. */
async function imageLoads(url: string, fetchFn: typeof fetch): Promise<boolean> {
	try {
		const response = await fetchFn(url, {
			method: 'HEAD',
			signal: AbortSignal.timeout(IMAGE_CHECK_TIMEOUT_MS)
		})
		return response.ok && (response.headers.get('content-type') ?? '').startsWith('image/')
	} catch {
		return false
	}
}

/** Drops cover images that don't load, so their rows fall back to the PauseAI symbol. */
export async function dropBrokenCovers(
	posts: SubstackPost[],
	fetchFn: typeof fetch = fetch
): Promise<SubstackPost[]> {
	const result = posts.map((post) => ({ ...post }))
	let next = 0
	async function worker() {
		while (next < result.length) {
			const post = result[next++]
			if (post.image && !(await imageLoads(post.image, fetchFn))) delete post.image
		}
	}
	await Promise.all(Array.from({ length: IMAGE_CHECK_CONCURRENCY }, worker))
	return result
}

/** The archive with working covers, or [] if Substack can't be read: the build must not fail on it. */
export async function getSubstackPosts(fetchFn: typeof fetch = fetch): Promise<SubstackPost[]> {
	try {
		return await dropBrokenCovers(await fetchSubstackArchive(fetchFn), fetchFn)
	} catch (error) {
		console.error('Substack archive could not be read; /news lists site posts only:', error)
		return []
	}
}
