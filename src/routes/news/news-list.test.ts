import { describe, expect, it, vi } from 'vitest'
import type { DescriptivePost } from '$lib/types'
import { formatNewsDate, mergeNewsRows, siteNewsRows, substackNewsRows } from './news-list'

const noPicture = () => null

describe('news list', () => {
	it('lists only site posts flagged as news, with a date', () => {
		const posts: DescriptivePost[] = [
			{
				slug: 'news/statement',
				title: 'Statement',
				date: '2026-04-12',
				news: true,
				categories: []
			},
			{ slug: 'news/undated', title: 'Undated', news: true, categories: [] },
			{ slug: 'risks', title: 'Risks', date: '2024-01-01', categories: [] }
		]
		const rows = siteNewsRows(posts, noPicture)
		expect(rows).toEqual([
			{
				title: 'Statement',
				subtitle: '',
				date: '2026-04-12T00:00:00.000Z',
				href: '/news/statement',
				image: undefined,
				picture: null,
				source: 'site'
			}
		])
	})

	it('interleaves site posts and Substack posts by date, newest first', () => {
		const site = siteNewsRows(
			[
				{
					slug: 'news/a',
					title: 'A',
					date: '2026-02-28',
					news: true,
					image: '/a.jpg',
					categories: []
				},
				{ slug: 'news/b', title: 'B', date: '2026-06-25', news: true, categories: [] }
			],
			noPicture
		)
		const substack = substackNewsRows([
			{
				title: 'S1',
				subtitle: '',
				date: '2026-08-09T19:27:06.067Z',
				url: 'https://x/p/s1',
				image: 'https://img/1'
			},
			{ title: 'S2', subtitle: '', date: '2026-03-05T10:00:00.000Z', url: 'https://x/p/s2' }
		])
		const rows = mergeNewsRows(site, substack)
		expect(rows.map((r) => [r.title, r.source])).toEqual([
			['S1', 'substack'],
			['B', 'site'],
			['S2', 'substack'],
			['A', 'site']
		])
		expect(rows.find((r) => r.title === 'S2')?.image).toBeUndefined()
		expect(rows.find((r) => r.title === 'A')?.image).toBe('/a.jpg')
	})

	it('keeps the site posts when Substack returns nothing', () => {
		const site = siteNewsRows(
			[{ slug: 'news/a', title: 'A', date: '2026-02-28', news: true, categories: [] }],
			noPicture
		)
		expect(mergeNewsRows(site, substackNewsRows([]))).toHaveLength(1)
	})

	it('lists each link once', () => {
		const row = substackNewsRows([
			{ title: 'S', subtitle: '', date: '2026-01-01T00:00:00.000Z', url: 'https://x/p/s' }
		])
		expect(mergeNewsRows(row, row)).toHaveLength(1)
	})

	it("shows the date as written, whatever the reader's time zone", () => {
		vi.stubEnv('TZ', 'America/New_York')
		try {
			expect(formatNewsDate('2026-02-28T00:00:00.000Z')).toBe('February 28, 2026')
		} finally {
			vi.unstubAllEnvs()
		}
	})
})
