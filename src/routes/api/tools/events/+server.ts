import * as Calendar from '$lib/clients/luma/calendar'
import { getChapter, toChapters } from '$lib/materials/chapters'
import {
	getNationalGroups,
	nationalGroupsBackgroundWork,
	RETRY_AFTER_FAILURE_SECONDS
} from '$lib/server/nationalGroups'
import { generateCacheControlRecord } from '$lib/utils.js'
import { platformWaitUntil } from '$lib/server/onboardingEmail/chapter.js'
import { toCalendarEvents, type CalendarEvent } from '$lib/materials/eventText'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'
import { isListedLumaEvent } from '$lib/usLumaEvents'

export type ToolsEventsResponse = CalendarEvent[]

export const prerender = false

/**
 * Upcoming events for the materials maker's "start from one of our events": the chosen chapter's Luma calendar, or
 * PauseAI's own when no chapter (or one without a calendar) is chosen. `?chapter=` takes a chapter's English name.
 */
export const GET: RequestHandler = async ({ url, setHeaders, platform }) => {
	const groups = await getNationalGroups()
	platformWaitUntil(platform)?.(nationalGroupsBackgroundWork())
	const asked = url.searchParams.get('chapter') ?? ''
	const chapter = getChapter(asked, toChapters(groups ?? []))
	const calendarApiId = chapter.lumaCalendarId ?? Calendar.GLOBAL_CALENDAR_ID
	try {
		const items = await Calendar.getItems({ calendarApiId, period: 'future', paginationLimit: 20 })
		// Without the chapter list a chapter's URL answers with PauseAI's own events, so that answer
		// is kept only until the list is read again
		setHeaders({
			...generateCacheControlRecord({
				public: true,
				maxAge: asked && !groups ? RETRY_AFTER_FAILURE_SECONDS : 900
			}),
			// Netlify's CDN leaves query strings out of its cache key unless told: without this, every
			// chapter shares one cached answer
			'Netlify-Vary': 'query=chapter'
		})
		return json(
			toCalendarEvents(
				items.entries.filter(isListedLumaEvent).map((e) => e.event)
			) satisfies ToolsEventsResponse
		)
	} catch (error) {
		console.error('Could not load events for the materials maker:', error)
		// The tool works without events: the option to start from one is just not offered.
		return json([] satisfies ToolsEventsResponse)
	}
}
