import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import type { DescriptivePost } from '$lib/types'
import { eventUrl, lumaKey } from '$lib/upcomingEvents'
import { isListedLumaEvent } from '$lib/usLumaEvents'
import { chapterCountries, lumaCountryCode, type ChapterCountries } from '$lib/chapterCountries'
import { ONLINE } from '$lib/eventCountries'

/** One row in the past events list on /events: one of our event pages, or an event only on Luma */
export type PastEventRow = {
	title: string
	/** Where the row links: /events/<name>, or the Luma event page */
	href: string
	/** First day, YYYY-MM-DD, for sorting and grouping by year */
	start: string
	/** As readers see it, e.g. "19–22 May 2023" */
	dates?: string
	place?: string
	/** Country codes, for the country filter (see $lib/eventCountries) */
	countries: string[]
	onLuma: boolean
}

// "march for…" but not a date such as "5 March to plan…"
const PROTEST_NAME =
	/protest|\bdemonstration\b(?! of)|manifestation|(?<!\d\s)\bmarch(e)? (for|against|pour|to)\b|\bmarches\b|vigil|rally|kundgebung|picket/i
/** Never a protest, whatever the tag says: preparations around one */
const PREPARATION =
	/planning|invitation|before the protest|flyer|workshop|\bbus(es)?\b|(banner|sign)[- ]making/i
/** Usually not a protest, unless the name also says it is one ("Protest at the shareholder meeting") */
const GATHERING = /\bsocials?\b|\bmeet-?ups?\b|\bmeetings?\b|\bhangouts?\b|\bcalls?\b/i

/**
 * Whether a past Luma event belongs in our list: in person, and tagged "protest" on Luma or named like one. The
 * calendar also holds hundreds of calls, socials and meetings, which a visitor looking at our past events doesn't want.
 */
export function isLumaProtest(entry: Pick<Entry, 'event' | 'tags'>): boolean {
	const { event } = entry
	const inPerson = Boolean(event.geo_address_info) || event.location_type === 'offline'
	if (!inPerson || PREPARATION.test(event.name)) return false
	const namedAsProtest = PROTEST_NAME.test(event.name)
	if (GATHERING.test(event.name) && !namedAsProtest) return false
	const tagged = (entry.tags ?? []).some((tag) => tag.name.toLowerCase() === 'protest')
	return tagged || namedAsProtest
}

/** The parts of a date in a zone, falling back to UTC for a zone Intl doesn't know */
function dateParts(
	date: Date,
	timeZone: string | undefined,
	month: 'long' | '2-digit'
): Record<string, string> {
	const format = (zone?: string) =>
		new Intl.DateTimeFormat('en-GB', { day: '2-digit', month, year: 'numeric', timeZone: zone })
			.formatToParts(date)
			.map((part): [string, string] => [part.type, part.value])
	try {
		return Object.fromEntries(format(timeZone || 'UTC'))
	} catch {
		return Object.fromEntries(format('UTC'))
	}
}

/**
 * A past Luma protest's country: from its address, else its chapter calendar's. Without either: Online when it has
 * no address, or no country (All countries only) when its address doesn't say
 */
function lumaCountries(event: Entry['event'], countries: ChapterCountries): string[] {
	const code = lumaCountryCode({ event }, countries)
	if (code) return [code]
	return event.geo_address_info ? [] : [ONLINE]
}

const NO_CHAPTERS = chapterCountries([])

export function lumaRow(
	entry: Pick<Entry, 'event'>,
	countries: ChapterCountries = NO_CHAPTERS
): PastEventRow {
	const { event } = entry
	const start = new Date(event.start_at)
	const numeric = dateParts(start, event.timezone, '2-digit')
	const named = dateParts(start, event.timezone, 'long')
	return {
		title: event.name,
		href: eventUrl(event),
		start: `${numeric.year}-${numeric.month}-${numeric.day}`,
		dates: `${Number(named.day)} ${named.month} ${named.year}`,
		place: event.geo_address_info?.city || undefined,
		countries: lumaCountries(event, countries),
		onLuma: true
	}
}

