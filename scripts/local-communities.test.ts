import { describe, expect, it } from 'vitest'
import {
	buildPrBody,
	fetchChapterCommunities,
	mergeChapterCommunities,
	parseChapterFeed,
	type ChapterCommunity,
	type ChapterFeed,
	type RawCommunity
} from './utils/local-communities'

const FEED: ChapterFeed = { chapter: 'France', url: 'https://example.org/groups.json' }
const GROUP = { name: 'Lyon', lat: 45.76, lon: 4.84, link: 'https://pauseia.fr/fr/groupes-locaux' }
const PARIS: RawCommunity = {
	name: 'Paris',
	lat: 48.86,
	lon: 2.35,
	link: 'https://pauseia.fr/fr/groupes-locaux',
	parent_name: 'France'
}
const BERLIN: RawCommunity = {
	name: 'Berlin',
	lat: 52.52,
	lon: 13.405,
	link: 'https://www.pause-ai.de/berlin',
	parent_name: 'Germany'
}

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
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, lat: 91 }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, lon: 181 }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, name: ' ' }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [{ ...GROUP, link: 'javascript:x' }] })).toBeNull()
		expect(parseChapterFeed(FEED, { communities: [] })).toBeNull()
		expect(parseChapterFeed(FEED, 'nope')).toBeNull()
	})
})

describe('fetchChapterCommunities', () => {
	it('skips a chapter whose feed fails or is malformed', async () => {
		expect((await fetchChapterCommunities(fakeFetch({}, 500), [FEED])).size).toBe(0)
		expect((await fetchChapterCommunities(fakeFetch({ communities: [] }), [FEED])).size).toBe(0)
		const throwingFetch = () => Promise.reject(new Error('offline'))
		expect((await fetchChapterCommunities(throwingFetch, [FEED])).size).toBe(0)
	})

	it('returns the validated groups of a working feed', async () => {
		const result = await fetchChapterCommunities(
			fakeFetch({ chapter: 'France', communities: [GROUP] }),
			[FEED]
		)
		expect(result.get('France')).toEqual([{ ...GROUP, parent_name: 'France' }])
	})

	it('supports German chapter feeds', async () => {
		const germany: ChapterFeed = {
			chapter: 'Germany',
			url: 'https://www.pause-ai.de/api/local-groups'
		}
		const result = await fetchChapterCommunities(
			fakeFetch({
				chapter: 'Germany',
				communities: [{ name: 'Berlin', lat: 52.52, lon: 13.405, link: BERLIN.link }]
			}),
			[germany]
		)
		expect(result.get('Germany')).toEqual([{ ...BERLIN, parent_name: 'Germany' }])
	})
})

describe('mergeChapterCommunities', () => {
	it('replaces only the fed chapter, preserving other chapters and order', () => {
		const existing = [BERLIN, PARIS]
		const feed = new Map<string, ChapterCommunity[]>([
			[
				'France',
				[
					{ ...PARIS, parent_name: 'France', lat: 48.85 },
					{ ...GROUP, parent_name: 'France' }
				]
			]
		])
		const { communities, changes } = mergeChapterCommunities(existing, feed)
		expect(communities).toEqual([
			BERLIN,
			{ ...PARIS, lat: 48.85 },
			{ ...GROUP, parent_name: 'France' }
		])
		expect(
			changes.map((c) => `${c.kind}:${'community' in c ? c.community.name : c.after.name}`)
		).toEqual(['updated:Paris', 'added:Lyon'])
	})

	it('removes groups the feed no longer lists', () => {
		const { communities, changes } = mergeChapterCommunities(
			[PARIS],
			new Map([['France', [{ ...GROUP, parent_name: 'France' }]]])
		)
		expect(communities).toEqual([{ ...GROUP, parent_name: 'France' }])
		expect(changes).toMatchObject([
			{ kind: 'removed', community: { name: 'Paris' } },
			{ kind: 'added', community: { name: 'Lyon' } }
		])
	})

	it('keeps the static list when no feed was available', () => {
		const existing = [BERLIN, PARIS]
		const { communities, changes } = mergeChapterCommunities(existing, new Map())
		expect(communities).toEqual(existing)
		expect(changes).toEqual([])
	})
})

describe('buildPrBody', () => {
	it('lists the changes and falls back to a no-changes note', () => {
		expect(buildPrBody([])).toContain('No changes')
		const body = buildPrBody([
			{ kind: 'added', chapter: 'France', community: { ...GROUP, parent_name: 'France' } },
			{ kind: 'removed', chapter: 'France', community: PARIS }
		])
		expect(body).toContain('| France | Lyon | added |')
		expect(body).toContain('| France | Paris | removed |')
	})
})
