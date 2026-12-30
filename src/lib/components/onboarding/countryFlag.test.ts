import { describe, expect, it, vi } from 'vitest'
import { chapterFor } from './chapterShare.js'
import { chapterIcon, countryFlag } from './countryFlag.js'
import { COUNTRIES } from './options.js'

describe('countryFlag', () => {
	it('gives the flag of the country', () => {
		expect(countryFlag('Austria')).toBe('🇦🇹')
		expect(countryFlag('United Kingdom')).toBe('🇬🇧')
	})

	it('gives a pin for a country it does not know', () => {
		expect(countryFlag('Atlantis')).toBe('📍')
		expect(countryFlag('')).toBe('📍')
	})

	it('still loads, and gives a pin, in a browser without Intl.DisplayNames', async () => {
		vi.resetModules()
		vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined })
		const { countryFlag } = await import('./countryFlag.js')
		expect(countryFlag('Austria')).toBe('📍')
		vi.unstubAllGlobals()
	})

	it('knows the countries the form offers', () => {
		expect(COUNTRIES.filter((country) => countryFlag(country) === '📍')).toEqual([])
	})
})

describe('chapterIcon', () => {
	const icon = (country: string, name = country, countryCodes: string[] = []) =>
		chapterIcon(country, chapterFor(country, { chapters: [{ name, countryCodes }], failed: false }))

	it("gives a chapter its country's flag", () => {
		expect(icon('Austria')).toBe('🇦🇹')
		expect(icon('Germany')).toBe('🇩🇪')
	})

	it('gives a chapter that covers several countries a pin', () => {
		expect(icon('Spain')).toBe('📍')
		expect(icon('Austria', 'Germany', ['AT', 'DE'])).toBe('📍')
		expect(icon('Germany', 'Germany', ['AT', 'DE'])).toBe('📍')
	})
})
