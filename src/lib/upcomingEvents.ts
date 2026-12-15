import type { Event } from '$api/calendar/+server'
import { EVERYWHERE, ONLINE } from '$lib/eventCountries'

/** Where PauseAI's upcoming events are listed in full, for when our own list is empty or fails */
export const LUMA_CALENDAR_URL = 'https://lu.ma/PauseAI'

/** Luma events carry their page's slug; Google ones an absolute URL (see /api/calendar) */
export function eventUrl(event: Pick<Event, 'url'>): string {
	return /^https?:\/\//i.test(event.url) ? event.url : `https://lu.ma/${event.url}`
}

/** Luma sometimes sends a zone Intl does not know; then use the viewer's own */
function validTimeZone(timeZone?: string): string | undefined {
	if (!timeZone) return undefined
	try {
		new Intl.DateTimeFormat('en-GB', { timeZone })
		return timeZone
	} catch {
		return undefined
	}
}

/** "Sun 13 Dec, 13:00 CET", in the event's own zone when it has one */
export function formatEventStart(
	event: Pick<Event, 'start_at' | 'timezone'>,
	now = new Date()
): string {
	const start = new Date(event.start_at)
	const timeZone = validTimeZone(event.timezone)
	const sameYear =
		new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone }).format(start) ===
		new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone }).format(now)
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-GB', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			timeZone
		})
			.formatToParts(start)
			.map((part) => [part.type, part.value])
	)
	const day = `${parts.weekday} ${parts.day} ${parts.month}${sameYear ? '' : ` ${parts.year}`}`
	const time = new Intl.DateTimeFormat('en-GB', {
		hour: '2-digit',
		minute: '2-digit',
		timeZoneName: 'short',
		timeZone
	}).format(start)
	return `${day}, ${time}`
}

/** A small, square version of a Luma cover, via Luma's image CDN; other URLs as they are */
export function coverThumbnail(url: string, size = 160): string {
	const LUMA_CDN = 'https://images.lumacdn.com/'
	if (!url.startsWith(LUMA_CDN)) return url
	return `${LUMA_CDN}cdn-cgi/image/format=auto,fit=cover,dpr=2,quality=75,width=${size},height=${size}/${url.slice(LUMA_CDN.length)}`
}

/** A Luma event's slug, whether written as the slug or as its lu.ma / luma.com link; other URLs as they are */
export function lumaKey(urlOrSlug: string): string {
	const match = /^https?:\/\/(?:www\.)?(?:lu\.ma|luma\.com)\/([^/?#]+)\/?$/i.exec(urlOrSlug.trim())
	return match ? match[1] : urlOrSlug.trim()
}

/**
 * The countries an upcoming event counts under (see lumaEventReach): everywhere when it's online and open to all,
 * else its country, else Online
 */
export function upcomingEventCountries(
	event: Pick<Event, 'country_code' | 'place' | 'open_to_all'>
): string[] {
	if (event.open_to_all) return [EVERYWHERE]
	if (event.country_code) return [event.country_code.toUpperCase()]
	// Online, or in person somewhere we can't place: All countries only
	return event.place === 'Online' ? [ONLINE] : []
}

/** How an event's place reads in the list */
export function eventPlaceLabel(event: Pick<Event, 'place' | 'open_to_all'>): string | undefined {
	return event.open_to_all ? 'Online, open to all' : event.place || undefined
}

/** At least this many events are listed, however far ahead, when the next 30 days have fewer */
const MIN_UPCOMING = 5
const WINDOW_DAYS = 30

/**
 * The upcoming events to list (sorted by start): every one in the next 30 days, or the next 5 if that's more, so a
 * quiet country still shows what's coming
 */
export function upcomingSelection<T extends Pick<Event, 'start_at'>>(
	events: T[],
	now = new Date()
): T[] {
	const until = new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000)
	const soon = events.filter((event) => new Date(event.start_at) <= until)
	return soon.length >= MIN_UPCOMING ? soon : events.slice(0, MIN_UPCOMING)
}
