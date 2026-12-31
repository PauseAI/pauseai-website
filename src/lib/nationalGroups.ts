import type { NationalGroupsApiResponse } from '$api/national-groups/+server.js'
import { chatLinksOf, httpsLink } from '$lib/chapterChatLinks'
import { countryCode } from '$lib/eventCountries'
import type { NationalGroup, NationalGroupLink } from '$lib/types'
import { withAbortAfter } from '$lib/utils'

const TIMEOUT_MS = 8000

/**
 * Fetches national groups data from the API
 * @returns {Promise<NationalGroupsApiResponse | null>} The list of national groups, or null when the read fails or times out
 */
export async function fetchNationalGroups(): Promise<NationalGroupsApiResponse | null> {
	try {
		return await withAbortAfter(TIMEOUT_MS, async (signal) => {
			// The browser's own copy (kept an hour) may be older than the list the page was built
			// with, so it is revalidated; the CDN's copy is purged by each deploy
			const response = await fetch('/api/national-groups', { signal, cache: 'no-cache' })
			if (!response.ok) {
				throw new Error('Failed to fetch national groups')
			}
			const data = (await response.json()) as NationalGroupsApiResponse
			// A browser or the CDN may hold an answer from the deploy before the list had country codes
			// and map points, for the hour it is cached. Removable once that hour has passed.
			if (data.some((group) => !Array.isArray(group.countryCodes)))
				throw new Error('National groups in the shape of an earlier deploy')
			return data
		})
	} catch (error) {
		console.error('Error loading national groups:', error)
		return null
	}
}

/**
 * Countries whose chapter the CRM lists but the site leaves off /communities, the event calendars, the
 * materials tools and the press and about pages' count (pauseai-website#1056).
 */
const UNLISTED_COUNTRIES = new Set(['US'])

export const sameCountry = (a: string, b: string) =>
	a.trim().toLowerCase() === b.trim().toLowerCase()

/** What tells which countries a chapter covers */
type Covering = Pick<NationalGroup, 'name' | 'countryCodes'>

/** A chapter's countries: its codes, else the country its name is, if it is one */
export function chapterCountryCodes(group: Covering): string[] {
	if (group.countryCodes.length) return group.countryCodes
	const code = countryCode(group.name)
	return code ? [code] : []
}

/**
 * The country a chapter's events count under: the one it is named after when it covers several,
 * else the first by code. Undefined when it covers none.
 */
export function chapterCountryCode(group: NationalGroup): string | undefined {
	const codes = chapterCountryCodes(group)
	const named = countryCode(group.name)
	return named && codes.includes(named) ? named : [...codes].sort()[0]
}

/** The chapters the site lists */
export function listedChapters(groups: NationalGroup[]): NationalGroup[] {
	return groups.filter(
		(group) => !chapterCountryCodes(group).some((code) => UNLISTED_COUNTRIES.has(code))
	)
}

/** The Luma calendars of the chapters the site lists, each once */
export function chapterCalendarIds(groups: NationalGroup[]): string[] {
	return [...new Set(listedChapters(groups).flatMap((chapter) => chapter.lumaCalendarId ?? []))]
}

/**
 * A country's chapter: the one named after it, else the first covering it. Takes any spelling the
 * country list knows ("Czechia" finds the CRM's "Czech Republic").
 */
export function chapterForCountry<Group extends Covering>(
	groups: readonly Group[],
	country: string
): Group | undefined {
	const named = groups.find((group) => sameCountry(group.name, country))
	if (named) return named
	const code = countryCode(country)
	return code ? groups.find((group) => chapterCountryCodes(group).includes(code)) : undefined
}

/** In the order a chapter's main link is chosen from them */
const MAIN_LINK_FIELDS: NationalGroupLink[] = [
	'website',
	'whatsappLink',
	'discordLink',
	'lumaLink',
	'linktreeLink',
	'instagramLink',
	'tiktokLink',
	'facebookLink',
	'youtubeLink',
	'linkedinLink',
	'substackLink',
	'xLink',
	'blueskyLink'
]

const EMAIL = /^[^\s@:/?#]+@[^\s@:/?#]+\.[^\s@:/?#]+$/

/**
 * Where a chapter's name links: its website, else its first chat or social profile, else its email,
 * else a chat group. Always an https or mailto link, or '' when it has none: leads type these links
 * in, and they reach hrefs.
 */
export function chapterLink(group: NationalGroup): string {
	for (const field of MAIN_LINK_FIELDS) {
		const link = httpsLink(group[field])
		if (link) return link
	}
	const email = group.email?.trim() ?? ''
	if (EMAIL.test(email)) return `mailto:${email}`
	return chatLinksOf(group)[0]?.url ?? ''
}
