import { describe, expect, it } from 'vitest'
import * as ical from 'node-ical'
import { eventTimeZone } from './index'

const feed = (start: string) =>
	ical.sync.parseICS(
		[
			'BEGIN:VCALENDAR',
			'X-WR-TIMEZONE:Europe/Prague',
			'BEGIN:VEVENT',
			'UID:a',
			'SUMMARY:setkání',
			start,
			'END:VEVENT',
			'END:VCALENDAR'
		].join('\r\n')
	)

function zoneOf(calendar: ical.CalendarResponse) {
	const vevent = Object.values(calendar).find(
		(c) => (c as ical.VEvent).type === 'VEVENT'
	) as ical.VEvent
	return eventTimeZone(vevent, calendar)
}

describe('eventTimeZone', () => {
	it("uses the calendar's zone for a time Google stored in UTC", () => {
		expect(zoneOf(feed('DTSTART:20261214T140000Z'))).toBe('Europe/Prague')
	})

	it("uses the event's own zone when it has one", () => {
		expect(zoneOf(feed('DTSTART;TZID=Europe/Berlin:20261214T150000'))).toBe('Europe/Berlin')
	})
})
