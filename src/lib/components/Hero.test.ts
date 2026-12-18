import { existsSync } from 'fs'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import Hero from './Hero.svelte'

const html = render(Hero).body
const text = html
	.replace(/<[^>]+>/g, ' ')
	.replace(/\s+/g, ' ')
	.trim()

function hrefOf(label: string): string | undefined {
	const match = [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].find(
		(m) => m[2].replace(/<[^>]+>/g, '').trim() === label
	)
	return match?.[1]
}

describe('Hero', () => {
	it('leads with the redesign headline and calls to action', () => {
		expect(text).toContain('Keep humans in control. Pause AI.')
		expect(html).toMatch(/<em[^>]*>Pause<\/em>/)
		expect(hrefOf('Join the movement')).toBe('/join')
		expect(hrefOf('Donate')).toBe('/donate')
	})

	it('says what the problem is and what we ask for', () => {
		expect(text).toContain('We understand the risks. We have solutions.')
		expect(text).toContain(
			'Companies are racing to build smarter-than-human AI they cannot control.'
		)
		expect(text).toContain(
			"We call for an international pause in the development of advanced AI until it's safe and under democratic control."
		)
		expect(hrefOf('Why pause')).toBe('/xrisk')
		expect(hrefOf('Our proposal')).toBe('/proposal')
	})

	it('links only to pages that exist', () => {
		for (const path of ['/xrisk', '/proposal']) {
			expect(existsSync(`src/posts${path}.md`)).toBe(true)
		}
	})

	it('no longer shows the jobs campaign', () => {
		expect(text).not.toContain('Current campaign')
		expect(text).not.toContain('coming for')
		expect(html).not.toContain('/ai-not-just-coming-for-your-job')
		expect(html).not.toContain('tally.so')
	})
})
