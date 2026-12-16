import * as Calendar from '$lib/clients/luma/calendar'
import { isListedLumaEvent } from '$lib/usLumaEvents'
import { chapterCountries, lumaEventReach, type EventReach } from '$lib/chapterCountries'
import * as GoogleCalendar from '$lib/clients/google-calendar'
import { geocodeAll } from '$lib/geocode.js'
import { generateCacheControlRecord } from '$lib/utils.js'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'
import { listedChapters } from '$lib/nationalGroups'
import { getNationalGroups, nationalGroupsBackgroundWork } from '$lib/server/nationalGroups'
import { platformWaitUntil } from '$lib/server/onboardingEmail/chapter.js'

export type CalendarResponse = {
	entries: {
		event: Event
	}[]
}

export type Event = {
	name: string
	url: string
	geo_latitude: number | undefined
	geo_longitude: number | undefined
	start_at: Date
	/** IANA zone the event is set in (Luma only); clients fall back to the viewer's zone */
	timezone?: string
	/** Luma: town, or "Online", or blank when the venue is for guests only. Google: the feed's free-form location */
	place?: string
	/** Luma cover image */
	cover_url?: string
	/** ISO 3166-1 alpha-2 code of the country it counts under (see lumaEventReach); absent when unknown */
	country_code?: string
	/** An online event anyone anywhere can join: listed under every country */
	open_to_all?: boolean
}

function reachFields({
	country,
	openToAll
}: EventReach): Pick<Event, 'country_code' | 'open_to_all'> {
	return { country_code: country, ...(openToAll ? { open_to_all: true } : {}) }
}

export const prerender = false

// Google Calendars are pulled through their public iCal feeds (node-ical).
// `cid` share links carry the raw calendar ID.
// `countries` restricts the Mapbox geocoding of the feed's free-form
// locations to the calendar's own turf, so fuzzy matches can't wander
// abroad (PauseAI CZ's "Dobrá čajovna, Brno" otherwise resolves to Dora in
// Borno, Nigeria).
// `country` is the country its events are in, for the /events country filter.
const GOOGLE_CALENDARS: { id: string; countries?: string; country?: string }[] = [
	{
		id: '24db6e4f75a3f41c70a5001e1ec9eb278705a03491db2b4c436e21bb95e578ed@group.calendar.google.com',
		countries: 'cz',
		country: 'CZ'
	}
]

// Recurring events have to be expanded into instances for a bounded window,
// so Google feeds are read ~one year ahead. The `days` filter below narrows
// what is actually served; this only bounds how far expansion is meaningful.
const GOOGLE_HORIZON_DAYS = 365

/** Pages of 50 upcoming events read per Luma calendar */
const FUTURE_PAGES = 4

/** How long an answer without the chapters' events is cached: as long as getNationalGroups waits before it reads again */
const WITHOUT_CHAPTERS_MAX_AGE = 60

