export const YEAR_IN_REVIEW_PATH = '/year-in-review-2026'

/**
 * Pages served by an endpoint, without the site's layout. The client-side router doesn't know them and
 * would take their path for a post's, so the root layout loads them as a new document instead.
 */
export function isStandalonePage(pathname: string): boolean {
	return pathname.replace(/\/$/, '') === YEAR_IN_REVIEW_PATH
}

/**
 * Marks a clicked link to a standalone page for a full load, before SvelteKit's own click handler reads it. Listen in the
 * capture phase. Cancelling the navigation instead rejects its promise, which would be reported as an error each time.
 */
export function reloadStandaloneLinks(event: Event) {
	for (const element of event.composedPath()) {
		if (!('href' in element) || !('setAttribute' in element)) continue
		const { href } = element as HTMLAnchorElement
		const url = typeof href === 'string' && URL.canParse(href) ? new URL(href) : null
		if (url && url.origin === location.origin && isStandalonePage(url.pathname))
			(element as HTMLAnchorElement).setAttribute('data-sveltekit-reload', '')
		return
	}
}
