import type { NationalGroup, StrictPost } from '$lib/types'
import escape from 'escape-html'
import { chatLinksOf, type ChatLink } from '$lib/chapterChatLinks'
import { chapterForCountry, chapterLink, listedChapters } from '$lib/nationalGroups'
import adjacentCommunitiesJson from './adjacent-communities.json'
import pauseAICommunitiesJson from './pauseai-communities.json'

type RawCommunity = {
	name: string
	lat: number
	lon: number
	/** Empty local-community links fall back to the parent national chapter, then to PauseAI Global's Discord */
	link: string
	/** The country of the national chapter a local community belongs to, in any spelling countryCode knows */
	parent_name?: string
}

export type Community = {
	name: string
	/** Absent for a national chapter the CRM has no map point for yet: listed, but not on the map */
	lat?: number
	lon?: number
	link: string
	type: 'local' | 'national' | 'adjacent'
	/** A local community's national chapter, or the country it names when there is none */
	country?: string
	countryLocal?: string
	/** Chat groups shown next to the main link, e.g. one per language */
	chatLinks?: ChatLink[]
	image?: string
}

export const communitiesMeta: StrictPost = {
	title: 'Find your PauseAI Community',
	description: 'A map of all PauseAI communities, people and events around the world.',
	date: '2023-12-15',
	slug: 'communities',
	categories: []
}

// Placeholders kept out of the JSON files; a community with a real link of its own points
// there directly. PauseAI Global's own Discord invite.
const GLOBAL_DISCORD_URL = 'https://discord.gg/CR5u5BTBwy'

const LINK_PLACEHOLDERS: Record<string, string> = {
	$$DISCORD_GERMANY$$: 'https://discord.gg/VuVVyJQ37M',
	$$WHATSAPP_ITALY$$: 'https://chat.whatsapp.com/Cue9aeK6kpJFoDxT3xV9Zx',
	$$WEBSITE_US$$: 'https://www.pauseai-us.org/local-groups/'
}

const localCommunities: RawCommunity[] = pauseAICommunitiesJson.communities
const adjacentCommunities: RawCommunity[] = adjacentCommunitiesJson.communities

for (const community of [...adjacentCommunities, ...localCommunities]) {
	if (!(
		community.link.startsWith('http') ||
		community.link.startsWith('mailto') ||
		community.link in LINK_PLACEHOLDERS ||
		community.link.length === 0
	)) {
		throw Error('Invalid link for community: ' + community.name)
	}
}

function nationalCommunity(group: NationalGroup): Community {
	return {
		name: group.name,
		lat: group.lat,
		lon: group.lon,
		link: chapterLink(group),
		type: 'national',
		countryLocal: group.countryLocal,
		chatLinks: chatLinksOf(group),
		image: group.image
	}
}

/** Northernmost first; those without a map point last */
const byLatitude = (communities: Community[]) =>
	communities.sort((a, b) => (b.lat ?? -Infinity) - (a.lat ?? -Infinity))

/**
 * Every community, PauseAI communities last to render them on top. A local community whose link is
 * empty points to its national chapter's link, else to PauseAI Global's Discord. With no chapters
 * (a build without the list), the local and adjacent communities are all there is.
 */
export function buildCommunities(groups: NationalGroup[]): Community[] {
	const listed = listedChapters(groups)
	const locals = localCommunities.map((community): Community => {
		const parent = community.parent_name
			? chapterForCountry(listed, community.parent_name)
			: undefined
		const parentLink = parent ? chapterLink(parent) : ''
		return {
			...community,
			type: 'local',
			country: parent?.name ?? community.parent_name,
			link: LINK_PLACEHOLDERS[community.link] || community.link || parentLink || GLOBAL_DISCORD_URL
		}
	})
	const adjacent = adjacentCommunities.map((community): Community => ({
		...community,
		type: 'adjacent',
		link: LINK_PLACEHOLDERS[community.link] || community.link
	}))
	return [
		...byLatitude(adjacent),
		...byLatitude(locals),
		...byLatitude(listed.map(nationalCommunity))
	]
}

/**
 * The communities after the browser read the chapter list again: built from that list, or the ones
 * the page already has when the read failed. `changed` tells whether the map's markers and popups
 * need redrawing.
 */
export function refreshCommunities(
	current: Community[],
	groups: NationalGroup[] | null
): { communities: Community[]; changed: boolean } {
	if (!groups) return { communities: current, changed: false }
	const communities = buildCommunities(groups)
	return { communities, changed: JSON.stringify(communities) !== JSON.stringify(current) }
}

/** The chat platform a chat link is on, from its URL, or undefined if it isn't a known one */
export function chatPlatform(chatLink: ChatLink): 'KakaoTalk' | undefined {
	return /^https:\/\/open\.kakao\.com\//.test(chatLink.url) ? 'KakaoTalk' : undefined
}

/** A chat link's accessible name and tooltip, e.g. "KakaoTalk 한국어 chat group" */
export function chatLinkTitle(chatLink: ChatLink): string {
	const platform = chatPlatform(chatLink)
	return `${platform ? platform + ' ' : ''}${chatLink.label} chat group`
}

/** "KakaoTalk" when all of a community's chat links are on it, else "Chat" */
function chatHeading(chatLinks: ChatLink[]): string {
	const platforms = new Set(chatLinks.map(chatPlatform))
	const [only] = platforms
	return platforms.size === 1 && only ? only : 'Chat'
}

/** The HTML of a community's map popup: its name linking to its main link, then any chat groups */
export function popupHtml(community: Community): string {
	const name = `<h3><a href="${escape(community.link || GLOBAL_DISCORD_URL)}">${escape(community.name)}</a></h3>`
	const chatLinks = community.chatLinks ?? []
	if (chatLinks.length === 0) return name
	const links = chatLinks
		.map(
			(c) => `<a href="${escape(c.url)}" title="${escape(chatLinkTitle(c))}">${escape(c.label)}</a>`
		)
		.join(' · ')
	return `${name}<p>${escape(chatHeading(chatLinks))}: ${links}</p>`
}
