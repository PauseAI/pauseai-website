import { describe, expect, it } from 'vitest'
import { preferredVerifyLocale, verifyMessages } from './messages'

describe('verify page messages', () => {
	it.each([
		[['de-AT', 'en'], 'de'],
		[['fr', 'sv-SE', 'en'], 'sv'],
		[['ES'], 'es'],
		[['en-GB', 'de'], 'en'],
		[['fr', 'it'], 'en'],
		[['constructor'], 'en'],
		[[], 'en'],
		[undefined, 'en']
	])('for a browser set to %j picks %s', (languages, expected) => {
		expect(preferredVerifyLocale(languages)).toBe(expected)
	})

	it.each(['es', 'sv', 'de'] as const)('has every text and link of the English in %s', (locale) => {
		const links = (text: string) => text.match(/\[link\].+?\[\/link\]/g)?.length ?? 0
		for (const [key, english] of Object.entries(verifyMessages.en)) {
			const text = verifyMessages[locale][key as keyof typeof verifyMessages.en]
			expect(text.trim(), key).not.toBe('')
			expect(links(text), key).toBe(links(english))
			expect(text.replace(/\[\/?link\]/g, ''), key).not.toMatch(/[[\]]/)
		}
	})
})
