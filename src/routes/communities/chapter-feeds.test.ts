import { describe, expect, it } from 'vitest'
import { fetchChapterCommunities, parseChapterFeed, type ChapterFeed } from './chapter-feeds'
import { buildCommunities } from './communities'

const FEED: ChapterFeed = { chapter: 'France', url: 'https://example.org/groups.json' }
const GROUP = { name: 'Lyon', lat: 45.76, lon: 4.84, link: 'https://pauseia.fr/fr/groupes-locaux' }

function fakeFetch(body: unknown, status = 200): typeof fetch {
	return () => Promise.resolve(new Response(JSON.stringify(body), { status }))
}

describe('parseChapterFeed', () => {
	it('keeps well-formed groups under the chapter', () => {
		expect(parseChapterFeed(FEED, { chapter: 'France', communities: [GROUP] })).toEqual([
			{ ...GROUP, parent_name: 'France' }
		])
	})

	it('rejects the whole feed on a malformed group or an empty list', () => {
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, lat: '45' }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, link: 'javascript:x' }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [] })).toBeNull()
		expect(parseChapterFeed(FEED, 'nope')).toBeNull()
	})
})

describe('fetchChapterCommunities', () => {
	it('skips a chapter whose feed fails', async () => {
		const result = await fetchChapterCommunities(fakeFetch({}, 500), [FEED])
		expect(result.size).toBe(0)
	})
})

describe('buildCommunities', () => {
	const french = (list: ReturnType<typeof buildCommunities>) =>
		list.filter((c) => c.type === 'local' && c.country === 'France').map((c) => c.name)

	it('replaces a fed chapter’s static groups with its feed', async () => {
		const feed = await fetchChapterCommunities(fakeFetch({ communities: [GROUP] }), [FEED])
		expect(french(buildCommunities(feed))).toEqual(['Lyon'])
	})

	it('keeps the static list when the feed is unavailable', () => {
		expect(french(buildCommunities()).length).toBeGreaterThan(1)
	})
})
