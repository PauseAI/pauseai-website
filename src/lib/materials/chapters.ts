/**
 * Where a design or code points people to: PauseAI as a whole, or one of its national chapters. The chapters come
 * from the CRM's chapter list as the /tools layout was built with it (setChapters), so the tools never keep a list
 * of their own.
 */
import { countryCode } from '$lib/eventCountries'
import { chapterCountryCodes, chapterLink, listedChapters } from '$lib/nationalGroups'
import type { NationalGroup } from '$lib/types'
import { inBrandFonts } from './canvasFonts'
import { displayLink } from './qrCaption'
import { getTemplate } from './templates'

export interface Chapter {
	/** Empty for PauseAI as a whole. Otherwise the chapter's country, in English, as the chapter list names it. */
	id: string
	/** How a volunteer finds it in a list: "United Kingdom", or "Germany (Deutschland)". */
	label: string
	/** The country's English name, or empty for PauseAI as a whole. */
	country: string
	/** The chapter's own site or group link, or pauseai.info. */
	link: string
	/** What a design's header calls the country: its local name where the list has one, "UK" for the United Kingdom. */
	shortName: string
	/** The chapter's Luma calendar, for filling in a design from one of its events. */
	lumaCalendarId?: string
	/** Its countries' codes, which find it under another spelling of its name ("Czechia"). */
	countryCodes: string[]
}

export const GLOBAL_LINK = 'https://pauseai.info'

export const GLOBAL_CHAPTER: Chapter = {
	id: '',
	label: 'Global (no country)',
	country: '',
	link: GLOBAL_LINK,
	shortName: '',
	countryCodes: []
}

/** Names too long for a design's header, and what volunteers there call their country. */
const SHORT_NAMES: Record<string, string> = { 'United Kingdom': 'UK' }

/** The national chapters the site lists, by label. */
export function toChapters(groups: NationalGroup[]): Chapter[] {
	return listedChapters(groups)
		.map((group) => {
			const { name, countryLocal } = group
			return {
				id: name,
				label: countryLocal && countryLocal !== name ? `${name} (${countryLocal})` : name,
				country: name,
				link: chapterLink(group) || GLOBAL_LINK,
				// The local name, unless it's in a script the brand fonts don't have (日本), which would be drawn in
				// whatever font the device has.
				shortName:
					SHORT_NAMES[name] ?? (countryLocal && inBrandFonts(countryLocal) ? countryLocal : name),
				lumaCalendarId: group.lumaCalendarId,
				countryCodes: chapterCountryCodes(group)
			}
		})
		.sort((a, b) => a.label.localeCompare(b.label, 'en'))
}

let chapters: Chapter[] = []

/** The chapters the tools offer; the /tools layout sets them before any tool renders. */
export function setChapters(list: Chapter[]): void {
	chapters = list
}

/** PauseAI as a whole first, then the national chapters. */
export function chapterChoices(): Chapter[] {
	return [GLOBAL_CHAPTER, ...chapters]
}

/** The chapter with this id, or else covering the country it names, or PauseAI as a whole. */
export function getChapter(id: string, list: Chapter[] = chapters): Chapter {
	if (!id) return GLOBAL_CHAPTER
	const code = countryCode(id)
	return (
		list.find((c) => c.id === id) ??
		(code ? list.find((c) => c.countryCodes.includes(code)) : undefined) ??
		GLOBAL_CHAPTER
	)
}

/**
 * A link short and plain enough to print: the chapter's own site ("pauseai.uk", "pause-ai.de"), or pauseai.info/join
 * when the chapter's link is a group chat or social media profile, which reads as a code and may change.
 */
export function printableLink(chapter: Chapter): string {
	if (!chapter.id) return 'pauseai.info/join'
	try {
		const { hostname } = new URL(chapter.link)
		if (/pause/i.test(hostname)) return displayLink(chapter.link)
	} catch {
		// Fall through to the global link.
	}
	return 'pauseai.info/join'
}

/** The chapter's events page, or PauseAI's, which lists every chapter's events. */
export function eventsLink(chapter: Chapter): string {
	const link = printableLink(chapter)
	return link === 'pauseai.info/join' ? 'pauseai.info/events' : link
}

/** "PauseAI UK", "PauseAI Deutschland", or "PauseAI" for PauseAI as a whole. */
export function chapterName(chapter: Chapter): string {
	return chapter.shortName ? `PauseAI ${chapter.shortName}` : 'PauseAI'
}

/**
 * Field defaults that depend on the chapter: the Announcement's button, the web address and the Quote's role. The rest of a
 * layout's defaults are the same everywhere. A button that would be too long for its field says
 * "Join PauseAI".
 */
export function chapterFieldDefaults(chapter: Chapter, templateId: string): Record<string, string> {
	const join = `Join ${chapterName(chapter)}`
	const ctaMax = getTemplate(templateId).fields.find((f) => f.key === 'cta')?.maxLength ?? Infinity
	return {
		...(templateId === 'announcement'
			? { cta: join.length <= ctaMax ? join : 'Join PauseAI' }
			: {}),
		url: templateId === 'event' ? eventsLink(chapter) : printableLink(chapter),
		...(templateId === 'quote' ? { role: `${chapterName(chapter)} volunteer` } : {})
	}
}
