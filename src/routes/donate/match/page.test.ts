import { render } from 'svelte/server'
import { describe, expect, it, vi } from 'vitest'
import { monthlyCentsFromLink } from '$lib/monthlyDonation'

vi.mock('$app/state', () => ({ page: { url: new URL('https://pauseai.info/donate/match') } }))

const { default: Page } = await import('./+page.svelte')
const { default: MatchButtons } = await import('./MatchButtons.svelte')
// Loads every post, which is too slow to do inside a test.
const { GET } = await import('$api/posts/+server')

/** The donate links in some HTML, in order. */
function donateLinks(html: string) {
	return [...html.matchAll(/href="([^"]*\/donate\?[^"]*)"/g)].map(
		([, href]) => new URL(href.replaceAll('&amp;', '&'), 'https://pauseai.info')
	)
}

describe('/donate/match', () => {
	// What the server sends, so what a visitor without JavaScript gets.
	const { head, body } = render(Page)

	it('links each amount to /donate, tagged as coming from this page', () => {
		const links = donateLinks(body)
		expect(links.map((link) => link.searchParams.get('monthly'))).toEqual([
			'22',
			'45',
			'105',
			'215'
		])
		for (const link of links) {
			expect(link.pathname).toBe('/donate')
			expect(link.searchParams.get('source')).toBe('match')
		}
	})

	it('only links to amounts /donate accepts', () => {
		for (const link of donateLinks(body)) {
			expect(monthlyCentsFromLink(link.searchParams.get('monthly'))).not.toBeNull()
		}
	})

	it('does not suggest that payments start later than today', () => {
		expect(body).toContain('Match it with a monthly gift to PauseAI')
		expect(body).not.toContain('2027')
	})

	it('says what each amount is for', () => {
		for (const text of [
			'Give €22 a month',
			'I pay for both ChatGPT and Claude: give €45 a month',
			'I pay for Claude Max or ChatGPT Pro: give €105 a month',
			"I'm on the top Claude or ChatGPT plan: give €215 a month"
		]) {
			expect(body).toContain(text)
		}
	})

	it('has a title, description and image for link previews', () => {
		expect(head).toContain('<meta property="og:title" content="Match your AI subscription"')
		expect(head).toMatch(/<meta property="og:description" content="[^"]+"/)
		expect(head).toMatch(/<meta property="og:image" content="[^"]+\/Cover\.jpg"/)
	})
})

describe('the list of pages', () => {
	it('includes /donate/match, so the sitemap and the site search do too', async () => {
		const pages = (await (await GET({} as never)).json()) as { slug: string; title: string }[]
		expect(pages.find((page) => page.slug === 'donate/match')?.title).toBe(
			'Match your AI subscription'
		)
	})
})

describe('the buttons on /donate/match', () => {
	it('pass on the source they are given', () => {
		const { body } = render(MatchButtons, { props: { source: 'x-2026-12-22' } })
		const links = donateLinks(body)
		expect(links).toHaveLength(4)
		for (const link of links) expect(link.searchParams.get('source')).toBe('x-2026-12-22')
	})
})
