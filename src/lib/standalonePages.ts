export const YEAR_IN_REVIEW_PATH = '/year-in-review-2026'

/**
 * Pages served by an endpoint, without the site's layout. The client-side router doesn't know them and
 * would take their path for a post's, so the root layout loads them as a new document instead.
 */
export function isStandalonePage(pathname: string): boolean {
	return pathname.replace(/\/$/, '') === YEAR_IN_REVIEW_PATH
}
