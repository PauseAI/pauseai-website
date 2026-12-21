import { readFileSync } from 'fs'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Donate from './Donate.svelte'
import MonthlyDonate from './MonthlyDonate.svelte'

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
	const { body } = render(MonthlyDonate)

	it('offers €5, €10, €22 and €50, and another amount', () => {
		const presets = [...body.matchAll(/<input type="radio"[^>]*value="(\d+)"/g)].map((m) => m[1])
		expect(presets).toEqual(['500', '1000', '2200', '5000'])
		expect(body).toContain('Other amount')
	})

	it('says on the button what will happen', () => {
		expect(body).toContain('Give €10 a month')
	})
})
