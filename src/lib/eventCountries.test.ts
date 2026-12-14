import { describe, expect, it } from 'vitest'
import {
	ALL,
	canonicalCountry,
	isCountry,
	EVERYWHERE,
	ONLINE,
	countryCode,
	countryName,
	countryOptions,
	initialCountry,
	matchesCountry
} from './eventCountries'

describe('country names and codes', () => {
	it('names a country from its code and back', () => {
		expect(countryName('GB')).toBe('United Kingdom')
		expect(countryName('nl')).toBe('Netherlands')
		expect(countryCode('United Kingdom')).toBe('GB')
		expect(countryCode('united states')).toBe('US')
		expect(countryCode('USA')).toBe('US')
		expect(countryCode('Atlantis')).toBeUndefined()
		expect(countryCode('Germany')).toBe('DE')
		expect(countryCode('Turkey')).toBe('TR')
		expect(countryCode('Czech Republic')).toBe('CZ')
	})
})

describe('countryOptions', () => {
	it('lists All countries, Online, then the countries with events by name', () => {
		const options = countryOptions([['NL'], [ONLINE], ['GB', 'DE'], ['NL']])
		expect(options.map((o) => o.label)).toEqual([
			'All countries',
			'Online',
			'Germany',
			'Netherlands',
			'United Kingdom'
		])
	})

	it('leaves Online out when nothing is online', () => {
		expect(countryOptions([['GB']]).map((o) => o.value)).toEqual([ALL, 'GB'])
	})
})

describe('matchesCountry', () => {
	it('shows everything under All, and multi-country events under each of their countries', () => {
		expect(matchesCountry(['GB'], ALL)).toBe(true)
		expect(matchesCountry(['GB', 'DE'], 'DE')).toBe(true)
		expect(matchesCountry([ONLINE], 'GB')).toBe(false)
		expect(matchesCountry([], ALL)).toBe(true)
		expect(matchesCountry([], 'GB')).toBe(false)
	})
})

describe('initialCountry', () => {
	const options = countryOptions([['GB'], ['NL'], [ONLINE]])

	it("starts on the visitor's country", () => {
		expect(initialCountry(options, { visitor: 'gb' })).toEqual({ selected: 'GB' })
	})

	it('lets ?country= override it', () => {
		expect(initialCountry(options, { query: 'NL', visitor: 'GB' })).toEqual({ selected: 'NL' })
		expect(initialCountry(options, { query: 'online', visitor: 'GB' })).toEqual({
			selected: ONLINE
		})
		expect(initialCountry(options, { query: 'ALL', visitor: 'GB' })).toEqual({ selected: ALL })
	})

	it('falls back to all, naming the country that has no events', () => {
		expect(initialCountry(options, { visitor: 'FR' })).toEqual({ selected: ALL, missing: 'FR' })
	})

	it('starts on all when nothing is known', () => {
		expect(initialCountry(options, {})).toEqual({ selected: ALL })
	})
})

describe('events open to all', () => {
	it('show under every country and Online, and bring the Online option', () => {
		expect(matchesCountry([EVERYWHERE], 'PT')).toBe(true)
		expect(matchesCountry([EVERYWHERE], ONLINE)).toBe(true)
		expect(countryOptions([['GB'], [EVERYWHERE]]).map((o) => o.value)).toEqual([ALL, ONLINE, 'GB'])
	})

	it("keep a visitor's country with no events of its own, showing the open-to-all ones", () => {
		const options = countryOptions([['GB'], [EVERYWHERE]])
		expect(initialCountry(options, { visitor: 'FR', openToAll: true })).toEqual({
			selected: 'FR',
			missing: 'FR',
			extraOption: { value: 'FR', label: 'France' }
		})
		expect(initialCountry(options, { query: 'xyz', openToAll: true })).toEqual({
			selected: ALL,
			missing: 'XYZ'
		})
	})
})

describe('country codes from people and Luma', () => {
	it('reads ?country=UK as the United Kingdom, and leaves groupings out of the options', () => {
		const options = countryOptions([['GB'], ['EU'], ['UN']])
		expect(options.map((o) => o.value)).toEqual([ALL, 'GB'])
		expect(initialCountry(options, { query: 'uk' })).toEqual({ selected: 'GB' })
		expect(initialCountry(options, { query: 'UK' })).toEqual({ selected: 'GB' })
		expect(canonicalCountry('DD')).toBe('DE')
		expect(isCountry('EU')).toBe(false)
		expect(isCountry('GB')).toBe(true)
	})
})
