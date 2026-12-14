import nationalChaptersJson from '$lib/data/national-chapters.json'
import { countryCode, countryName } from '$lib/eventCountries'

/** Each national chapter's Luma calendar id, mapped to its country code */
const countryByCalendar = new Map(
	nationalChaptersJson.communities
		.filter((chapter) => chapter.lumaCalendarId)
		.map((chapter) => [chapter.lumaCalendarId as string, countryCode(chapter.name)])
)

/** Country names that may appear in an event title, mapped to their codes */
let titleNames: [RegExp, string][] | undefined

function namesInTitles(): [RegExp, string][] {
	if (titleNames) return titleNames
	const names = new Map<string, string>()
	// English names of every country
	const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
	for (const a of letters)
		for (const b of letters) {
			const code = a + b
			if (Intl.getCanonicalLocales(`und-${code}`)[0] !== `und-${code}`) continue
			const name = countryName(code)
			if (name !== code && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), code)
		}
	// Our chapters' local names (Nederland, Sverige, Österreich, …), and a few more used in event titles
	for (const chapter of nationalChaptersJson.communities) {
		const code = countryCode(chapter.name)
		if (code && chapter.country_local) names.set(chapter.country_local.toLowerCase(), code)
	}
	for (const [name, code] of [
		['danmark', 'DK'],
		['norge', 'NO'],
		['suomi', 'FI'],
		['schweiz', 'CH'],
		['suisse', 'CH'],
		['svizzera', 'CH'],
		['slovensko', 'SK'],
		['brasil', 'BR'],
		['belgique', 'BE'],
		['belgië', 'BE']
	])
		names.set(name, code)
	const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	// Longest names first, so "South Korea" wins over "Korea"
	titleNames = [...names]
		.sort(([a], [b]) => b.length - a.length)
		.map(([name, code]) => [new RegExp(`(^|[^\\p{L}])${escape(name)}($|[^\\p{L}])`, 'iu'), code])
	// Our chapters' two-letter codes, as a whole word in capitals ("CH Online Meetup")
	for (const chapter of nationalChaptersJson.communities) {
		const code = countryCode(chapter.name)
		if (code) titleNames.push([new RegExp(`(^|[^\\p{L}])${code}($|[^\\p{L}])`, 'u'), code])
	}
	return titleNames
}

/** The country named in an event title, if any: "PauseAI Portugal Call" is PT, "CH Online Meetup" is CH */
export function countryInTitle(title: string): string | undefined {
	return namesInTitles().find(([pattern]) => pattern.test(title))?.[1]
}

type LumaListing = {
	event: {
		name: string
		geo_address_info?: { country_code?: string; country?: string } | null
		calendar_api_id?: string
	}
	tags?: { name: string }[]
}

export type EventReach = {
	/** Where it takes place; undefined when we can't tell */
	country?: string
	/** An online event anyone anywhere can join: listed under every country */
	openToAll: boolean
}

/**
 * Where a Luma event counts, in order:
 * 1. its venue's country;
 * 2. on a chapter's calendar: that chapter's country;
 * 3. on PauseAI's own calendar without a venue: a country named in its title;
 * 4. otherwise, without a venue: online and open to all, listed under every country.
 * Organisers can override with Luma tags: "International" lists it under every country; "Local" never does (rules
 * 1 to 3, else Online only).
 */
export function lumaEventReach(entry: LumaListing, readFromCalendar?: string): EventReach {
	const { event } = entry
	const tags = (entry.tags ?? []).map((tag) => tag.name.trim().toLowerCase())
	const geo = event.geo_address_info
	const fromVenue = geo?.country_code || countryCode(geo?.country ?? '')
	const fromChapter =
		(event.calendar_api_id && countryByCalendar.get(event.calendar_api_id)) ||
		(readFromCalendar && countryByCalendar.get(readFromCalendar)) ||
		undefined
	const fromTitle = !geo && !fromChapter ? countryInTitle(event.name) : undefined
	const country = (fromVenue || fromChapter || fromTitle)?.toUpperCase()
	if (tags.includes('international')) return { country, openToAll: true }
	if (tags.includes('local')) return { country, openToAll: false }
	return { country, openToAll: !geo && !country }
}

/** A Luma event's country by the rules above, or undefined */
export function lumaCountryCode(entry: LumaListing, readFromCalendar?: string): string | undefined {
	return lumaEventReach(entry, readFromCalendar).country
}
