import { describe, expect, it } from 'vitest'
import {
	coverThumbnail,
	eventUrl,
	formatEventStart,
	upcomingEventCountries,
	upcomingSelection
} from './upcomingEvents'

describe('upcoming events', () => {
	it('links Luma slugs to their Luma page and keeps absolute URLs', () => {
		expect(eventUrl({ url: 'jjvwvkuk' })).toBe('https://lu.ma/jjvwvkuk')
		expect(eventUrl({ url: 'https://calendar.google.com/x' })).toBe('https://calendar.google.com/x')
	})

	it("shows the start in the event's own zone, with the zone", () => {
		const now = new Date('2026-12-01T00:00:00Z')
		expect(
			formatEventStart(
				{ start_at: new Date('2026-12-13T12:00:00Z'), timezone: 'Europe/Amsterdam' },
				now
			)
		).toBe('Sun 13 Dec, 13:00 CET')
	})

	it('adds the year for events in another year, and survives an unknown zone', () => {
		const now = new Date('2026-12-01T00:00:00Z')
		expect(
			formatEventStart(
				{ start_at: new Date('2027-01-05T18:00:00Z'), timezone: 'Europe/London' },
				now
			)
		).toBe('Tue 5 Jan 2027, 18:00 GMT')
		expect(() =>
			formatEventStart({ start_at: new Date('2027-01-05T18:00:00Z'), timezone: 'Not/AZone' }, now)
		).not.toThrow()
	})

	it('asks Luma for a small square cover', () => {
		expect(coverThumbnail('https://images.lumacdn.com/event-covers/ab/c.png', 80)).toBe(
			'https://images.lumacdn.com/cdn-cgi/image/format=auto,fit=cover,dpr=2,quality=75,width=80,height=80/event-covers/ab/c.png'
		)
		expect(coverThumbnail('https://example.com/c.png')).toBe('https://example.com/c.png')
	})
})

describe('upcomingEventCountries', () => {
	it('uses the country, Online for events with no place, and nothing when unknown', () => {
		expect(upcomingEventCountries({ country_code: 'nl', place: 'Amsterdam' })).toEqual(['NL'])
		expect(upcomingEventCountries({ place: 'Online' })).toEqual(['online'])
		expect(upcomingEventCountries({ place: '' })).toEqual([])
		// A venue with a town but no country: All countries only
		expect(upcomingEventCountries({ place: 'Springfield' })).toEqual([])
	})
})

describe('upcomingSelection', () => {
	const now = new Date('2026-12-14T12:00:00Z')
	const at = (iso: string) => ({ start_at: new Date(iso) })

	it('lists every event in the next 30 days when there are at least 5', () => {
		const events = [
			'2026-12-15',
			'2026-12-16',
			'2026-12-17',
			'2026-12-18',
			'2026-12-19',
			'2026-12-20',
			'2027-03-01'
		].map((d) => at(`${d}T12:00:00Z`))
		expect(upcomingSelection(events, now)).toHaveLength(6)
	})

	it('lists the next 5, however far ahead, when the next 30 days have fewer', () => {
		const events = [
			'2026-12-20',
			'2027-01-16',
			'2027-02-01',
			'2027-03-01',
			'2027-04-01',
			'2027-05-01'
		].map((d) => at(`${d}T12:00:00Z`))
		expect(
			upcomingSelection(events, now).map((e) => e.start_at.toISOString().slice(0, 10))
		).toEqual(['2026-12-20', '2027-01-16', '2027-02-01', '2027-03-01', '2027-04-01'])
	})

	it('lists all of them when there are fewer than 5 at all', () => {
		expect(upcomingSelection([at('2027-01-16T12:00:00Z')], now)).toHaveLength(1)
	})
})
