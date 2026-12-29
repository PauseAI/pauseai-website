import { describe, expect, it, vi } from 'vitest'
import { countryFlag } from './countryFlag.js'
import { COUNTRIES } from './options.js'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0.0.0 Safari/537.36'
const WINDOWS_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36'
const WINDOWS_FIREFOX =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0'

describe('countryFlag', () => {
	it('gives the flag of the country', () => {
		expect(countryFlag('Austria', MAC)).toBe('🇦🇹')
		expect(countryFlag('United Kingdom', MAC)).toBe('🇬🇧')
	})

	it('gives a pin on Windows, except in Firefox', () => {
		expect(countryFlag('Austria', WINDOWS_CHROME)).toBe('📍')
		expect(countryFlag('Austria', WINDOWS_FIREFOX)).toBe('🇦🇹')
	})

	it('gives a pin for a country it does not know', () => {
		expect(countryFlag('Atlantis', MAC)).toBe('📍')
		expect(countryFlag('', MAC)).toBe('📍')
	})

	it('still loads, and gives a pin, in a browser without Intl.DisplayNames', async () => {
		vi.resetModules()
		vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined })
		const { countryFlag } = await import('./countryFlag.js')
		expect(countryFlag('Austria', MAC)).toBe('📍')
		vi.unstubAllGlobals()
	})

	it('knows the countries the form offers', () => {
		expect(COUNTRIES.filter((country) => countryFlag(country, MAC) === '📍')).toEqual([])
	})
})
