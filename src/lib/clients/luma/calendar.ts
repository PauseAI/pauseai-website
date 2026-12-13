import client from './client.js'
import type GetItems from './types/calendar/get-items.js'

/** PauseAI's own (global) Luma calendar. National chapters' calendars are in national-chapters.json. */
export const GLOBAL_CALENDAR_ID = 'cal-E1qhLPs5IvlQr8S'

export async function getItems(params: {
	calendarApiId: string
	period: 'future' | 'past'
	paginationLimit: number
	paginationCursor?: string
}): Promise<GetItems> {
	const res = await client.get<GetItems>('/calendar/get-items', { params })
	return res.data
}

/** Every past event on a calendar, newest first, following Luma's pagination (at most `maxPages` pages of 50) */
export async function getAllPastItems(
	calendarApiId: string,
	maxPages = 20
): Promise<GetItems['entries']> {
	const entries: GetItems['entries'] = []
	let paginationCursor: string | undefined
	for (let page = 0; page < maxPages; page++) {
		const items = await getItems({
			calendarApiId,
			period: 'past',
			paginationLimit: 50,
			paginationCursor
		})
		entries.push(...items.entries)
		if (!items.has_more || !items.next_cursor) break
		paginationCursor = items.next_cursor
	}
	return entries
}
