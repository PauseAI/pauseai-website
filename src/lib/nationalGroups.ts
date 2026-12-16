import type { NationalGroupsApiResponse } from '$api/national-groups/+server.js'
import { chatLinksOf, httpsLink } from '$lib/chapterChatLinks'
import { countryCode } from '$lib/eventCountries'
import type { NationalGroup, NationalGroupLink } from '$lib/types'

/**
 * Fetches national groups data from the API
 * @returns {Promise<NationalGroupsApiResponse>} The list of national groups
 */
export async function fetchNationalGroups(): Promise<NationalGroupsApiResponse> {
	try {
		const response = await fetch('/api/national-groups')
		if (!response.ok) {
			throw new Error('Failed to fetch national groups')
		}
		const data = (await response.json()) as NationalGroupsApiResponse
		return data
	} catch (error) {
		console.error('Error loading national groups:', error)
		return []
	}
}

/**
 * Countries whose chapter the CRM lists but the site leaves off /communities, the event calendars, the
 * materials tools and the press page's count (pauseai-website#1056).
 */
const UNLISTED_COUNTRIES = new Set(['US'])

/** A chapter's countries: its codes, else the country its name is, if it is one */
function chapterCountryCodes(group: NationalGroup): string[] {
	if (group.countryCodes?.length) return group.countryCodes
	const code = countryCode(group.name)
	return code ? [code] : []
}

/** The chapter's one country, or undefined when it covers several or none */
export function chapterCountryCode(group: NationalGroup): string | undefined {
	const codes = chapterCountryCodes(group)
	return codes.length === 1 ? codes[0] : undefined
}

/** The chapters the site lists */
export function listedChapters(groups: NationalGroup[]): NationalGroup[] {
	return groups.filter(
		(group) => !chapterCountryCodes(group).some((code) => UNLISTED_COUNTRIES.has(code))
	)
}

/**
 * The chapter covering a country, by its name in any spelling the country list knows ("Czechia" finds
 * the CRM's "Czech Republic").
 */
export function chapterForCountry(
	groups: NationalGroup[],
	country: string
): NationalGroup | undefined {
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
