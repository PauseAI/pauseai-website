import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./Home.svelte', import.meta.url), 'utf8')

describe('Home', () => {
	it('puts the three "We…" blocks right under the hero, then stats, press, quotes, the join form, upcoming events, latest news', () => {
		const order = [
			'm.home_risks_title()',
			'm.home_proposal_title()',
			'm.home_action_title()',
			'<Stats />',
			'<PressLogos />',
			'<QuotesCarousel />',
			'<OnboardingFlow',
			'>Upcoming events</h2>',
			'<LatestNews />'
		].map((marker) => source.indexOf(marker))
		expect(order.every((index) => index >= 0)).toBe(true)
		expect(order).toEqual([...order].sort((a, b) => a - b))
	})

	it('ends with the /join signup form instead of the newsletter signup', () => {
		expect(source).toContain('>Join the movement</h2>')
		// Mounted only once the reader is near it, and its code fetched only then.
		expect(source).toMatch(
			/\{#if joinFormNear\}\s*\{#await import\('\$lib\/components\/onboarding\/OnboardingFlow\.svelte'\)\}[\s\S]*?<OnboardingFlow \/>[\s\S]*?\{:else\}\s*\{@render joinLink\(\)\}\s*\{\/if\}/
		)
		expect(source).not.toMatch(/^\s*import OnboardingFlow/m)
		expect(source).not.toContain('NewsletterSignup')
		// Without JavaScript, or before the form mounts, there is still a way to sign up.
		expect(source).toContain('<Link href="/join">')
	})

	it('lists the next four events, loaded when near, with a link to all of them', () => {
		expect(source).toMatch(
			/\{#if eventsNear\}\s*<EventsCalendar limit=\{4\} showLinks=\{false\} \/>\s*\{\/if\}/
		)
		expect(source).toContain('<Link href="/events">See all events</Link>')
	})

	it('describes the page with the hero copy', () => {
		expect(source).toContain("const title = 'Keep humans in control. Pause AI.'")
		expect(source).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
	})
})
