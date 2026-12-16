import type { PostsApiResponse } from '$api/posts/+server'
import * as Calendar from '$lib/clients/luma/calendar'
import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import { chapterCountries } from '$lib/chapterCountries'
import { listedChapters } from '$lib/nationalGroups'
import { getNationalGroupsForBuild } from '$lib/server/nationalGroups'
import { EVENTS_PREFIX } from '../../[slug]/markdown'
import { isPastEvent } from '../past'
import { byYear, mergePastEvents } from '../past-events'
import type { PageServerLoad } from './$types'

// Read at build time: the page is prerendered and past events rarely change, so they are as fresh as the last deploy
export const load: PageServerLoad = async ({ fetch }) => {
	const posts = (await (await fetch('/api/posts')).json()) as PostsApiResponse
	// Event pages only (they have an eventStart), not this page's own entry, events/past
	const eventPages = posts.filter(
		(post) => post.slug.startsWith(EVENTS_PREFIX) && post.eventStart !== undefined
	)
	const pages = eventPages.filter((post) => isPastEvent(post.eventStart))
	const groups = await getNationalGroupsForBuild()
	const chapterCalendarIds = [
		...new Set(listedChapters(groups).flatMap((chapter) => chapter.lumaCalendarId ?? []))
	]

	// PauseAI's own calendar and every chapter's; isLumaProtest keeps the protests from their many meetings and calls.
	// One calendar at a time, to stay well inside Luma's rate limit.
	const lumaEntries: Entry[] = []
	const failed: string[] = []
	for (const calendarApiId of [Calendar.GLOBAL_CALENDAR_ID, ...chapterCalendarIds]) {
		try {
			// Chapter calendars: their newest 500 events; older pages are mostly meetings
			const maxPages = calendarApiId === Calendar.GLOBAL_CALENDAR_ID ? 20 : 10
			lumaEntries.push(...(await Calendar.getAllPastItems(calendarApiId, maxPages)))
		} catch (error) {
			// The list still has our own event pages and the other calendars
			console.error(`Could not read past events of ${calendarApiId} from Luma:`, error)
			failed.push(calendarApiId)
		}
	}
	if (failed.length)
		console.warn(
			`/events: past events from ${failed.length} Luma calendar(s) are missing: ${failed.join(', ')}`
		)

	return {
		pastEvents: byYear(mergePastEvents(pages, lumaEntries, chapterCountries(groups), eventPages))
	}
}
