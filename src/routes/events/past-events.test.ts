import { describe, expect, it } from 'vitest'
import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import type { DescriptivePost } from '$lib/types'
import { lumaKey } from '$lib/upcomingEvents'
import { chapterCountries } from '$lib/chapterCountries'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import { byYear, isLumaProtest, lumaRow, mergePastEvents, NO_CHAPTERS } from './past-events'

type LumaEntry = Pick<Entry, 'event' | 'tags'>

function luma(
	url: string,
	name: string,
	startAt: string,
	{
		city,
		tags = [],
		timezone = 'Europe/London',
		country_code
	}: { city?: string; tags?: string[]; timezone?: string; country_code?: string } = {}
): LumaEntry {
	return {
		event: {
			url,
			name,
			start_at: new Date(startAt),
			timezone,
			location_type: city ? 'offline' : 'online',
			geo_address_info: city ? { city, country_code } : null
		},
		tags: tags.map((tag) => ({ api_id: tag, name: tag }))
	} as unknown as LumaEntry
}

const page = (slug: string, eventStart: string, eventLocation: string, lumaEvents?: string[]) =>
	({
		slug: `events/${slug}`,
		title: slug,
		eventStart,
		eventDates: eventStart,
		eventLocation,
		lumaEvents
	}) as DescriptivePost

describe('isLumaProtest', () => {
	it('keeps in-person events tagged or named as protests', () => {
		expect(
			isLumaProtest(luma('a', 'Day of action', '2025-01-01', { city: 'Oslo', tags: ['protest'] }))
		).toBe(true)
		expect(
			isLumaProtest(luma('b', 'March for an AI Treaty', '2025-01-01', { city: 'Toronto' }))
		).toBe(true)
		expect(isLumaProtest(luma('c', 'Manifestation PauseIA', '2025-01-01', { city: 'Paris' }))).toBe(
			true
		)
	})

	it('leaves out online calls, meetings, planning sessions and workshops', () => {
		expect(isLumaProtest(luma('d', 'Protest Planning: India AI Summit', '2025-01-01'))).toBe(false)
		expect(isLumaProtest(luma('e', 'Chapter meeting', '2025-01-01', { city: 'Amsterdam' }))).toBe(
			false
		)
		expect(
			isLumaProtest(
				luma('f', 'PauseAI Australia - March online meetup', '2025-01-01', { city: 'Sydney' })
			)
		).toBe(false)
		expect(
			isLumaProtest(
				luma('g', 'Protest Sign Workshop', '2025-01-01', { city: 'Berlin', tags: ['protest'] })
			)
		).toBe(false)
	})
})

describe('lumaRow', () => {
	it('dates the event in its own zone and links to its Luma page', () => {
		const row = lumaRow(
			luma('abc', 'Night protest', '2026-11-21T23:30:00Z', {
				city: 'Berlin',
				timezone: 'Europe/Berlin',
				country_code: 'DE'
			})
		)
		expect(row).toEqual({
			title: 'Night protest',
			href: 'https://lu.ma/abc',
			start: '2026-11-22',
			dates: '22 November 2026',
			place: 'Berlin',
			countries: ['DE'],
			onLuma: true
		})
	})
})

describe('mergePastEvents', () => {
	const pages = [
		page('2025-february', '2025-02-07', 'Paris and cities around the world', ['0h69asxw']),
		page('amsterdam-protest-2025-december', '2025-12-13', 'Amsterdam')
	]

	it("lists a Luma event once, as our page, when the page names it or it's the same day and town", () => {
		const rows = mergePastEvents(
			pages,
			[
				luma('0h69asxw', 'International Paris AI Summit Protest', '2025-02-09T12:00:00Z', {
					city: 'London'
				}),
				luma('71lzlz7e', 'PauseAI Protest Amsterdam', '2025-12-13T13:00:00Z', {
					city: 'Amsterdam',
					timezone: 'Europe/Amsterdam'
				})
			],
			NO_CHAPTERS
		)
		expect(rows.map((row) => row.href)).toEqual([
			'/events/amsterdam-protest-2025-december',
			'/events/2025-february'
		])
	})

	it('interleaves Luma-only protests newest first, and groups by year', () => {
		const rows = mergePastEvents(
			pages,
			[
				luma('xyz', 'Emergency Westminster Protest', '2026-09-16T12:00:00Z', { city: 'London' }),
				luma('old', 'PauseAI London Protest', '2024-11-21T12:00:00Z', { city: 'London' })
			],
			NO_CHAPTERS
		)
		expect(rows.map((row) => row.start)).toEqual([
			'2026-09-16',
			'2025-12-13',
			'2025-02-07',
			'2024-11-21'
		])
		expect(byYear(rows).map(({ year, rows }) => [year, rows.length])).toEqual([
			['2026', 1],
			['2025', 2],
			['2024', 1]
		])
	})
})

describe('lumaKey', () => {
	it('reads the slug from lu.ma and luma.com links', () => {
		expect(lumaKey('https://lu.ma/6msceffo')).toBe('6msceffo')
		expect(lumaKey('https://luma.com/6msceffo/')).toBe('6msceffo')
		expect(lumaKey('6msceffo')).toBe('6msceffo')
		expect(lumaKey('https://www.facebook.com/events/1/')).toBe('https://www.facebook.com/events/1/')
	})
})

