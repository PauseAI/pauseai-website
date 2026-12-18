import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./Home.svelte', import.meta.url), 'utf8')

describe('Home', () => {
	it('orders the sections below the hero: stats, press, news, quotes, take action, newsletter', () => {
		const order = [
			'<Stats />',
			'<PressLogos />',
			'<LatestNews />',
			'<QuotesCarousel />',
			'm.home_action_title()',
			'<NewsletterSignup'
		].map((marker) => source.indexOf(marker))
		expect(order.every((index) => index >= 0)).toBe(true)
		expect(order).toEqual([...order].sort((a, b) => a - b))
	})

	it('drops the risks and proposal blocks, which the hero section now covers', () => {
		expect(source).not.toContain('home_risks_')
		expect(source).not.toContain('home_proposal_')
	})

	it('describes the page with the hero copy', () => {
		expect(source).toContain("const title = 'Keep humans in control. Pause AI.'")
		expect(source).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
	})
})
