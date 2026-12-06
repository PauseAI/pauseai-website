// A chapter's public links as the welcome email lists them. /verify lists the same ones for the
// chapter the email named, so both read them from here.
import type { NationalGroup, NationalGroupLink } from '$lib/types.js'

export type ChapterLink = {
	label: string
	url: string
}

// Field -> display label, in the fixed order links should render.
const LINK_FIELDS: { field: NationalGroupLink; label: string }[] = [
	{ field: 'website', label: 'Website' },
	{ field: 'discordLink', label: 'Discord' },
	{ field: 'whatsappLink', label: 'WhatsApp' },
	{ field: 'lumaLink', label: 'Events' },
	{ field: 'substackLink', label: 'Substack' },
	{ field: 'xLink', label: 'X' },
	{ field: 'blueskyLink', label: 'Bluesky' },
	{ field: 'instagramLink', label: 'Instagram' },
	{ field: 'tiktokLink', label: 'TikTok' },
	{ field: 'facebookLink', label: 'Facebook' },
	{ field: 'youtubeLink', label: 'YouTube' },
	{ field: 'linkedinLink', label: 'LinkedIn' },
	{ field: 'linktreeLink', label: 'Linktree' }
]

/**
 * These are free-text fields a dozen people edit, so a value is taken only when it is a web
 * link, and a missing scheme is assumed rather than dropped: "chat.whatsapp.com/x" is a
 * chapter's real link typed without the https, and silently losing it is worse than adding it.
 * Anything else, including a javascript: or mailto: value, is dropped rather than put in an href.
 */
function webLink(value: unknown): string {
	const trimmed = typeof value === 'string' ? value.trim() : ''
	const url = /^https?:\/\//i.test(trimmed)
		? trimmed
		: /^[\w-]+(\.[\w-]+)+(\/|$)/.test(trimmed)
			? `https://${trimmed}`
			: ''
	// A bracket would end the markdown link early, leaving a dead href and the rest of the URL
	// as visible text, so encode both rather than dropping an otherwise valid link.
	return url.replaceAll('(', '%28').replaceAll(')', '%29')
}

/** The chapter's public links, in a fixed display order. May be empty. */
export function chapterLinks(group: NationalGroup): ChapterLink[] {
	return LINK_FIELDS.map(({ field, label }) => ({
		label,
		url: webLink(group[field])
	})).filter((link) => link.url.length > 0)
}

export function normalizeCountry(country: string): string {
	return country.trim().toLowerCase()
}

/** The chapter whose country (`NationalGroup.name`) is `country`, ignoring case and spacing. */
export function findChapter(groups: NationalGroup[], country: string): NationalGroup | undefined {
	const wanted = normalizeCountry(country)
	return groups.find((group) => normalizeCountry(group.name) === wanted)
}
