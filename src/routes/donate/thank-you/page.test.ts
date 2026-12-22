import { render } from 'svelte/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('$app/state', () => ({ page: { url: new URL('https://pauseai.info/donate/thank-you') } }))

const { load, prerender } = await import('./+page')
const { default: Page } = await import('./+page.svelte')

/** The page as the server sends it, before any script runs. */
function show(query: string) {
	const url = new URL(`https://pauseai.info/donate/thank-you${query}`)
	const data = load({ url } as never) as { oneOff: boolean }
	return render(Page, { props: { data } as never })
}

describe('/donate/thank-you', () => {
	// Built ahead of time, the page couldn't know its query, so a one-off donor would see the
	// monthly wording until scripts ran.
	it('is rendered per request', () => {
		expect(prerender).toBe(false)
	})

	it('thanks a one-off donor and invites them to join, with nothing about monthly giving', () => {
		const { body } = show('?type=one-off')
		expect(body).toMatch(/<h1[^>]*>Thank you for your donation<\/h1>/)
		expect(body).toMatch(/href="[^"]*\/join"/)
		expect(body).not.toMatch(/repeat|cancel|month/i)
	})

	it.each(['', '?type=', '?type=monthly', '?type=One-off', '?type=<b>hello</b>'])(
		'shows the monthly message for %j, and none of the address',
		(query) => {
			const { body } = show(query)
			expect(body).toContain('Thank you for giving monthly')
			expect(body).toContain('repeats every month until you cancel it')
			expect(body).not.toContain('hello')
		}
	)

	it.each(['', '?type=one-off'])('stays out of search engines with %j', (query) => {
		expect(show(query).head).toContain('<meta name="robots" content="noindex"')
	})
})
