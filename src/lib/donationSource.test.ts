import { describe, expect, it } from 'vitest'
import { donationSource } from './donationSource'

describe('donationSource', () => {
	it.each(['newsletter-2026-12-22', 'a', 'Some_Tag-1', 'x'.repeat(64), 'recruitment', 'members'])(
		'keeps %j',
		(value) => {
			expect(donationSource(value)).toBe(value)
		}
	)

	it.each([
		['nothing', null],
		['an empty value', ''],
		['spaces', 'news letter'],
		['other characters', 'a&prefilled_email=x'],
		['a line break', 'newsletter\n'],
		['non-Latin letters', 'nyhetsbrev-å'],
		['a long value', 'x'.repeat(65)],
		['an Airtable record id', 'recA1b2C3d4E5f6G7'],
		['a member id', 'memA1b2C3d4E5f6G7h8I9j0K1']
	])('answers website for %s', (_, value) => {
		expect(donationSource(value)).toBe('website')
	})

	it("answers a page's own default instead, if it has one", () => {
		expect(donationSource(null, 'match')).toBe('match')
		expect(donationSource('a b', 'match')).toBe('match')
		expect(donationSource('x-2026-12-22', 'match')).toBe('x-2026-12-22')
	})
})
