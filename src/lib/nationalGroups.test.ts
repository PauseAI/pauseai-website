import { afterEach, describe, expect, it, vi } from 'vitest'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import { chapterCountryCode, fetchNationalGroups } from './nationalGroups'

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

	it('gives none once the read has taken 8 seconds', async () => {
		const timeout = new AbortController()
		const timeoutAfter = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal)
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal(
			'fetch',
			(_url: string, init: RequestInit) =>
				new Promise((_resolve, reject) =>
					init.signal?.addEventListener('abort', () => reject(new Error('timed out')))
				)
		)
		const groups = fetchNationalGroups()
		expect(timeoutAfter).toHaveBeenCalledWith(8000)
		timeout.abort()
		expect(await groups).toEqual([])
	})
})
