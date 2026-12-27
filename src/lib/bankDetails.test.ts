import { describe, expect, it } from 'vitest'

const posts = import.meta.glob<string>('/src/posts/{donate,legal}.md', {
	query: '?raw',
	import: 'default',
	eager: true
})

/** Matches an IBAN-shaped value (any country), with or without spaces. */
const IBAN = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/

/** The first IBAN-shaped value after `label` on a line, with spaces removed. */
function ibanAfter(markdown: string, label: string): string | undefined {
	const line = markdown.split('\n').find((l) => l.includes(label))
	const match = line?.match(IBAN)
	return match?.[0].replace(/ /g, '')
}

describe('bank details', () => {
	const donate = posts['/src/posts/donate.md']
	const legal = posts['/src/posts/legal.md']

	it('lists the bunq IBAN on /donate', () => {
		expect(ibanAfter(donate, 'IBAN:')).toBe('NL31BUNQ2109903155')
	})

	it('does not list an IBAN on /legal', () => {
		expect(legal).not.toMatch(IBAN)
	})

	it('does not advertise the backup ING account', () => {
		for (const markdown of [donate, legal]) {
			expect(markdown).not.toMatch(/INGB|ING Bank/)
		}
	})
})
