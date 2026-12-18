import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./Home.svelte', import.meta.url), 'utf8')

describe('Home', () => {
	it('puts the three "We…" blocks right under the hero, then stats, press, news, quotes, the join form', () => {
		const order = [
			'm.home_risks_title()',
			'm.home_proposal_title()',
			'm.home_action_title()',
			'<Stats />',
			'<PressLogos />',
			'<LatestNews />',
			'<QuotesCarousel />',
			'<OnboardingFlow'
		].map((marker) => source.indexOf(marker))
		expect(order.every((index) => index >= 0)).toBe(true)
		expect(order).toEqual([...order].sort((a, b) => a - b))
	})

	it('ends with the /join signup form instead of the newsletter signup', () => {
		expect(source).toContain('>Join the movement</h2>')
		expect(source).toContain(
			"import OnboardingFlow from '$lib/components/onboarding/OnboardingFlow.svelte'"
		)
		expect(source).not.toContain('NewsletterSignup')
		// Without JavaScript, or before the form mounts, there is still a way to sign up.
		expect(source).toContain('<Link href="/join">')
	})

	it('describes the page with the hero copy', () => {
		expect(source).toContain("const title = 'Keep humans in control. Pause AI.'")
		expect(source).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
	})
})