describe('mergePastEvents edge cases', () => {
	it('matches a whole town, not part of one, and uses upcoming pages to dedupe too', () => {
		const pages = [page('nyc', '2025-03-01', 'New York')]
		const rows = mergePastEvents(
			pages,
			[
				luma('york', 'York protest', '2025-03-01T12:00:00Z', { city: 'York' }),
				luma('soon', 'Big protest', '2026-12-12T12:00:00Z', { city: 'London' })
			],
			NO_CHAPTERS,
			[...pages, page('big', '2026-12-20', 'London', ['https://lu.ma/soon'])]
		)
		expect(rows.map((row) => row.href)).toEqual(['/events/nyc', 'https://lu.ma/york'])
	})

	it("doesn't take a date in March for a march", () => {
		expect(
			isLumaProtest(luma('m', 'Social on 5 March to plan', '2025-03-01', { city: 'London' }))
		).toBe(false)
	})
})

describe('mergePastEvents across calendars', () => {
	it('lists an event once when several calendars carry it, by id or by day and town', () => {
		const a = luma('same', 'Protest in Oslo', '2026-05-01T12:00:00Z', { city: 'Oslo' })
		;(a.event as { api_id?: string }).api_id = 'evt-1'
		const b = luma('same', 'Protest in Oslo', '2026-05-01T12:00:00Z', { city: 'Oslo' })
		;(b.event as { api_id?: string }).api_id = 'evt-1'
		const c = luma('other', 'Oslo protest (chapter copy)', '2026-05-01T15:00:00Z', { city: 'Oslo' })
		;(a.event as { calendar_api_id?: string }).calendar_api_id = 'cal-global'
		;(c.event as { calendar_api_id?: string }).calendar_api_id = 'cal-norway'
		expect(mergePastEvents([], [a, b, c], NO_CHAPTERS).map((row) => row.href)).toEqual([
			'https://lu.ma/same'
		])
	})

	it('leaves out socials, meetups and calls even when tagged as protests', () => {
		expect(
			isLumaProtest(luma('s', 'Chapter social', '2026-05-01', { city: 'Oslo', tags: ['protest'] }))
		).toBe(false)
		expect(
			isLumaProtest(luma('t', 'Chapter Meeting', '2026-05-01', { city: 'Oslo', tags: ['protest'] }))
		).toBe(false)
	})
})

describe('isLumaProtest preparations', () => {
	it('leaves out travel and sign-making for a march', () => {
		for (const name of [
			'Oxford Bus for The March Against AI Extinction',
			'Sign-making for the March Against AI Extinction',
			'Banner Making for the March Against AI Extinction'
		])
			expect(isLumaProtest(luma(name, name, '2026-11-21', { city: 'Oxford' })), name).toBe(false)
	})
})

describe('isLumaProtest with common words', () => {
	it('keeps protests whose names mention a meeting, making or social media', () => {
		for (const name of [
			"Protest at Google's annual shareholder meeting",
			'Stop making AGI: protest at OpenAI',
			'Protest against AI on social media at Meta HQ',
			'Call for a Treaty: march for a pause'
		])
			expect(isLumaProtest(luma(name, name, '2026-05-01', { city: 'London' })), name).toBe(true)
	})
})

describe('mergePastEvents on one calendar', () => {
	it('keeps two different protests on the same day in the same town', () => {
		const a = luma('deepmind', 'Protest at Google DeepMind', '2026-05-01T10:00:00Z', {
			city: 'London'
		})
		const b = luma('openai', 'Protest at OpenAI', '2026-05-01T15:00:00Z', { city: 'London' })
		for (const e of [a, b]) (e.event as { calendar_api_id?: string }).calendar_api_id = 'cal-uk'
		expect(mergePastEvents([], [a, b], NO_CHAPTERS).map((row) => row.href)).toEqual([
			'https://lu.ma/deepmind',
			'https://lu.ma/openai'
		])
	})
})

describe('past rows carry their countries', () => {
	it("uses our page's eventCountries and the Luma event's country", () => {
		const pages = [
			{ ...page('2024-may', '2024-05-13', 'cities around the world'), eventCountries: ['gb', 'DE'] }
		]
		const rows = mergePastEvents(
			pages,
			[
				luma('nl', 'PauseAI Protest Amsterdam', '2025-12-13T13:00:00Z', {
					city: 'Amsterdam',
					country_code: 'NL'
				})
			],
			NO_CHAPTERS
		)
		expect(rows.map((row) => row.countries)).toEqual([['NL'], ['GB', 'DE']])
	})
})

describe('past Luma rows without a country in their address', () => {
	it("take their chapter calendar's country, or none on the global calendar when the address doesn't say", () => {
		const be = luma('be', 'Protest in Brussels', '2026-05-01T12:00:00Z', { city: 'Bruxelles' })
		;(be.event as { calendar_api_id?: string }).calendar_api_id = 'cal-UGDktH7dp8kRqiv'
		const global = luma('gl', 'Protest somewhere', '2026-04-01T12:00:00Z', { city: 'Somewhere' })
		;(global.event as { calendar_api_id?: string }).calendar_api_id = 'cal-E1qhLPs5IvlQr8S'
		const countries = chapterCountries(NATIONAL_GROUPS)
		expect(mergePastEvents([], [be, global], countries).map((row) => row.countries)).toEqual([
			['BE'],
			[]
		])
	})
})
