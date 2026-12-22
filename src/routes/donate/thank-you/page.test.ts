import { render } from 'svelte/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const env: Record<string, string | undefined> = {}
const PORTAL_URL = 'https://billing.stripe.com/p/login/example'

vi.mock('$app/state', () => ({ page: { url: new URL('https://pauseai.info/donate/thank-you') } }))

vi.mock('$app/environment', () => ({ dev: false, browser: false }))
vi.mock('$env/dynamic/private', () => ({ env }))

const { load, prerender } = await import('./+page.server')
const { default: Page } = await import('./+page.svelte')

/** What a reader sees of some HTML. */
const text = (html: string) =>
	html
		.replace(/<!--.*?-->|<svg.*?<\/svg>|<[^>]+>/gs, '')
		.replace(/\s+/g, ' ')
		.replace(/ \./g, '.')

const JOIN = "Want to do more? Join PauseAI and we'll help you find a way to take part."

/** The page as the server sends it, before any script runs. */
function show(query: string) {
	const url = new URL(`https://pauseai.info/donate/thank-you${query}`)
	const data: unknown = load({ url } as never)
	return render(Page, { props: { data } as never })
}

function turnMonthlyOn() {
	Object.assign(env, {
		STRIPE_DONATIONS_KEY: 'rk_live_example',
		STRIPE_MONTHLY_DONATION_PRODUCT: 'prod_monthly',
		STRIPE_PORTAL_LOGIN_URL: PORTAL_URL
	})
}

beforeEach(() => {
	for (const key of Object.keys(env)) delete env[key]
})

describe('/donate/thank-you', () => {
	// Built ahead of time, the page couldn't know its query, so a one-off donor would see the
	// monthly wording until scripts ran.
	it('is rendered per request', () => {
		expect(prerender).toBe(false)
	})

	it('thanks a one-off donor and invites them to join, not mentioning monthly while it is off', () => {
		const { body } = show('?type=one-off')
		expect(body).toMatch(/<h1[^>]*>Thank you for your donation<\/h1>/)
		expect(text(body)).toContain(
			'Your gift supports the people building public demand for a pause on dangerous AI development.'
		)
		expect(text(body)).toContain(JOIN)
		expect(body).toMatch(/href="[^"]*\/join"/)
		expect(body).not.toContain('contact@')
		expect(body).not.toMatch(/repeat|cancel|month/i)
	})

	it('suggests giving monthly to a one-off donor while it is on offer', () => {
		turnMonthlyOn()
		const { body } = show('?type=one-off')
		expect(text(body)).toContain('You can also give monthly, which helps us plan ahead.')
		expect(body).toMatch(/href="[^"]*\/donate\?monthly=22"/)
		expect(body).not.toMatch(/repeat|cancel/i)
	})

	it('shows a monthly donor how to cancel, even with new monthly giving off', () => {
		turnMonthlyOn()
		delete env.STRIPE_DONATIONS_KEY
		expect(show('').body).toContain(`href="${PORTAL_URL}"`)
	})

	it.each(['', '?type=', '?type=monthly', '?type=One-off', '?type=<b>hello</b>'])(
		'shows the monthly message for %j, and none of the address',
		(query) => {
			const { body } = show(query)
			expect(body).toContain('Thank you for giving monthly')
			expect(body).toContain('repeats every month until you cancel it')
			expect(text(body)).toContain('You can cancel at any time.')
			expect(text(body)).toContain(JOIN)
			expect(body).not.toContain('contact@')
			expect(body).not.toContain('hello')
		}
	)

	it.each(['', '?type=one-off'])('stays out of search engines with %j', (query) => {
		expect(show(query).head).toContain('<meta name="robots" content="noindex"')
	})
})
