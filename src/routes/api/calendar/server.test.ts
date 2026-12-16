import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NationalGroup } from '$lib/types'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'

const GLOBAL_CALENDAR_ID = 'cal-global'
const getAllItems = vi.fn<(calendarApiId: string) => Promise<unknown[]>>()
const getNationalGroups = vi.fn<() => Promise<NationalGroup[] | null>>()

vi.mock('$lib/clients/luma/calendar', () => ({ GLOBAL_CALENDAR_ID, getAllItems }))
vi.mock('$lib/clients/google-calendar', () => ({
	getCalendar: () => Promise.resolve({}),
	isVEVENT: () => false
}))
vi.mock('$lib/geocode.js', () => ({ geocodeAll: () => Promise.resolve(new Map()) }))
vi.mock('$lib/server/nationalGroups', () => ({
	getNationalGroups,
	nationalGroupsBackgroundWork: () => Promise.resolve(),
	RETRY_AFTER_FAILURE_SECONDS: 60
}))
vi.mock('$lib/server/onboardingEmail/chapter.js', () => ({ platformWaitUntil: () => undefined }))

const { GET } = await import('./+server.js')

const BELGIUM_CALENDAR = 'cal-UGDktH7dp8kRqiv'

const event = (url: string) => ({
	event: { name: url, url, start_at: '2030-01-01T12:00:00Z', geo_address_info: null }
})

async function calendar() {
	const headers: Record<string, string> = {}
	const response = await GET({
		url: new URL('https://pauseai.info/api/calendar'),
		setHeaders: (set: Record<string, string>) => Object.assign(headers, set)
	} as never)
	const { entries } = (await response.json()) as { entries: { event: { url: string } }[] }
	return { headers, urls: entries.map((entry) => entry.event.url) }
}

beforeEach(() => {
	getNationalGroups.mockReset()
	getAllItems.mockReset().mockImplementation((id) => Promise.resolve([event(`on-${id}`)]))
	vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/calendar', () => {
	it("reads PauseAI's calendar and each listed chapter's, cached for an hour", async () => {
		getNationalGroups.mockResolvedValue(NATIONAL_GROUPS)
		const { headers, urls } = await calendar()
		expect(urls).toContain(`on-${GLOBAL_CALENDAR_ID}`)
		expect(urls).toContain(`on-${BELGIUM_CALENDAR}`)
		expect(urls).not.toContain('on-cal-UsChapterCalendar')
		expect(headers['cache-control']).toBe('public, max-age=3600')
	})

	it("caches an answer without the chapters' events for a minute only", async () => {
		getNationalGroups.mockResolvedValue(null)
		const { headers, urls } = await calendar()
		expect(urls).toEqual([`on-${GLOBAL_CALENDAR_ID}`])
		expect(headers['cache-control']).toBe('public, max-age=60')
	})

	it("leaves out a chapter calendar Luma fails on, and fails on PauseAI's own", async () => {
		getNationalGroups.mockResolvedValue(NATIONAL_GROUPS)
		getAllItems.mockImplementation((id) =>
			id === BELGIUM_CALENDAR
				? Promise.reject(new Error('gone'))
				: Promise.resolve([event(`on-${id}`)])
		)
		const { urls } = await calendar()
		expect(urls).not.toContain(`on-${BELGIUM_CALENDAR}`)
		expect(urls).toContain(`on-${GLOBAL_CALENDAR_ID}`)

		getAllItems.mockImplementation((id) =>
			id === GLOBAL_CALENDAR_ID ? Promise.reject(new Error('down')) : Promise.resolve([])
		)
		await expect(calendar()).rejects.toThrow('down')
	})
})
