import { existsSync } from 'fs'
import { fileURLToPath } from 'url'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Hero from './Hero.svelte'

const html = render(Hero).body.replace(/\s+/g, ' ')

function linksTo(href: string, label: string): boolean {
	const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	return new RegExp(`<a\\b[^>]*href="${href}"[^>]*>(?:\\s|<!--[^>]*-->)*${escaped}\\b`).test(html)
}

describe('Hero', () => {
	it('leads with the redesign headline and calls to action', () => {
		expect(html).toMatch(
			/Keep humans in control\.<br\s*\/?><span class="nowrap[^"]*"><em[^>]*>Pause<\/em> AI\.<\/span>/
		)
		expect(linksTo('/join', 'Join the movement')).toBe(true)
		expect(linksTo('/donate', 'Donate')).toBe(true)
	})

	it('says what the problem is and what we ask for', () => {
		expect(html).toContain('We understand the risks. We have solutions.')
		expect(html).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
		expect(html).toContain(
			"We call for an international pause in the development of advanced AI until it's safe and under democratic control."
		)
		expect(linksTo('/xrisk', 'Why pause')).toBe(true)
		expect(linksTo('/proposal', 'Our proposal')).toBe(true)
	})

	it('links only to pages that exist', () => {
		for (const page of ['join', 'donate', 'xrisk', 'proposal']) {
			const post = fileURLToPath(new URL(`../../posts/${page}.md`, import.meta.url))
			expect(existsSync(post), post).toBe(true)
		}
	})

	it('illustrates the cards with the redesign photos, described by alt text', () => {
		expect(html).toContain(
			'alt="A TV crew films an interview with a PauseAI protester on Whitehall, London, September 2026"'
		)
		expect(html).toContain(
			'alt="A panel discussion in a European Parliament committee room, Brussels, February 2026"'
		)
		expect(
			html.match(
				/class="pitch-photo[^"]*"[^>]*loading="lazy"|loading="lazy"[^>]*class="pitch-photo/g
			)
		).toHaveLength(2)
	})

	it('no longer shows the jobs campaign', () => {
		expect(html).not.toContain('Current campaign')
		expect(html).not.toContain('coming for')
		expect(html).not.toContain('/ai-not-just-coming-for-your-job')
		expect(html).not.toContain('tally.so')
	})
})
