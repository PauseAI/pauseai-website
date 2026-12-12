import type { StrictPost } from '$lib/types'
import escape from 'escape-html'
import type { ChatLink } from '$lib/chapterChatLinks'
import adjacentCommunitiesJson from './adjacent-communities.json'
import pauseAICommunitiesJson from './pauseai-communities.json'
import nationalChaptersJson from '$lib/data/national-chapters.json'
import type { ChapterCommunity } from './chapter-feeds'

export type CommunitiesConfiguration = {
	communities: RawCommunity[]
}

type RawCommunity = {
	name: string
	lat: number
	lon: number
	/** Empty local-community links fall back to the parent national chapter, then to PauseAI Global's Discord */
	link: string
	parent_name?: string
	country_local?: string
	/** Chat groups shown next to the main link, e.g. one per language; filled by the chapter sync */
	chatLinks?: ChatLink[]
}

export type Community = RawCommunity & {
	type: 'local' | 'national' | 'adjacent'
	country?: string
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

const LINK_PLACEHOLDERS = {
	$$DISCORD_GERMANY$$: 'https://discord.gg/VuVVyJQ37M',
	$$DISCORD_FRANCE$$: 'https://discord.gg/vyXGd7AeGc',
	$$WHATSAPP_ITALY$$: 'https://chat.whatsapp.com/Cue9aeK6kpJFoDxT3xV9Zx',
	$$WEBSITE_US$$: 'https://www.pauseai-us.org/local-groups/'
}

const toLocal = (c: RawCommunity): Community => ({
	...c,
	type: 'local',
	country:
		nationalChaptersJson.communities.find((n) => c.parent_name?.includes(n.name))?.name || undefined // Use undefined instead of null
})

const staticPauseAICommunities: RawCommunity[] = (
	pauseAICommunitiesJson satisfies CommunitiesConfiguration
).communities

const adjacentCommunities: Community[] = (
	adjacentCommunitiesJson satisfies CommunitiesConfiguration
).communities.map((c) => ({ ...c, type: 'adjacent' }))

const nationalChapters: Community[] = (
	nationalChaptersJson satisfies CommunitiesConfiguration
).communities.map((c) => ({
	...c,
	type: 'national',
	link: c.link // Ensure the link is passed through
}))

/**
 * Where a local community's empty link points: the parent national chapter first,
 * PauseAI Global's Discord when there is no chapter with a link of its own.
 * National and adjacent communities keep their own (possibly empty) link.
 */
function resolveLink(community: Community): string {
	if (community.link.length > 0 || community.type !== 'local') return community.link
	const parent = nationalChapters.find((n) => community.parent_name?.includes(n.name))
	return parent?.link.length ? parent.link : GLOBAL_DISCORD_URL
}

for (const community of [
	...adjacentCommunities,
	...staticPauseAICommunities.map(toLocal),
	...nationalChapters
]) {
	if (!(
		community.link.startsWith('http') ||
		community.link.startsWith('mailto') ||
		community.link in LINK_PLACEHOLDERS ||
		community.link.length === 0
	)) {
		throw Error('Invalid link for community: ' + community.name)
	}
	for (const chatLink of community.chatLinks ?? []) {
		if (!chatLink.url.startsWith('https://') || chatLink.label.trim().length === 0) {
			throw Error('Invalid chat link for community: ' + community.name)
		}
	}
}

/**
 * All communities, PauseAI communities last to render them on top.
 *
 * `chapterCommunities`: local groups read from national chapters' own feeds (chapter-feeds.ts).
 * For a chapter listed there, its feed replaces its entries in pauseai-communities.json; every
 * other chapter keeps the static list.
 */
export function buildCommunities(
	chapterCommunities: ReadonlyMap<string, ChapterCommunity[]> = new Map()
): Community[] {
	const fedChapter = (c: RawCommunity) =>
		[...chapterCommunities.keys()].some((chapter) => c.parent_name?.includes(chapter))
	const pauseAICommunities: Community[] = [
		...staticPauseAICommunities.filter((c) => !fedChapter(c)),
		...[...chapterCommunities.values()].flat()
	].map(toLocal)
	return [
		...[...adjacentCommunities].sort((a, b) => b.lat - a.lat),
		...pauseAICommunities.sort((a, b) => b.lat - a.lat),
		...[...nationalChapters].sort((a, b) => b.lat - a.lat)
	].map((community) => ({
		...community,
		link: (LINK_PLACEHOLDERS as Record<string, string>)[community.link] || resolveLink(community)
	}))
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
