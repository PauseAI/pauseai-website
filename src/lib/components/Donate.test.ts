import { readFileSync } from 'fs'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Donate from './Donate.svelte'
import MonthlyDonate from './MonthlyDonate.svelte'
import StripeDonate from './StripeDonate.svelte'

const MEMBERSHIP_LINK = 'https://donate.stripe.com/6oU14n1RD0So1oGftCd7q01'

function stripeLinks(html: string): string[] {
	return [...html.matchAll(/href="(https:\/\/donate\.stripe\.com\/[^"]*)"/g)].map((m) =>
		m[1].replaceAll('&amp;', '&')
	)
}

describe('Donate', () => {
	it('tags every one-off Stripe donation link with the website as its source', () => {
		const links = stripeLinks(render(Donate).body)
		expect(links).toHaveLength(5)
		for (const link of links) {
			expect(new URL(link).searchParams.get('client_reference_id')).toBe('website')
		}
	})

	it('tags them with the source from the page link instead, when there is one', () => {
		const { body } = render(StripeDonate, { props: { source: 'newsletter-2026-12-22' } })
		const links = stripeLinks(body)
		expect(links).toHaveLength(5)
		for (const link of links) {
			expect(new URL(link).searchParams.get('client_reference_id')).toBe('newsletter-2026-12-22')
		}
	})

	it('does not show the membership payment link', () => {
		expect(render(Donate).body).not.toContain(MEMBERSHIP_LINK)
	})

	it('leaves the membership link untagged, as its client_reference_id is the Airtable record id', () => {
		for (const file of [
			'src/lib/components/onboarding/OnboardingFlow.svelte',
			'src/routes/submitted/+page.svelte'
		]) {
			const source = readFileSync(file, 'utf8')
			expect(source).toContain(`'${MEMBERSHIP_LINK}'`)
			expect(source).not.toContain('client_reference_id=website')
		}
	})

	it('offers only one-off giving until the server says monthly is available', () => {
		const { body } = render(Donate)
		expect(body).toContain('One-off donation by card')
		expect(body).not.toMatch(/monthly|a month/i)
	})
})

describe('MonthlyDonate', () => {
	const show = (initialCents: number | null = null) =>
		render(MonthlyDonate, { props: { source: 'website', initialCents } }).body
	const body = show()

	it('offers €5, €10, €22 and €50, and another amount', () => {
		const presets = [...body.matchAll(/<input type="radio"[^>]*value="(\d+)"/g)].map((m) => m[1])
		expect(presets).toEqual(['500', '1000', '2200', '5000'])
		expect(body).toContain('Other amount')
	})

	it('says on the button what will happen', () => {
		expect(body).toContain('Give €22 a month')
	})

	it('starts from the amount in the page link', () => {
		expect(show(500)).toContain('Give €5 a month')
		expect(show(3550)).toContain('Give €35.50 a month')
		expect(show(3550)).toContain('value="35.50"')
	})

	it('fixes the amount while the payment page is opening', () => {
		const props = { source: 'website', initialCents: null, submitting: true }
		const opening = render(MonthlyDonate, { props }).body
		expect(opening).toMatch(/<fieldset[^>]* disabled/)
		expect(opening).toContain('Opening payment page')
	})
})
