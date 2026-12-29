import { describe, expect, it } from 'vitest'
import { embedColors } from './embedColors'

const colors = (query: string) => embedColors(new URLSearchParams(query))

describe('embedColors', () => {
	it('sets nothing without params', () => {
		expect(colors('locale=de')).toBe('')
	})

	it('sets all three colours', () => {
		expect(colors('bg=F7F5F0&accent=7A5E12&card=%23fff')).toBe(
			'background-color:#F7F5F0;--bg-subtle:#ffffff;--brand:#7a5e12;--brand-subtle:#7a5e12'
		)
	})

	it('keeps colour names for bg only', () => {
		expect(colors('bg=white&accent=navy&card=white')).toBe('background-color:white')
	})

	it.each(['bg', 'accent', 'card'])('keeps CSS out of %s', (name) => {
		for (const value of ['red;color:blue', '</style><script>', 'url(x)', '#12', 'var(--x)']) {
			expect(colors(new URLSearchParams({ [name]: value }).toString())).toBe('')
		}
	})

	it('ignores a card darker than the default one, and nothing else', () => {
		expect(colors('card=222222&bg=eeeeee')).toBe('background-color:#eeeeee')
		// The form's own orange, which its step number would vanish on.
		expect(colors('card=f68b1e')).toBe('')
		expect(colors('card=ffe6cb')).toBe('')
		expect(colors('card=ffe7cc')).toBe('--bg-subtle:#ffe7cc')
		expect(colors('card=e8f0ff')).toBe('--bg-subtle:#e8f0ff')
	})

	it('ignores an accent that is hard to read on the card', () => {
		expect(colors('accent=ffee88&card=ffffff')).toBe('--bg-subtle:#ffffff')
		// Fine on white, too light for the default card.
		expect(colors('accent=757575&card=ffffff')).toContain('--brand:#757575')
		expect(colors('accent=757575')).toBe('')
	})

	it('checks the accent against the default card when the card is ignored', () => {
		expect(colors('accent=ffffff&card=000000')).toBe('')
		expect(colors('accent=7a5e12&card=000000')).toBe('--brand:#7a5e12;--brand-subtle:#7a5e12')
	})
})
