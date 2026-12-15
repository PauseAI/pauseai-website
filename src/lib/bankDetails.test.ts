import { describe, expect, it } from 'vitest'

const posts = import.meta.glob('/src/posts/{donate,legal}.md', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>

/** The first IBAN-shaped value after `label` on a line, with spaces removed. */
function ibanAfter(markdown: string, label: string): string | undefined {
	const line = markdown.split('\n').find((l) => l.includes(label))
	const match = line?.match(/NL\d{2}(?: ?[A-Z]{4})(?: ?\d{2,4}){2,5}/)
	return match?.[0].replace(/ /g, '')
}

describe('bank details', () => {
	const donate = posts['/src/posts/donate.md']
	const legal = posts['/src/posts/legal.md']

	it('lists the same IBAN on /donate as on /legal', () => {
		const donateIban = ibanAfter(donate, 'IBAN:')
		expect(donateIban).toBe('NL31BUNQ2109903155')
		expect(donateIban).toBe(ibanAfter(legal, 'Bank Account:'))
	})

	it('does not advertise the backup ING account', () => {
		for (const markdown of [donate, legal]) {
			expect(markdown).not.toMatch(/INGB|ING Bank/)
		}
	})
})
