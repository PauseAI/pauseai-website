import { readFileSync } from 'fs'
import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import LatestNews from './LatestNews.svelte'
import PressLogos from './PressLogos.svelte'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const messages = JSON.parse(read('../../../messages/en.json')) as Record<string, string>

describe('homepage section headings', () => {
	it('share one sentence-case style', () => {
		for (const file of [
			'./Block.svelte',
			'./PressLogos.svelte',
			'./LatestNews.svelte',
			'./Home.svelte'
		]) {
			const source = read(file)
			expect(source, file).toContain('home-heading')
			expect(source, file).not.toMatch(/h2[^{]*\{[^}]*text-transform:\s*uppercase/)
		}
		for (const key of ['home_risks_title', 'home_proposal_title', 'home_action_title']) {
			const text = messages[key].replaceAll('<u>', '').replaceAll('</u>', '')
			expect(text, key).not.toBe(text.toUpperCase())
		}
	})

	it('keeps buttons and labels in sentence case', () => {
		for (const file of ['./Hero.svelte', './Block.svelte']) {
			expect(read(file), file).not.toContain('text-transform: uppercase')
		}
		// "See all events" uses the same buttons as the hero and the cards.
		expect(read('./Home.svelte')).toMatch(
			/<div class="hero-buttons">\s*<Link href=\{allEventsHref\} class="btn-outline">See all events<\/Link>/
		)
	})

	it('gives the hero room for the photo on phones and tablets', () => {
		expect(read('./Hero.svelte')).toMatch(/min-height: 60vh;\s*min-height: 60svh;/)
	})

	it('uses the redesign copy for media coverage and the news section', () => {
		expect(render(PressLogos).body).toContain('>Media coverage</h2>')
		const news = render(LatestNews).body
		expect(news).toContain('Latest articles</h2>')
		expect(news).toContain('News, analysis and open letters from the PauseAI team.')
		expect(news).toMatch(
			/href="https:\/\/pauseai\.substack\.com"[^>]*>\s*(?:<!--[^>]*-->)?\s*Read all on Substack/
		)
		expect(news).toContain('href="/news"')
	})
})
