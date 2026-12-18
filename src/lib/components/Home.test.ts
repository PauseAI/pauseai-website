import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./Home.svelte', import.meta.url), 'utf8')

describe('Home', () => {
	it('puts the three "We…" blocks right under the hero, then stats, press, news, quotes, newsletter', () => {
		const order = [
			'm.home_risks_title()',
			'm.home_proposal_title()',
			'm.home_action_title()',
			'<Stats />',
			'<PressLogos />',
			'<LatestNews />',
			'<QuotesCarousel />',
			'<NewsletterSignup'
		].map((marker) => source.indexOf(marker))
		expect(order.every((index) => index >= 0)).toBe(true)
		expect(order).toEqual([...order].sort((a, b) => a - b))
	})

	it('describes the page with the hero copy', () => {
		expect(source).toContain("const title = 'Keep humans in control. Pause AI.'")
		expect(source).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
	})
})
