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
		let items: GetItems
		try {
			items = await getItems({
				calendarApiId,
				period: 'past',
				paginationLimit: 50,
				paginationCursor
			})
		} catch (error) {
			// Keep what we have: the newest events matter most
			if (page === 0) throw error
			console.error(
				`Luma: stopped reading past events of ${calendarApiId} at page ${page + 1}:`,
				error
			)
			return entries
		}
		entries.push(...items.entries)
		if (!items.has_more || !items.next_cursor) return entries
		paginationCursor = items.next_cursor
	}
	console.warn(
		`Luma: ${calendarApiId} has more than ${maxPages} pages of past events; the oldest are left out`
	)
	return entries
}
