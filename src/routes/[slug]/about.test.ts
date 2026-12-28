import { render } from 'svelte/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { notableSignatories } from '../statement/notable'

const page = {
	url: new URL('https://pauseai.info/about'),
	data: {} as { nationalChapterCount?: number; signatureCount?: number }
}
vi.mock('$app/state', () => ({ page }))
vi.mock('$lib/server/nationalGroups', () => ({ getNationalGroupsForBuild: () => [] }))
vi.mock('./load-post.server', () => ({ loadPostAssets: () => ({}) }))

const { load } = await import('./+page.server')
const { default: AboutPost } = await import('../../posts/about.md')

const loadPage = async (slug: string, fetch: () => Promise<Response>) =>
	(await load({ params: { slug }, fetch } as never)) as Record<string, unknown>

/** The page's HTML, with whitespace collapsed */
const html = (data: typeof page.data) => {
	page.data = data
	return render(AboutPost).body.replace(/\s+/g, ' ')
}

/** Text as it appears in server-rendered HTML */
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

describe('/about load', () => {
	beforeEach(() => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
	})

	it('passes on the number of signatures, not the signatories', async () => {
		const data = await loadPage('about', () =>
			Promise.resolve(Response.json({ signatories: [{ name: 'Ada Example' }], totalCount: 4588 }))
		)
		expect(data.signatureCount).toBe(4588)
		expect(JSON.stringify(data)).not.toContain('Ada Example')
		expect(data).toHaveProperty('nationalChapterCount')
	})

	it.each<[string, () => Promise<Response>]>([
		[
			'the list is the fallback one',
			() => Promise.resolve(Response.json({ signatories: [], totalCount: 0 }))
		],
		['the answer is an error', () => Promise.resolve(new Response('Oops', { status: 500 }))],
		["the answer isn't JSON", () => Promise.resolve(new Response('Oops'))],
		['the request fails', () => Promise.reject(new Error('offline'))]
	])('loads without a count when %s', async (_, fetch) => {
		expect((await loadPage('about', fetch)).signatureCount).toBeUndefined()
	})

	it('reads no signatures for other pages', async () => {
		const fetch = vi.fn<() => Promise<Response>>()
		await loadPage('press', fetch)
		expect(fetch).not.toHaveBeenCalled()
	})
})

describe('/about page', () => {
	it('rounds the signature count down to the hundred', () => {
		expect(html({ signatureCount: 4588 })).toContain(
			'More than 4,500 people have signed the <a href="/statement"'
		)
	})

	it('stays true when the count is an exact hundred', () => {
		expect(html({ signatureCount: 4500 })).toContain('More than 4,400 people have signed')
	})

	it('reads properly without a count', () => {
		const body = html({})
		expect(body).toContain('People around the world have signed the <a href="/statement"')
		expect(body).not.toMatch(/more than (0|undefined|NaN)/i)
	})

	it('names every notable signatory with what makes them notable', () => {
		const body = html({})
		expect(notableSignatories.length).toBeGreaterThan(0)
		for (const { name, distinction } of notableSignatories) {
			expect(body).toContain(escape(`${name} (${distinction})`))
		}
	})

	it('gives the live number of national chapters', () => {
		expect(html({ nationalChapterCount: 17 })).toContain('national chapters in 17 countries')
	})
})
