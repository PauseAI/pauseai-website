import { describe, expect, it } from 'vitest'
import { GLOBAL_CALENDAR_ID } from '$lib/clients/luma/calendar'
import { upcomingEventCountries } from '$lib/upcomingEvents'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import * as lookups from './chapterCountries'

const countries = lookups.chapterCountries(NATIONAL_GROUPS)
const lumaEventReach = (entry: Parameters<typeof lookups.lumaEventReach>[0], calendar?: string) =>
	lookups.lumaEventReach(entry, countries, calendar)
const countryInTitle = (title: string) => lookups.countryInTitle(title, countries)

const BELGIUM_CALENDAR = 'cal-UGDktH7dp8kRqiv'

type Geo = { country_code?: string; country?: string; city?: string } | null

/** A Luma entry on PauseAI's own calendar unless another is given */
function entry(name: string, geo: Geo = null, calendar = GLOBAL_CALENDAR_ID, tags: string[] = []) {
	return {
		event: { name, geo_address_info: geo, calendar_api_id: calendar },
		tags: tags.map((tag) => ({ name: tag }))
	}
}

describe('lumaEventReach', () => {
	it('1. takes the country from the venue', () => {
		expect(lumaEventReach(entry('PauseAI London Social', { country_code: 'GB' }))).toEqual({
			country: 'GB',
			openToAll: false
		})
		expect(lumaEventReach(entry('Protest', { country: 'Netherlands' })).country).toBe('NL')
	})

	it("2. gives an event on a chapter's calendar without a venue that chapter's country", () => {
		expect(lumaEventReach(entry('Weekly pauseAI Belgium online', null, BELGIUM_CALENDAR))).toEqual({
			country: 'BE',
			openToAll: false
		})
		expect(lumaEventReach(entry('Weekly call', null, 'cal-other'), BELGIUM_CALENDAR).country).toBe(
			'BE'
		)
	})

	it('3. reads the country from the title of a global event without a venue', () => {
		const titles: [string, string][] = [
			['PauseAI Portugal Call', 'PT'],
			['PauseAI Norway Call', 'NO'],
			['PauseAI Austria-Call', 'AT'],
			['PauseAI CH Online Meetup', 'CH'],
			['PauseAI Netherlands Chapter Meeting - online', 'NL'],
			['PauseAI Slovakia First Country Call', 'SK'],
			['PauseAI Danmark online', 'DK']
		]
		for (const [title, code] of titles)
			expect(lumaEventReach(entry(title)), title).toEqual({ country: code, openToAll: false })
	})

	it('4. lists a global online event with no country in its title under every country', () => {
		for (const title of [
			'New Member Welcome Session',
			'PauseAI En Español: Bienvenida a nuevos miembros',
			"Sunyal's PAUSECON London 2026 Debrief #2",
			'Watch Party: Rational Animations'
		])
			expect(lumaEventReach(entry(title)), title).toEqual({ country: undefined, openToAll: true })
	})

	it("5. lets organisers decide with Luma's International and Local tags, in any case", () => {
		expect(
			lumaEventReach(entry('PauseAI Portugal Call', null, GLOBAL_CALENDAR_ID, ['International']))
		).toEqual({ country: 'PT', openToAll: true })
		expect(
			lumaEventReach(entry('New Member Welcome Session', null, GLOBAL_CALENDAR_ID, ['local']))
		).toEqual({ country: undefined, openToAll: false })
		expect(
			upcomingEventCountries({ country_code: undefined, place: 'Online', open_to_all: false })
		).toEqual(['online'])
	})
})

describe('countryInTitle', () => {
	it('matches a short code only as a whole word in capitals', () => {
		expect(countryInTitle('PauseAI CH Online Meetup')).toBe('CH')
		expect(countryInTitle('Chapter chat')).toBeUndefined()
		expect(countryInTitle('Pause AI: what it means')).toBeUndefined()
	})
})

describe('review fixes', () => {
	it('never makes an in-person event with a hidden address open to all', () => {
		const hidden = {
			event: { name: 'Protest at the embassy', geo_address_info: null, location_type: 'offline' }
		}
		expect(lumaEventReach(hidden)).toEqual({ country: undefined, openToAll: false })
	})

	it('only reads countries we have groups in from titles, so names and regions stay names', () => {
		for (const title of [
			'Coffee with Chad',
			'Michael Jordan watch party',
			'Georgia Tech talk',
			'Jersey Boys night',
			'EU AI Act explainer',
			'UN General Assembly debrief',
			'IT ISN’T TOO LATE: AT THE PUB',
			'PauseAI in London'
		])
			expect(countryInTitle(title), title).toBeUndefined()
		expect(countryInTitle('PauseAI CH Online Meetup')).toBe('CH')
		expect(countryInTitle('PauseAI Portugal Call')).toBe('PT')
	})

	it('reads the UK nations as the United Kingdom, Northern Ireland included', () => {
		expect(countryInTitle('PauseAI Scotland Call')).toBe('GB')
		expect(countryInTitle('PauseAI Wales meetup')).toBe('GB')
		expect(countryInTitle('PauseAI Northern Ireland launch')).toBe('GB')
		expect(countryInTitle('PauseAI Ireland call')).toBe('IE')
	})
})

describe('chapterCountries', () => {
	it('leaves out the chapters the site does not list', () => {
		expect(countries.byCalendar.has('cal-UsChapterCalendar')).toBe(false)
		expect(lookups.countryInTitle('PauseAI US meetup', countries)).toBeUndefined()
	})

	it('counts a chapter covering several countries under the one it is named after', () => {
		const benelux = lookups.chapterCountries([
			{
				...NATIONAL_GROUPS[0],
				name: 'Netherlands',
				countryCodes: ['BE', 'NL'],
				lumaCalendarId: 'cal-benelux'
			}
		])
		expect(benelux.byCalendar.get('cal-benelux')).toBe('NL')
		expect(lookups.countryInTitle('PauseAI NL borrel', benelux)).toBe('NL')
	})

	it("reads a chapter's local name in a title", () => {
		expect(countryInTitle('PauseAI Česko: setkání')).toBe('CZ')
	})
})
