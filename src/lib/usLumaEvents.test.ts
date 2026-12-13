import { describe, expect, it } from 'vitest'
import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import { isListedLumaEvent } from './usLumaEvents'

function entry({
	url = 'abc',
	name = 'Protest',
	country_code,
	country,
	calendar,
	hosts = []
}: {
	url?: string
	name?: string
	country_code?: string
	country?: string
	calendar?: string
	hosts?: string[]
}) {
	return {
		event: {
			url,
			name,
			geo_address_info: country_code || country ? { country_code, country } : null
		},
		calendar: calendar ? { name: calendar } : undefined,
		hosts: hosts.map((name) => ({ name }))
	} as unknown as Pick<Entry, 'event' | 'calendar' | 'hosts'>
}

describe('isListedLumaEvent', () => {
	it('lists events outside the US, and online events', () => {
		expect(isListedLumaEvent(entry({ country_code: 'GB' }))).toBe(true)
		expect(isListedLumaEvent(entry({}))).toBe(true)
	})

	it('lists US events run by our US affiliate, by calendar, host or title', () => {
		expect(isListedLumaEvent(entry({ country_code: 'US', calendar: 'People for a Pause' }))).toBe(
			true
		)
		expect(isListedLumaEvent(entry({ country_code: 'US', hosts: ['People for a Pause'] }))).toBe(
			true
		)
		expect(
			isListedLumaEvent(entry({ country_code: 'US', name: 'People for a Pause DC protest' }))
		).toBe(true)
	})

	it('leaves out other US events, also when Luma only gives the country name', () => {
		expect(isListedLumaEvent(entry({ country_code: 'US', calendar: 'PauseAI Phoenix' }))).toBe(
			false
		)
		expect(isListedLumaEvent(entry({ country: 'United States', calendar: 'Personal' }))).toBe(false)
	})

	it('matches the affiliate in any case, and by its calendar id', () => {
		expect(isListedLumaEvent(entry({ country_code: 'US', name: 'PEOPLE FOR A PAUSE rally' }))).toBe(
			true
		)
		const byCalendar = entry({ country_code: 'US', calendar: 'Something else' })
		;(byCalendar.event as { calendar_api_id?: string }).calendar_api_id = 'cal-XeW2m73s6p0QXko'
		expect(isListedLumaEvent(byCalendar)).toBe(true)
	})

	it('reads other spellings of the US', () => {
		expect(isListedLumaEvent(entry({ country: 'United States of America' }))).toBe(false)
		expect(isListedLumaEvent(entry({ country: 'U.S.' }))).toBe(false)
	})

	it('leaves out excluded events wherever they are', () => {
		expect(isListedLumaEvent(entry({ url: 'march21' }))).toBe(false)
		expect(isListedLumaEvent(entry({ url: 'be3cxl2o', country_code: 'US' }))).toBe(false)
	})
})