export const GET: RequestHandler = async ({ url, setHeaders, platform }) => {
	const daysStr = url.searchParams.get('days')
	const days = daysStr ? parseInt(daysStr) : null

	// Every upcoming event of each calendar, following Luma's pagination: up to 200 per calendar (4 pages of 50).
	// A failure on PauseAI's own calendar fails the request.
	const [groups, globalItems] = await Promise.all([
		getNationalGroups().finally(() =>
			platformWaitUntil(platform)?.(nationalGroupsBackgroundWork())
		),
		Calendar.getAllItems(Calendar.GLOBAL_CALENDAR_ID, 'future', FUTURE_PAGES)
	])
	// Without the chapter list (the CRM down, with no copy of it) only PauseAI's own calendar is read
	const countries = chapterCountries(groups ?? [])
	const chapterCalendarIds = [
		...new Set(listedChapters(groups ?? []).flatMap((chapter) => chapter.lumaCalendarId ?? []))
	]
	const calendarIds = [Calendar.GLOBAL_CALENDAR_ID, ...chapterCalendarIds]
	const allItems = [
		globalItems,
		...(await Promise.all(
			chapterCalendarIds.map((id) =>
				Calendar.getAllItems(id, 'future', FUTURE_PAGES).catch((error: unknown) => {
					// The CRM resolves chapters' calendar ids from their leads' Luma links, so one gone
					// stale leaves out that chapter's events rather than every event
					console.error(`Could not read upcoming events of ${id} from Luma:`, error)
					return []
				})
			)
		))
	]

	const mergedEntries: CalendarResponse['entries'] = allItems.flatMap((entries, index) =>
		// US events are listed through our US affiliate (see usLumaEvents)
		entries.filter(isListedLumaEvent).map((entry) => ({
			event: {
				name: entry.event.name,
				url: entry.event.url,
				geo_latitude: entry.event.coordinate?.latitude,
				geo_longitude: entry.event.coordinate?.longitude,
				start_at: new Date(entry.event.start_at),
				timezone: entry.event.timezone || undefined,
				place:
					entry.event.geo_address_info?.city ||
					(entry.event.geo_address_info || entry.event.location_type === 'offline' ? '' : 'Online'),
				cover_url: entry.event.cover_url || undefined,
				...reachFields(lumaEventReach(entry, countries, calendarIds[index]))
			}
		}))
	)

	const googleFrom = new Date()
	const googleTo = new Date()
	googleTo.setDate(googleTo.getDate() + GOOGLE_HORIZON_DAYS)

	const googleCalendars = await Promise.all(
		GOOGLE_CALENDARS.map(async (calendar) => ({
			calendar,
			data: await GoogleCalendar.getCalendar({ calendarId: calendar.id })
		}))
	)

	for (const { calendar, data } of googleCalendars) {
		const calendarId = calendar.id
		const vevents = Object.values(data).filter(GoogleCalendar.isVEVENT)
		// Geocode each distinct location once, in one parallel wave — recurring
		// occurrences share their venue, so repeat hits come from the cache.
		const locations = new Set<string>()
		const instanceRuns = vevents.map((vevent) => ({
			vevent,
			instances: GoogleCalendar.expandRecurringEvent(vevent, {
				from: googleFrom,
				to: googleTo
			}).filter((instance) => instance.event.status !== 'CANCELLED')
		}))
		for (const { instances } of instanceRuns) {
			for (const instance of instances) {
				const location = GoogleCalendar.text(instance.event.location)
				if (location) locations.add(location)
			}
		}
		const coordinates = await geocodeAll([...locations], { countries: calendar.countries })
		for (const { vevent, instances } of instanceRuns) {
			for (const instance of instances) {
				const location = GoogleCalendar.text(instance.event.location)
				const coords = location ? coordinates.get(location) : undefined
				const uid = GoogleCalendar.text(instance.event.uid)
				mergedEntries.push({
					event: {
						name: GoogleCalendar.text(instance.summary),
						// Feeds carry no per-event URL; deep-link to the owning event's
						// detail page, falling back to the calendar itself when the
						// feed omits the UID.
						url: uid
							? GoogleCalendar.eventUrl(uid, calendarId)
							: GoogleCalendar.calendarUrl(calendarId),
						geo_latitude: coords?.latitude,
						geo_longitude: coords?.longitude,
						start_at: new Date(instance.start),
						timezone: GoogleCalendar.eventTimeZone(vevent, data),
						place: location ?? '',
						// A chapter's feed is in its own country
						country_code: calendar.country
					}
				})
			}
		}
	}

	// De-duplicate by URL + start time — Google feeds repeat the calendar's
	// subscribe URL for every event, and the same Luma event can appear via
	// several chapter calendars.
	const uniqueEntries = Array.from(
		new Map(
			mergedEntries.map((entry) => [
				`${entry.event.url}|${entry.event.start_at.toISOString()}|${entry.event.name}`,
				entry
			])
		).values()
	)

	let filteredEntries = uniqueEntries

	if (days !== null && !isNaN(days)) {
		const now = new Date()
		const limit = new Date()
		limit.setDate(now.getDate() + days)

		filteredEntries = uniqueEntries.filter((entry) => {
			const startAt = entry.event.start_at
			return startAt >= now && startAt <= limit
		})
	}

	// Sort by start date
	filteredEntries.sort((a, b) => a.event.start_at.getTime() - b.event.start_at.getTime())

	const response: CalendarResponse = {
		entries: filteredEntries
	}

	setHeaders({
		...generateCacheControlRecord({
			public: true,
			maxAge: groups ? 60 * 60 : WITHOUT_CHAPTERS_MAX_AGE
		}),
		// Netlify's CDN leaves query strings out of its cache key unless told: without this, /api/calendar (every
		// upcoming event, for /events) and /api/calendar?days=30 (the map, banner and lists) share one cached answer
		'Netlify-Vary': 'query=days'
	})
	return json(response)
}
