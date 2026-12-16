import { chapterCountryCode, listedChapters } from '$lib/nationalGroups'
import { countryCode, countryName } from '$lib/eventCountries'
import type { NationalGroup } from '$lib/types'

/**
 * Countries without a national chapter whose groups run calls on PauseAI's calendar, named in their titles
 * ("PauseAI Portugal Call"). Title matching is limited to these and our chapters' countries, so that names like
 * Chad, Jordan or Georgia in a title don't read as a country.
 */
const TITLE_COUNTRIES_WITHOUT_CHAPTER = ['PT', 'NO', 'SK', 'DK', 'FI']

/** Other names for these countries that appear in event titles */
const TITLE_ALIASES: [string, string][] = [
	['danmark', 'DK'],
	['norge', 'NO'],
	['suomi', 'FI'],
	['schweiz', 'CH'],
	['suisse', 'CH'],
	['svizzera', 'CH'],
	['slovensko', 'SK'],
	['belgique', 'BE'],
	['belgië', 'BE'],
	['scotland', 'GB'],
	['england', 'GB'],
	['wales', 'GB'],
	['northern ireland', 'GB'],
	['uk', 'GB']
]

/** What tells our chapters' countries apart in Luma events: build it with chapterCountries */
export type ChapterCountries = {
	/** Each chapter's Luma calendar id, mapped to its country code */
	byCalendar: Map<string, string>
	/** Country names that may appear in an event title, mapped to their codes */
	titleNames: [RegExp, string][]
}

/** The lookups for these chapters; the ones the site doesn't list are left out */
export function chapterCountries(groups: NationalGroup[]): ChapterCountries {
	const chapters = listedChapters(groups)
	const byCalendar = new Map<string, string>()
	for (const chapter of chapters) {
		const code = chapterCountryCode(chapter)
		if (chapter.lumaCalendarId && code) byCalendar.set(chapter.lumaCalendarId, code)
	}
	const names = new Map<string, string>()
	const chapterCodes = [
		...new Set(chapters.flatMap((chapter) => chapterCountryCode(chapter) ?? []))
	]
	for (const code of [...chapterCodes, ...TITLE_COUNTRIES_WITHOUT_CHAPTER])
		names.set(countryName(code).toLowerCase(), code)
	// Our chapters' local names (Nederland, Sverige, Österreich, …)
	for (const chapter of chapters) {
		const code = chapterCountryCode(chapter)
		if (code && chapter.countryLocal) names.set(chapter.countryLocal.toLowerCase(), code)
	}
	for (const [name, code] of TITLE_ALIASES) names.set(name, code)
	const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	// Longest names first, so "Northern Ireland" wins over "Ireland" and "South Korea" over "Korea"
	const titleNames = [...names]
		.sort(([a], [b]) => b.length - a.length)
		.map(([name, code]): [RegExp, string] => [
			new RegExp(`(^|[^\\p{L}])${escape(name)}($|[^\\p{L}])`, 'iu'),
			code
		])
	// A chapter's two-letter code only right after "PauseAI" ("PauseAI CH Online Meetup"), never on its own
	for (const code of chapterCodes)
		// "PauseAI" in any case, the code in capitals: "PauseAI in London" is not India
		titleNames.push([new RegExp(`[Pp][Aa][Uu][Ss][Ee] ?[Aa][Ii] ${code}($|[^\\p{L}])`, 'u'), code])
	return { byCalendar, titleNames }
}

/** The country named in an event title, if any: "PauseAI Portugal Call" is PT, "CH Online Meetup" is CH */
export function countryInTitle(title: string, countries: ChapterCountries): string | undefined {
	return countries.titleNames.find(([pattern]) => pattern.test(title))?.[1]
}

type LumaListing = {
	event: {
		name: string
		geo_address_info?: { country_code?: string; country?: string } | null
		calendar_api_id?: string
		/** "offline" for an event in person, even when its address is for guests only */
		location_type?: string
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
 * 4. otherwise, an online event (not in person) without a venue: open to all, listed under every country. An event
 *    in person whose address is hidden from us gets no country (All countries only).
 * Organisers can override with Luma tags: "International" lists it under every country; "Local" never does (rules
 * 1 to 3, else Online only).
 */
export function lumaEventReach(
	entry: LumaListing,
	countries: ChapterCountries,
	readFromCalendar?: string
): EventReach {
	const { event } = entry
	const tags = (entry.tags ?? []).map((tag) => tag.name.trim().toLowerCase())
	const geo = event.geo_address_info
	const fromVenue = geo?.country_code || countryCode(geo?.country ?? '')
	const fromChapter =
		(event.calendar_api_id && countries.byCalendar.get(event.calendar_api_id)) ||
		(readFromCalendar && countries.byCalendar.get(readFromCalendar)) ||
		undefined
	const fromTitle = !geo && !fromChapter ? countryInTitle(event.name, countries) : undefined
	const country = (fromVenue || fromChapter || fromTitle)?.toUpperCase()
	if (tags.includes('international')) return { country, openToAll: true }
	if (tags.includes('local')) return { country, openToAll: false }
	const online = event.location_type !== 'offline'
	return { country, openToAll: online && !geo && !country }
}

/** A Luma event's country by the rules above, or undefined */
export function lumaCountryCode(
	entry: LumaListing,
	countries: ChapterCountries,
	readFromCalendar?: string
): string | undefined {
	return lumaEventReach(entry, countries, readFromCalendar).country
}
