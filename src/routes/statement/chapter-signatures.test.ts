import { describe, expect, it } from 'vitest'
import {
	fetchChapterSignatures,
	parseChapterSignatures,
	type ChapterSignatureFeed
} from './chapter-signatures'

const FEED: ChapterSignatureFeed = {
	name: 'PauseAI France',
	country: 'France',
	url: 'https://example.org/signatures.json'
}

function fakeFetch(body: unknown, status = 200): typeof fetch {
	return () => Promise.resolve(new Response(JSON.stringify(body), { status }))
}

describe('parseChapterSignatures', () => {
	it('keeps the total, and lists public signatories under the chapter’s country', () => {
		const chapter = parseChapterSignatures(FEED, {
			count: 3,
			signatories: [
				{ name: 'Marie Curie', title: 'Physicienne', comment: 'Important' },
				{ name: 'Jean' }
			]
		})
		expect(chapter?.count).toBe(3)
		expect(chapter?.signatories).toEqual([
			{
				name: 'Marie Curie',
				private: false,
				country: 'France',
				bio: 'Physicienne — Important',
				date: ''
			},
			{ name: 'Jean', private: false, country: 'France', bio: undefined, date: '' }
		])
	})

	it('rejects a malformed feed', () => {
		expect(parseChapterSignatures(FEED, { count: '3', signatories: [] })).toBeNull()
		expect(parseChapterSignatures(FEED, { count: -1, signatories: [] })).toBeNull()
		expect(parseChapterSignatures(FEED, { count: 1, signatories: [{ name: '' }] })).toBeNull()
		expect(parseChapterSignatures(FEED, { count: 0, signatories: [{ name: 'A' }] })).toBeNull()
		expect(parseChapterSignatures(FEED, null)).toBeNull()
	})
})

describe('fetchChapterSignatures', () => {
	it('leaves out a chapter whose feed fails', async () => {
		expect(await fetchChapterSignatures(fakeFetch({}, 503), [FEED])).toEqual([])
	})

	it('reads a working feed', async () => {
		const chapters = await fetchChapterSignatures(fakeFetch({ count: 5, signatories: [] }), [FEED])
		expect(chapters).toEqual([{ name: 'PauseAI France', count: 5, signatories: [] }])
	})
})
