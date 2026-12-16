import { afterEach, describe, expect, it, vi } from 'vitest'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import type { NationalGroup } from '$lib/types'
import {
	chapterCalendarIds,
	chapterCountryCode,
	chapterForCountry,
	fetchNationalGroups,
	listedChapters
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

describe('fetchNationalGroups', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
		vi.restoreAllMocks()
	})

	it('gives the list the API serves', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json(NATIONAL_GROUPS)))
		expect(await fetchNationalGroups()).toHaveLength(NATIONAL_GROUPS.length)
	})

	it('gives null, not an empty list, when the read fails', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 502 })))
		expect(await fetchNationalGroups()).toBeNull()
	})

	it('gives rows from a deploy before the list had country codes none, and they still match by name', async () => {
		const belgium: Partial<NationalGroup> = chapter('Belgium', ['BE'])
		delete belgium.countryCodes
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json([belgium])))
		const groups = (await fetchNationalGroups())!
		expect(groups[0].countryCodes).toEqual([])
		expect(listedChapters(groups)).toHaveLength(1)
		expect(chapterForCountry(groups, 'Belgium')?.name).toBe('Belgium')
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
		vi.useRealTimers()
	})
})

describe('rows without country codes', () => {
	it('are tolerated by the chapter lookups', () => {
		const stale = { ...chapter('Belgium', []), countryCodes: undefined } as unknown as NationalGroup
		expect(chapterCountryCode(stale)).toBe('BE')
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