function pageRow(post: DescriptivePost): PastEventRow {
	return {
		title: post.title ?? post.slug,
		href: `/${post.slug}`,
		start: post.eventStart ?? '',
		dates: post.eventDates,
		place: post.eventLocation,
		countries: (post.eventCountries ?? []).map((code) => code.toUpperCase()),
		onLuma: false
	}
}

/**
 * Our event pages and past Luma protests in one list, newest first. A Luma event an event page covers is left out:
 * the page lists it in `lumaEvents`, or it is on the same day in the same town.
 */
export function mergePastEvents(
	pages: DescriptivePost[],
	lumaEntries: (Pick<Entry, 'event' | 'tags'> & Partial<Pick<Entry, 'calendar' | 'hosts'>>)[],
	/** Every event page, past or not, so a Luma event an upcoming page covers isn't listed either */
	allPages: DescriptivePost[] = pages,
	/** Our chapters, whose calendars give their events a country */
	countries: ChapterCountries = NO_CHAPTERS
): PastEventRow[] {
	const pageRows = pages.map(pageRow)
	const covered = new Set(allPages.flatMap((page) => (page.lumaEvents ?? []).map(lumaKey)))
	// Same first day, and the town is one of the places the page names ("Paris and cities around the world")
	const towns = (place?: string) =>
		(place ?? '')
			.toLowerCase()
			.split(/,| and /)
			.map((part) => part.trim())
	const sameDayAndPlace = (row: PastEventRow) =>
		Boolean(row.place) &&
		allPages
			.map(pageRow)
			.some(
				(page) => page.start === row.start && towns(page.place).includes(row.place!.toLowerCase())
			)
	const lumaRows = lumaEntries
		.filter(isLumaProtest)
		// US events are listed through our US affiliate
		.filter(isListedLumaEvent)
		.filter((entry) => !covered.has(lumaKey(entry.event.url)))
		// One event can sit on several calendars (a chapter's and PauseAI's)
		.filter(firstOf((entry) => entry.event.api_id || lumaKey(entry.event.url)))
		.map((entry) => ({ calendar: entry.event.calendar_api_id, row: lumaRow(entry, countries) }))
		.filter(({ row }) => !sameDayAndPlace(row))
		// Or be entered twice, on different calendars: same day, same town. Two protests on one calendar both stay.
		.filter(onceAcrossCalendars())
		.map(({ row }) => row)
	return [...pageRows, ...lumaRows].sort((a, b) => b.start.localeCompare(a.start))
}

/** Drops a row when another calendar already gave one on the same day in the same town */
function onceAcrossCalendars(): (item: { calendar?: string; row: PastEventRow }) => boolean {
	const calendarsByDayAndTown = new Map<string, string | undefined>()
	return ({ calendar, row }) => {
		if (!row.place) return true
		const key = `${row.start}|${row.place.toLowerCase()}`
		if (!calendarsByDayAndTown.has(key)) {
			calendarsByDayAndTown.set(key, calendar)
			return true
		}
		return calendarsByDayAndTown.get(key) === calendar
	}
}

/** A filter that keeps the first item for each key */
function firstOf<T>(key: (item: T) => string): (item: T) => boolean {
	const seen = new Set<string>()
	return (item) => {
		const k = key(item)
		if (seen.has(k)) return false
		seen.add(k)
		return true
	}
}

/** Rows grouped by year, newest year first */
export function byYear(rows: PastEventRow[]): { year: string; rows: PastEventRow[] }[] {
	const years = new Map<string, PastEventRow[]>()
	for (const row of rows) {
		const year = row.start.slice(0, 4) || 'Earlier'
		years.set(year, [...(years.get(year) ?? []), row])
	}
	return [...years].map(([year, rows]) => ({ year, rows }))
}
