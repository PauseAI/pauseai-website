import type { PostsApiResponse } from '$api/posts/+server'
import * as Calendar from '$lib/clients/luma/calendar'
import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import { EVENTS_PREFIX } from '../[slug]/markdown'
import { isPastEvent } from './past'
import { byYear, mergePastEvents } from './past-events'
import type { PageServerLoad } from './$types'

// Read at build time: the page is prerendered and past events rarely change, so they are as fresh as the last deploy
export const load: PageServerLoad = async ({ fetch }) => {
	const posts = (await (await fetch('/api/posts')).json()) as PostsApiResponse
	const eventPages = posts.filter((post) => post.slug.startsWith(EVENTS_PREFIX))
	const pages = eventPages.filter((post) => isPastEvent(post.eventStart))

	// Only PauseAI's own calendar: the chapter calendars add hundreds of meetings and calls
	let lumaEntries: Entry[] = []
	try {
		lumaEntries = await Calendar.getAllPastItems(Calendar.GLOBAL_CALENDAR_ID)
	} catch (error) {
		// The list still has our own event pages
		console.error('Could not read past events from Luma:', error)
	}

	return { pastEvents: byYear(mergePastEvents(pages, lumaEntries, eventPages)) }
}
