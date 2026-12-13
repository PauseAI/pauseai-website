/**
 * Whether an event page's event has started, from its frontmatter `eventStart` (YYYY-MM-DD). Pages are prerendered,
 * so "today" is the build date. Without a start date, a page in src/posts/events/ counts as past.
 */
export function isPastEvent(
	eventStart: string | undefined,
	today = new Date().toISOString().slice(0, 10)
) {
	return !eventStart || eventStart < today
}
