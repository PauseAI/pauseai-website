import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NationalGroup } from '$lib/types'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'

const GLOBAL_CALENDAR_ID = 'cal-global'
const getItems = vi.fn<(params: { calendarApiId: string }) => Promise<{ entries: unknown[] }>>()
const getNationalGroups = vi.fn<() => Promise<NationalGroup[] | null>>()

vi.mock('$lib/clients/luma/calendar', () => ({ GLOBAL_CALENDAR_ID, getItems }))
vi.mock('$lib/server/nationalGroups', () => ({
	getNationalGroups,
	nationalGroupsBackgroundWork: () => Promise.resolve(),
	RETRY_AFTER_FAILURE_SECONDS: 60
}))
vi.mock('$lib/server/onboardingEmail/chapter.js', () => ({ platformWaitUntil: () => undefined }))

const { GET } = await import('./+server.js')

async function eventsFor(chapter: string) {
	const headers: Record<string, string> = {}
	await GET({
		url: new URL(`https://pauseai.info/api/tools/events?chapter=${chapter}`),
		setHeaders: (set: Record<string, string>) => Object.assign(headers, set)
	} as never)
	return { headers, calendar: getItems.mock.calls.at(-1)?.[0].calendarApiId }
}

beforeEach(() => {
	getNationalGroups.mockReset()
	getItems.mockReset().mockResolvedValue({ entries: [] })
})

describe('GET /api/tools/events', () => {
	it("reads the chapter's calendar, cached for 15 minutes", async () => {
		getNationalGroups.mockResolvedValue(NATIONAL_GROUPS)
		expect(await eventsFor('Belgium')).toEqual({
			headers: { 'cache-control': 'public, max-age=900', 'Netlify-Vary': 'query=chapter' },
			calendar: 'cal-UGDktH7dp8kRqiv'
		})
	})

	it("tells the CDN to keep each chapter's answer apart", async () => {
		getNationalGroups.mockResolvedValue(NATIONAL_GROUPS)
		const { headers } = await eventsFor('Belgium')
		expect(Object.entries(headers)).toContainEqual(['Netlify-Vary', 'query=chapter'])
	})

	it("caches PauseAI's events for a minute only when the chapter list can't be read", async () => {
		getNationalGroups.mockResolvedValue(null)
		expect(await eventsFor('Belgium')).toEqual({
			headers: { 'cache-control': 'public, max-age=60', 'Netlify-Vary': 'query=chapter' },
			calendar: GLOBAL_CALENDAR_ID
		})
	})

	it("caches PauseAI's events for 15 minutes when no chapter was asked for, with or without the list", async () => {
		getNationalGroups.mockResolvedValue(null)
		expect(await eventsFor('')).toEqual({
			headers: { 'cache-control': 'public, max-age=900', 'Netlify-Vary': 'query=chapter' },
			calendar: GLOBAL_CALENDAR_ID
		})
	})
})
