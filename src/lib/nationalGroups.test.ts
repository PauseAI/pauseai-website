import { afterEach, describe, expect, it, vi } from 'vitest'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import type { NationalGroup } from '$lib/types'
import {
	chapterCalendarIds,
	chapterCountryCode,
	chapterForCountry,
	fetchNationalGroups
} from './nationalGroups'

const chapter = (name: string, countryCodes: string[]) => ({
	...NATIONAL_GROUPS[0],
	name,
	countryCodes
})

describe('chapterCountryCode', () => {
	it("is the chapter's one code, or its name's when it has none", () => {
		expect(chapterCountryCode(chapter('Czech Republic', ['CZ']))).toBe('CZ')
		expect(chapterCountryCode(chapter('Germany', []))).toBe('DE')
		expect(chapterCountryCode(chapter('Atlantis', []))).toBeUndefined()
	})

	it('of a chapter covering several countries is the one it is named after, else the first by code', () => {
		expect(chapterCountryCode(chapter('Netherlands', ['BE', 'NL', 'LU']))).toBe('NL')
		expect(chapterCountryCode(chapter('Benelux', ['NL', 'LU', 'BE']))).toBe('BE')
	})
})

describe('chapterForCountry', () => {
	it('is the chapter named after the country, else the first covering it', () => {
		const spain = chapter('Spain', ['ES', 'MX', 'CL'])
		const chile = chapter('Chile', ['CL'])
		const czech = chapter('Czech Republic', [])
		const groups = [spain, chile, czech]
		expect(chapterForCountry(groups, 'Mexico')).toBe(spain)
		expect(chapterForCountry([spain, chapter('Benelux', ['MX'])], 'Mexico')).toBe(spain)
		expect(chapterForCountry(groups, ' chile ')).toBe(chile)
		expect(chapterForCountry(groups, 'Czechia')).toBe(czech)
		expect(chapterForCountry(groups, 'Portugal')).toBeUndefined()
		expect(chapterForCountry(groups, '')).toBeUndefined()
	})
})

describe('fetchNationalGroups', () => {
	afterEach(() => {
		vi.useRealTimers()
		vi.unstubAllGlobals()
		vi.restoreAllMocks()
	})

	it('gives the list the API serves', async () => {
		const read = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(NATIONAL_GROUPS)))
		vi.stubGlobal('fetch', read)
		expect(await fetchNationalGroups()).toHaveLength(NATIONAL_GROUPS.length)
		// Revalidated, so a copy the browser kept from before a deploy can't replace a newer list
		expect(read.mock.calls[0][1]).toMatchObject({ cache: 'no-cache' })
	})

	it('gives null, not an empty list, when the read fails', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 502 })))
		expect(await fetchNationalGroups()).toBeNull()
	})

	it('counts a cached answer without country codes, from an earlier deploy, as a failed read', async () => {
		const belgium: Partial<NationalGroup> = chapter('Belgium', ['BE'])
		delete belgium.countryCodes
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json([belgium])))
		expect(await fetchNationalGroups()).toBeNull()
	})

	it('gives none once the read has taken 8 seconds, without AbortSignal.timeout', async () => {
		vi.useFakeTimers()
		vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
			throw new TypeError('AbortSignal.timeout is not a function')
		})
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal(
			'fetch',
			(_url: string, init: RequestInit) =>
				new Promise((_resolve, reject) =>
					init.signal?.addEventListener('abort', () => reject(new Error('timed out')))
				)
		)
		let settled = false
		const groups = fetchNationalGroups().finally(() => (settled = true))
		await vi.advanceTimersByTimeAsync(7999)
		expect(settled).toBe(false)
		await vi.advanceTimersByTimeAsync(1)
		expect(await groups).toBeNull()
	})
})

describe('chapterCalendarIds', () => {
	it("gives each listed chapter's calendar once", () => {
		const ids = chapterCalendarIds([...NATIONAL_GROUPS, NATIONAL_GROUPS[0]])
		expect(ids).toContain(NATIONAL_GROUPS[0].lumaCalendarId)
		expect(new Set(ids).size).toBe(ids.length)
		expect(ids).not.toContain('cal-UsChapterCalendar')
	})
})
