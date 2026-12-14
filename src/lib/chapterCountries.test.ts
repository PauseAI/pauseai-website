import { describe, expect, it } from 'vitest'
import { GLOBAL_CALENDAR_ID } from '$lib/clients/luma/calendar'
import { upcomingEventCountries } from '$lib/upcomingEvents'
import { lumaCountryCode } from './chapterCountries'

const BELGIUM_CALENDAR = 'cal-UGDktH7dp8kRqiv'

describe('lumaCountryCode', () => {
	it('takes the country from the address', () => {
		expect(lumaCountryCode({ geo_address_info: { country_code: 'GB' } })).toBe('GB')
		expect(lumaCountryCode({ geo_address_info: { country: 'Netherlands' } })).toBe('NL')
	})

	it("gives an event without an address its chapter calendar's country", () => {
		expect(lumaCountryCode({ geo_address_info: null, calendar_api_id: BELGIUM_CALENDAR })).toBe(
			'BE'
		)
		expect(lumaCountryCode({ geo_address_info: null }, BELGIUM_CALENDAR)).toBe('BE')
	})

	it('leaves an event without an address on the global calendar without a country, so it counts as Online', () => {
		const country = lumaCountryCode(
			{ geo_address_info: null, calendar_api_id: GLOBAL_CALENDAR_ID },
			GLOBAL_CALENDAR_ID
		)
		expect(country).toBeUndefined()
		expect(upcomingEventCountries({ country_code: country, place: '' })).toEqual(['online'])
	})
})
