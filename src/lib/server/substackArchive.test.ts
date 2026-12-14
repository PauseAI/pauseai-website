import { describe, expect, it, vi } from 'vitest'
import { dropBrokenCovers, fetchSubstackArchive, getSubstackPosts } from './substackArchive'

function archivePost(n: number, extra: Record<string, unknown> = {}) {
	return {
		title: `Post ${n}`,
		subtitle: `Subtitle ${n}`,
		post_date: `2026-0${n}-01T10:00:00.000Z`,
		canonical_url: `https://pauseai.substack.com/p/post-${n}`,
		cover_image: `https://img.example/${n}.jpg`,
		audience: 'everyone',
		...extra
	}
}

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json' }
	})
}

/** A fetch stand-in that answers by URL; `respond` may throw to simulate a network error */
function mockFetch(respond: (url: string) => Response) {
	const mock = vi.fn((input: string | URL | Request) =>
		Promise.resolve().then(() => respond(input instanceof Request ? input.url : input.toString()))
	)
	return { mock, fetchFn: mock as unknown as typeof fetch }
}

describe('fetchSubstackArchive', () => {
	it('follows nextCursor until the archive ends', async () => {
		const { mock, fetchFn } = mockFetch((url) => {
			if (!url.includes('cursor='))
				return jsonResponse({ posts: [archivePost(3)], nextCursor: 'c1' })
			if (url.includes('cursor=c1'))
				return jsonResponse({ posts: [archivePost(2)], nextCursor: 'c2' })
			return jsonResponse({ posts: [archivePost(1)], nextCursor: null })
		})
		const posts = await fetchSubstackArchive(fetchFn)
		expect(posts.map((p) => p.title)).toEqual(['Post 3', 'Post 2', 'Post 1'])
		expect(mock).toHaveBeenCalledTimes(3)
		expect(posts[0]).toEqual({
			title: 'Post 3',
			subtitle: 'Subtitle 3',
			date: '2026-03-01T10:00:00.000Z',
			url: 'https://pauseai.substack.com/p/post-3',
			image: 'https://img.example/3.jpg'
		})
	})

	it('lists a post once when it repeats across pages, and stops if the cursor stops moving', async () => {
		const { mock, fetchFn } = mockFetch(() =>
			jsonResponse({ posts: [archivePost(1)], nextCursor: 'same' })
		)
		const posts = await fetchSubstackArchive(fetchFn)
		expect(posts).toHaveLength(1)
		expect(mock).toHaveBeenCalledTimes(2)
	})

	it('links only to https pages on pauseai.substack.com, otherwise to the slug there', async () => {
		const { fetchFn } = mockFetch(() =>
			jsonResponse({
				posts: [
					archivePost(1, { canonical_url: 'javascript:alert(1)', slug: 'one' }),
					archivePost(2, { canonical_url: 'https://evil.example/p/two', slug: 'two' }),
					archivePost(3, { canonical_url: 'http://pauseai.substack.com/p/three', slug: 'three' }),
					archivePost(4, { canonical_url: 'not a url', slug: 'four' }),
					archivePost(5, { canonical_url: 'javascript:alert(1)', slug: null }),
					archivePost(6)
				]
			})
		)
		const posts = await fetchSubstackArchive(fetchFn)
		expect(posts.map((p) => p.url)).toEqual([
			'https://pauseai.substack.com/p/one',
			'https://pauseai.substack.com/p/two',
			'https://pauseai.substack.com/p/three',
			'https://pauseai.substack.com/p/four',
			'https://pauseai.substack.com/p/post-6'
		])
	})

	it('skips paid posts and posts without a title, date or link', async () => {
		const { fetchFn } = mockFetch(() =>
			jsonResponse({
				posts: [
					archivePost(1, { audience: 'only_paid' }),
					archivePost(6, { audience: 'founding' }),
					archivePost(7, { audience: 'only_free', slug: 'free', canonical_url: null }),
					archivePost(2, { title: null }),
					archivePost(3, { post_date: 'not a date' }),
					archivePost(4, { canonical_url: null, slug: 'from-slug' }),
					archivePost(5, { canonical_url: null, slug: null })
				]
			})
		)
		const posts = await fetchSubstackArchive(fetchFn)
		expect(posts.map((p) => p.url)).toEqual([
			'https://pauseai.substack.com/p/free',
			'https://pauseai.substack.com/p/from-slug'
		])
	})

	it('throws when the first page fails', async () => {
		const { fetchFn } = mockFetch(() => jsonResponse({}, 500))
		await expect(fetchSubstackArchive(fetchFn)).rejects.toThrow('500')
	})

	it('keeps earlier pages when a later one fails', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
		const { fetchFn } = mockFetch((url) =>
			url.includes('cursor=')
				? jsonResponse({}, 500)
				: jsonResponse({ posts: [archivePost(1)], nextCursor: 'c1' })
		)
		expect(await fetchSubstackArchive(fetchFn)).toHaveLength(1)
		errorSpy.mockRestore()
	})
})

describe('dropBrokenCovers', () => {
	it('keeps covers that load as images and drops the rest', async () => {
		const { mock, fetchFn } = mockFetch((url) => {
			if (url.endsWith('ok.jpg'))
				return new Response(null, { headers: { 'content-type': 'image/jpeg' } })
			if (url.endsWith('forbidden.jpg'))
				return new Response(null, { status: 403, headers: { 'content-type': 'application/xml' } })
			if (url.endsWith('html.jpg'))
				return new Response(null, { headers: { 'content-type': 'text/html' } })
			throw new Error('network down')
		})
		const base = { title: 't', subtitle: '', date: '2026-01-01T00:00:00.000Z', url: 'u' }
		const posts = await dropBrokenCovers(
			[
				{ ...base, image: 'https://x/ok.jpg' },
				{ ...base, image: 'https://x/forbidden.jpg' },
				{ ...base, image: 'https://x/html.jpg' },
				{ ...base, image: 'https://x/throws.jpg' },
				{ ...base }
			],
			fetchFn
		)
		expect(posts.map((p) => p.image)).toEqual([
			'https://x/ok.jpg',
			undefined,
			undefined,
			undefined,
			undefined
		])
		// Posts without a cover aren't checked
		expect(mock).toHaveBeenCalledTimes(4)
	})
})

describe('getSubstackPosts', () => {
	it('returns [] instead of throwing when Substack is down', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
		const { fetchFn } = mockFetch(() => {
			throw new Error('ENOTFOUND')
		})
		expect(await getSubstackPosts(fetchFn)).toEqual([])
		errorSpy.mockRestore()
	})
})
