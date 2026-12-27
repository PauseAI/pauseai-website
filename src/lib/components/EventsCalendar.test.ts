import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import EventsCalendar from './EventsCalendar.svelte'

// Server-side render: the fetch runs on mount, so these see the loading state.
const rows = (html: string) => html.match(/<li\b/g)?.length ?? 0

describe('EventsCalendar', () => {
	it('keeps its defaults: five placeholder rows and the links under the list', () => {
		const html = render(EventsCalendar).body
		expect(rows(html)).toBe(5)
		expect(html).toContain('If you want to organize an event')
		expect(html).toContain('href="/events"')
	})

	it('lists at most `limit` events and can leave the links to the host page', () => {
		const html = render(EventsCalendar, { props: { limit: 4, showLinks: false } }).body
		expect(rows(html)).toBe(4)
		expect(html).not.toContain('If you want to organize an event')
		expect(html).not.toContain('href="/events"')
	})
})
