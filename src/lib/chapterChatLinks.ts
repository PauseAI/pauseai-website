import type { NationalGroup, NationalGroupLink } from './types.js'

/** A chapter's chat group, shown next to its main link on /communities */
export type ChatLink = {
	/** Short label shown on the link, e.g. the group's language */
	label: string
	url: string
}

/**
 * National-group links that are chat groups a chapter may have one of per language, in
 * the order they're shown. They're labelled with their language rather than shown as a
 * bare icon, since a chapter can have several on the same platform.
 */
export const CHAT_LINK_FIELDS: { field: NationalGroupLink; platform: string; label: string }[] = [
	{ field: 'kakaotalkKoLink', platform: 'KakaoTalk', label: '한국어' },
	{ field: 'kakaotalkEnLink', platform: 'KakaoTalk', label: 'English' }
]

/**
 * A free-text link as an https URL, or '' if it isn't a web link. A missing scheme is
 * assumed ("open.kakao.com/o/x" is a real link typed without it), and http is upgraded.
 */
function httpsLink(value: string | undefined): string {
	const trimmed = value?.trim() ?? ''
	if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/^http:\/\//i, 'https://')
	return /^[\w-]+(\.[\w-]+)+(\/|$)/.test(trimmed) ? `https://${trimmed}` : ''
}

/** A national group's chat groups, leaving out empty fields and anything not a web link */
export function chatLinksOf(group: NationalGroup): ChatLink[] {
	return CHAT_LINK_FIELDS.map(({ field, label }) => ({
		label,
		url: httpsLink(group[field])
	})).filter((link) => link.url.length > 0)
}

/**
 * A chapter's chat links for national-chapters.json: the group's own, or, while the API
 * serves none, the ones already stored. South Korea's were added by hand before CiviCRM
 * had the fields; once CiviCRM serves them, this fallback can go (use chatLinksOf), so
 * that a link removed in CiviCRM leaves the site too.
 */
export function chatLinksWithFallback(group: NationalGroup, stored: ChatLink[] = []): ChatLink[] {
	const fromApi = chatLinksOf(group)
	return fromApi.length > 0 ? fromApi : stored
}
