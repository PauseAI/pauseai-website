import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CrmRows } from '$lib/server/crmIntake'
import { BUILD_FAILURE } from '$lib/buildFailure.js'

const callCrmRows =
	vi.fn<(action: string, params: unknown, timeoutMs?: number) => Promise<CrmRows>>()
const reportError = vi.fn<(error: unknown, context?: Record<string, unknown>) => Promise<void>>()
const reportMessage = vi.fn<(message: string, context?: Record<string, unknown>) => Promise<void>>()
const appEnvironment = vi.hoisted(() => ({ dev: false, building: false }))
const buildContext = vi.hoisted(() => ({ SENTRY_ENVIRONMENT: 'deploy-preview' }))
vi.mock('$lib/server/crmIntake', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	callCrmRows
}))
vi.mock('$app/environment', () => appEnvironment)
vi.mock('$lib/sentry', () => buildContext)
const flushReports = vi.fn<() => Promise<void>>()
vi.mock('$lib/server/sentry', () => ({ reportError, reportMessage, flushReports }))
// No CRM settings, and no CI: what a deployed runtime missing its settings may look like.
vi.mock('$env/dynamic/private', () => ({ env: {} }))
const readLastGood = vi.fn<(name: string, timeoutMs: number) => Promise<unknown>>()
const saveLastGood = vi.fn<(name: string, value: unknown) => Promise<void>>()
vi.mock('$lib/server/lastGood', () => ({ readLastGood, saveLastGood }))

const {
	getNationalGroups,
	getNationalGroupsForBuild,
	nationalGroupsBackgroundWork,
	nationalGroupsReadFailing,
	resetNationalGroupsCacheForTests
} = await import('./nationalGroups')
const crm = await vi.importActual<typeof import('$lib/server/crmIntake')>('$lib/server/crmIntake')

const rows = (...countries: string[]) =>
	({
		ok: true,
		rows: countries.map((country) => ({ country, leaders: [], image: null }))
	}) satisfies CrmRows
const down: CrmRows = { ok: false, cause: 'http', httpStatus: 500 }
const names = (groups: { name: string }[] | null) => groups?.map((group) => group.name) ?? null
describe('getNationalGroups', () => {
	beforeEach(() => {
		resetNationalGroupsCacheForTests()
		appEnvironment.dev = false
		callCrmRows.mockReset()
		reportError.mockReset().mockResolvedValue()
		reportMessage.mockReset().mockResolvedValue()
		flushReports.mockReset().mockResolvedValue()
		readLastGood.mockReset().mockResolvedValue(undefined)
		saveLastGood.mockReset().mockResolvedValue()
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		vi.useFakeTimers()
	})
	afterEach(() => vi.useRealTimers())

	it('maps each publicList row to a national group', async () => {
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [
				{
					country: 'United Kingdom',
					website: 'https://pauseai.uk/',
					website_email: null,
					discord: 'https://discord.gg/uk',
					luma: null,
					leaders: ['Ada Lovelace', 'Alan Turing'],
					image: 'https://crm.example/public/media/chapter-images/1-abc.png'
				},
				{ country: 'Sweden', website: null, leaders: [], image: null },
				{
					country: 'South Korea',
					kakaotalk_ko: 'https://open.kakao.com/o/ko',
					kakaotalk_en: 'https://open.kakao.com/o/en',
					leaders: [],
					image: null
				}
			]
		})
		const [southKorea, sweden, uk] = (await getNationalGroups())!
		expect(callCrmRows).toHaveBeenCalledWith('PauseaiChapterDetails/publicList', {}, 5000)
		expect(uk).toMatchObject({
			id: 'United Kingdom',
			name: 'United Kingdom',
			email: '',
			website: 'https://pauseai.uk/',
			discordLink: 'https://discord.gg/uk',
			lumaLink: '',
			public: true,
			image: 'https://crm.example/public/media/chapter-images/1-abc.png'
		})
		expect(sweden).toMatchObject({ name: 'Sweden', website: '', email: '' })
		expect(southKorea).toMatchObject({
			name: 'South Korea',
			kakaotalkKoLink: 'https://open.kakao.com/o/ko',
			kakaotalkEnLink: 'https://open.kakao.com/o/en'
		})
		// We don't name chapter leads publicly.
		expect(uk).not.toHaveProperty('leader')
		expect(sweden).not.toHaveProperty('leader')
		expect(JSON.stringify([uk, sweden])).not.toContain('Ada Lovelace')
		expect(sweden.image).toBeUndefined()
	})

	it("maps the chapter's countries, map point, local name and Luma calendar", async () => {
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [
				{
					country: 'Belgium',
					country_codes: ['BE'],
					lat: 50.6402809,
					lon: 4.6667145,
					country_local: null,
					luma_calendar_id: 'cal-UGDktH7dp8kRqiv'
				},
				{
					country: 'Germany',
					country_codes: ['DE'],
					lat: 51.1,
					lon: 10,
					country_local: 'Deutschland',
					luma_calendar_id: null
				}
			]
		})
		const [belgium, germany] = (await getNationalGroups())!
		expect(belgium).toMatchObject({
			countryCodes: ['BE'],
			lat: 50.6402809,
			lon: 4.6667145,
			countryLocal: undefined,
			lumaCalendarId: 'cal-UGDktH7dp8kRqiv'
		})
		expect(germany).toMatchObject({ countryLocal: 'Deutschland', lumaCalendarId: undefined })
	})

	it.each([
		['not looked up yet', { lat: null, lon: null }],
		['missing a coordinate', { lat: 50, lon: null }],
		['out of range', { lat: 91, lon: 10 }],
		['not numbers', { lat: '50', lon: '10' }]
	])('gives a chapter whose map point is %s none', async (_, point) => {
		callCrmRows.mockResolvedValue({ ok: true, rows: [{ country: 'Belgium', ...point }] })
		const [belgium] = (await getNationalGroups())!
		expect(belgium).not.toHaveProperty('lat')
		expect(belgium).not.toHaveProperty('lon')
	})

	it("keeps only country codes and calendar ids that look like them, as rows from before the fields don't have them", async () => {
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [
				{ country: 'Belgium', country_codes: ['BE', 'be', 3], luma_calendar_id: 'cal-x/../y' },
				{ country: 'France' }
			]
		})
		const [belgium, france] = (await getNationalGroups())!
		expect(belgium).toMatchObject({ countryCodes: ['BE'], lumaCalendarId: undefined })
		expect(france).toMatchObject({ countryCodes: [], lumaCalendarId: undefined })
	})

	it("gives no chapter PauseAI's own calendar", async () => {
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [{ country: 'Belgium', luma_calendar_id: 'cal-E1qhLPs5IvlQr8S' }]
		})
		const [belgium] = (await getNationalGroups())!
		expect(belgium.lumaCalendarId).toBeUndefined()
	})

	it('reads the CRM once per ten minutes, sharing a read in flight', async () => {
		callCrmRows.mockResolvedValue(rows('Germany', 'France'))
		const [first, second] = await Promise.all([getNationalGroups(), getNationalGroups()])
		expect(names(first)).toEqual(['France', 'Germany'])
		expect(second).toBe(first)
		vi.advanceTimersByTime(10 * 60 * 1000 - 1)
		await getNationalGroups()
		expect(callCrmRows).toHaveBeenCalledOnce()
		vi.advanceTimersByTime(1)
		callCrmRows.mockResolvedValue(rows('Italy'))
		expect(names(await getNationalGroups())).toEqual(['Italy'])
		expect(callCrmRows).toHaveBeenCalledTimes(2)
	})

	it('reads the CRM again for a caller that needs a newer list than the one held', async () => {
		callCrmRows.mockResolvedValue(rows('Spain'))
		await getNationalGroups()
		vi.advanceTimersByTime(60_000 - 1)
		await getNationalGroups(60_000)
		expect(callCrmRows).toHaveBeenCalledTimes(1)
		vi.advanceTimersByTime(1)
		callCrmRows.mockResolvedValue(rows('Spain', 'Sweden'))
		await getNationalGroups()
		expect(callCrmRows).toHaveBeenCalledTimes(1)
		expect(names(await getNationalGroups(60_000))).toEqual(['Spain', 'Sweden'])
		expect(callCrmRows).toHaveBeenCalledTimes(2)
	})

	it('says whether the last read failed, until one succeeds', async () => {
		callCrmRows.mockResolvedValue(rows('Spain'))
		await getNationalGroups()
		expect(nationalGroupsReadFailing()).toBe(false)
		vi.advanceTimersByTime(60_000)
		callCrmRows.mockResolvedValue(down)
		await getNationalGroups(60_000)
		expect(nationalGroupsReadFailing()).toBe(true)
		vi.advanceTimersByTime(60_000)
		callCrmRows.mockResolvedValue(rows('Spain'))
		await getNationalGroups(60_000)
		expect(nationalGroupsReadFailing()).toBe(false)
	})

	it('serves the last good list when a read fails, and null when there was none', async () => {
		callCrmRows.mockResolvedValueOnce(down)
		expect(await getNationalGroups()).toBeNull()
		expect(reportError.mock.calls[0][1]).toMatchObject({ servedStale: false })
		vi.advanceTimersByTime(60 * 1000)
		callCrmRows.mockResolvedValueOnce(rows('Germany'))
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		vi.advanceTimersByTime(10 * 60 * 1000)
		callCrmRows.mockResolvedValueOnce(down)
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		expect(reportError).toHaveBeenCalledTimes(2)
		expect(reportError.mock.calls[1][1]).toMatchObject({ servedStale: true })
	})

	it('treats an empty list as a failed read, serving the last good list', async () => {
		callCrmRows.mockResolvedValueOnce(rows('Germany'))
		await getNationalGroups()
		vi.advanceTimersByTime(10 * 60 * 1000)
		callCrmRows.mockResolvedValueOnce(rows())
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		expect(reportError).toHaveBeenCalledOnce()
		expect(reportError.mock.calls[0][1]).toMatchObject({ servedStale: true })
	})

	it('waits a minute after a failed read before trying again, serving the last good list', async () => {
		callCrmRows.mockResolvedValueOnce(rows('Germany'))
		await getNationalGroups()
		vi.advanceTimersByTime(10 * 60 * 1000)
		callCrmRows.mockResolvedValue({ ok: false, cause: 'timeout' })
		for (let call = 0; call < 3; call++) {
			expect(names(await getNationalGroups())).toEqual(['Germany'])
		}
		expect(callCrmRows).toHaveBeenCalledTimes(2)
		expect(reportError).toHaveBeenCalledOnce()
		vi.advanceTimersByTime(60 * 1000 - 1)
		await getNationalGroups()
		expect(callCrmRows).toHaveBeenCalledTimes(2)
		vi.advanceTimersByTime(1)
		callCrmRows.mockResolvedValue(rows('France'))
		expect(names(await getNationalGroups())).toEqual(['France'])
		expect(callCrmRows).toHaveBeenCalledTimes(3)
	})

	it('waits a minute after a failed first read too, serving nothing', async () => {
		callCrmRows.mockResolvedValue(down)
		expect(await getNationalGroups()).toBeNull()
		expect(await getNationalGroups()).toBeNull()
		expect(callCrmRows).toHaveBeenCalledOnce()
	})

	it('treats a CRM that is not configured as a failure outside development', async () => {
		callCrmRows.mockImplementation(crm.callCrmRows)
		expect(await getNationalGroups()).toBeNull()
		expect(reportError).toHaveBeenCalledOnce()
		expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'not_configured' })
	})

	it('sends a failed read report without the read waiting for it', async () => {
		let sent = false
		let send: () => void = () => {}
		flushReports.mockReturnValue(
			new Promise<void>((resolve) => (send = resolve)).then(() => {
				sent = true
			})
		)
		callCrmRows.mockResolvedValue(down)
		expect(await getNationalGroups()).toBeNull()
		expect(flushReports).toHaveBeenCalledOnce()
		expect(sent).toBe(false)
		const reportsSent = nationalGroupsBackgroundWork()
		send()
		await reportsSent
		expect(sent).toBe(true)
	})

	it('sends no report after a good read', async () => {
		callCrmRows.mockResolvedValue(rows('Germany'))
		await getNationalGroups()
		expect(flushReports).not.toHaveBeenCalled()
	})

	it('reports what caused a failed read', async () => {
		callCrmRows.mockResolvedValue({ ok: false, cause: 'network', errorName: 'TypeError' })
		await getNationalGroups()
		expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'network', errorName: 'TypeError' })
	})

	it('reports an outage once, then hourly with how long it has lasted, then its recovery', async () => {
		const minute = 60 * 1000
		callCrmRows.mockResolvedValueOnce(rows('Germany'))
		await getNationalGroups()
		vi.advanceTimersByTime(10 * minute)
		const failingSince = new Date().toISOString()
		callCrmRows.mockResolvedValue(down)
		await getNationalGroups()
		expect(reportError).toHaveBeenCalledOnce()
		expect(reportError.mock.calls[0][1]).toMatchObject({
			operation: 'getNationalGroups',
			servedStale: true,
			cause: 'http',
			failingSince,
			failingForMinutes: 0
		})
		expect(flushReports).toHaveBeenCalledOnce()

		vi.advanceTimersByTime(59 * minute)
		await getNationalGroups()
		expect(reportError).toHaveBeenCalledOnce()
		expect(flushReports).toHaveBeenCalledOnce()

		vi.advanceTimersByTime(minute)
		await getNationalGroups()
		expect(reportError).toHaveBeenCalledTimes(2)
		expect(reportError.mock.calls[1][1]).toMatchObject({ failingSince, failingForMinutes: 60 })
		expect(flushReports).toHaveBeenCalledTimes(2)

		vi.advanceTimersByTime(minute)
		callCrmRows.mockResolvedValue(rows('France'))
		expect(names(await getNationalGroups())).toEqual(['France'])
		expect(reportMessage).toHaveBeenCalledExactlyOnceWith(
			'Chapter directory reads recovered',
			expect.objectContaining({ failingSince, failingForMinutes: 61 })
		)
		expect(flushReports).toHaveBeenCalledTimes(3)

		vi.advanceTimersByTime(10 * minute)
		await getNationalGroups()
		expect(reportMessage).toHaveBeenCalledOnce()
		expect(flushReports).toHaveBeenCalledTimes(3)

		vi.advanceTimersByTime(10 * minute)
		callCrmRows.mockResolvedValue(down)
		await getNationalGroups()
		expect(reportError).toHaveBeenCalledTimes(3)
		expect(reportError.mock.calls[2][1]).toMatchObject({
			failingSince: new Date().toISOString(),
			failingForMinutes: 0
		})
	})

	it('stores each good list, keeping the write alive past the read', async () => {
		let write: () => void = () => {}
		saveLastGood.mockReturnValue(new Promise<void>((resolve) => (write = resolve)))
		callCrmRows.mockResolvedValue(rows('Germany'))
		await getNationalGroups()
		expect(saveLastGood).toHaveBeenCalledExactlyOnceWith('chapters', [
			{ country: 'Germany', image: null }
		])
		let settled = false
		void nationalGroupsBackgroundWork().then(() => (settled = true))
		await Promise.resolve()
		expect(settled).toBe(false)
		write()
		await nationalGroupsBackgroundWork()
		expect(settled).toBe(true)
	})

	it('keeps no lead names in the stored copy', async () => {
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [{ country: 'Germany', leaders: ['Ada Lovelace'], website: 'https://pauseai.de/' }]
		})
		await getNationalGroups()
		expect(saveLastGood).toHaveBeenCalledExactlyOnceWith('chapters', [
			{ country: 'Germany', website: 'https://pauseai.de/' }
		])
	})

	it('serves the stored list on a cold instance while the CRM is down', async () => {
		readLastGood.mockResolvedValue(rows('Germany').rows)
		callCrmRows.mockResolvedValue(down)
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		expect(readLastGood).toHaveBeenCalledExactlyOnceWith('chapters', 1000)
		expect(reportError.mock.calls[0][1]).toMatchObject({
			servedStale: false,
			servedStoredCopy: true
		})

		expect(names(await getNationalGroups())).toEqual(['Germany'])
		vi.advanceTimersByTime(60 * 1000)
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		expect(callCrmRows).toHaveBeenCalledTimes(2)
		expect(readLastGood).toHaveBeenCalledOnce()

		vi.advanceTimersByTime(60 * 1000)
		callCrmRows.mockResolvedValue(rows('France'))
		expect(names(await getNationalGroups())).toEqual(['France'])
	})

	it('shares the stored copy with a caller that arrives while it is being read', async () => {
		let finishStoredRead: (value: unknown) => void = () => {}
		readLastGood.mockReturnValue(new Promise((resolve) => (finishStoredRead = resolve)))
		callCrmRows.mockResolvedValue(down)
		const first = getNationalGroups()
		await vi.advanceTimersByTimeAsync(0)
		expect(readLastGood).toHaveBeenCalledOnce()
		const second = getNationalGroups()
		finishStoredRead(rows('Germany').rows)
		expect((await Promise.all([first, second])).map(names)).toEqual([['Germany'], ['Germany']])
		expect(callCrmRows).toHaveBeenCalledOnce()
	})

	it('sends what the stored-copy read reported, on every failed read that makes one', async () => {
		callCrmRows.mockResolvedValue(down)
		await getNationalGroups()
		vi.advanceTimersByTime(60 * 1000)
		await getNationalGroups()
		expect(reportError).toHaveBeenCalledOnce()
		expect(readLastGood).toHaveBeenCalledTimes(2)
		expect(flushReports).toHaveBeenCalledTimes(2)
		expect(flushReports.mock.invocationCallOrder[1]).toBeGreaterThan(
			readLastGood.mock.invocationCallOrder[1]
		)
	})

	it("keeps each refresh's work apart, so a write still running holds no later refresh", async () => {
		saveLastGood.mockReturnValueOnce(new Promise(() => {}))
		callCrmRows.mockResolvedValue(rows('Germany'))
		await getNationalGroups()
		vi.advanceTimersByTime(10 * 60 * 1000)
		await getNationalGroups()
		expect(saveLastGood).toHaveBeenCalledTimes(2)
		await expect(nationalGroupsBackgroundWork()).resolves.toBeUndefined()
	})

	it('does not read the stored list when this instance has its own', async () => {
		callCrmRows.mockResolvedValueOnce(rows('Germany'))
		await getNationalGroups()
		vi.advanceTimersByTime(10 * 60 * 1000)
		callCrmRows.mockResolvedValue(down)
		expect(names(await getNationalGroups())).toEqual(['Germany'])
		expect(readLastGood).not.toHaveBeenCalled()
		expect(reportError.mock.calls[0][1]).toMatchObject({ servedStoredCopy: false })
	})

	it.each([
		['not a list', { name: 'Germany' }],
		['an empty list', []],
		['a list with a row that is not an object', [{ country: 'France' }, 'Germany']]
	])(
		'ignores a stored copy that is %s, and tries it again on the next failure',
		async (_, stored) => {
			readLastGood.mockResolvedValue(stored)
			callCrmRows.mockResolvedValue(down)
			expect(await getNationalGroups()).toBeNull()
			expect(reportError.mock.calls[0][1]).toMatchObject({ servedStoredCopy: false })
			vi.advanceTimersByTime(60 * 1000)
			await getNationalGroups()
			expect(readLastGood).toHaveBeenCalledTimes(2)
		}
	)

	it('serves example groups in development when the CRM is not configured', async () => {
		appEnvironment.dev = true
		callCrmRows.mockImplementation(crm.callCrmRows)
		const groups = await getNationalGroups()
		expect(names(groups)?.every((name) => name.startsWith('[FALLBACK DATA]'))).toBe(true)
		expect(groups?.some((group) => group.lat === undefined)).toBe(true)
		expect(groups?.some((group) => group.countryCodes.includes('US'))).toBe(true)
		expect(reportError).not.toHaveBeenCalled()
	})

	it('treats any other failure as a failure in development too', async () => {
		appEnvironment.dev = true
		callCrmRows.mockResolvedValue(down)
		expect(await getNationalGroups()).toBeNull()
		expect(reportError).toHaveBeenCalledOnce()
	})
})

describe('getNationalGroupsForBuild', () => {
	const liveList = vi.fn<typeof fetch>()

	beforeEach(() => {
		resetNationalGroupsCacheForTests()
		appEnvironment.dev = false
		appEnvironment.building = true
		buildContext.SENTRY_ENVIRONMENT = 'deploy-preview'
		Reflect.deleteProperty(globalThis, BUILD_FAILURE)
		callCrmRows.mockReset()
		readLastGood.mockReset().mockResolvedValue(undefined)
		saveLastGood.mockReset().mockResolvedValue()
		reportError.mockReset().mockResolvedValue()
		liveList.mockReset()
		vi.stubGlobal('fetch', liveList)
		vi.spyOn(console, 'error').mockImplementation(() => {})
	})
	afterEach(() => vi.unstubAllGlobals())

	it("reads the CRM's list when it can", async () => {
		callCrmRows.mockResolvedValue(rows('Germany'))
		expect(names(await getNationalGroupsForBuild())).toEqual(['Germany'])
		expect(liveList).not.toHaveBeenCalled()
	})

	it("publishes pauseai.info's list when the CRM can't be read", async () => {
		callCrmRows.mockResolvedValue(down)
		liveList.mockResolvedValue(
			Response.json([
				{ name: 'Belgium', lumaCalendarId: 'cal-UGDktH7dp8kRqiv', lat: 50.6, lon: 4.7 },
				{ name: 'France', countryCodes: ['FR'], lumaCalendarId: 'not an id', lat: 91, lon: 2 },
				{ name: 'Germany', lumaCalendarId: 'cal-E1qhLPs5IvlQr8S', lat: '51', lon: 10 }
			])
		)
		const [belgium, france, germany] = await getNationalGroupsForBuild()
		expect(liveList.mock.calls[0][0]).toBe('https://pauseai.info/api/national-groups')
		expect(belgium).toMatchObject({
			countryCodes: [],
			lumaCalendarId: 'cal-UGDktH7dp8kRqiv',
			lat: 50.6,
			lon: 4.7
		})
		expect(france).toMatchObject({ countryCodes: ['FR'], lumaCalendarId: undefined })
		expect(germany.lumaCalendarId).toBeUndefined()
		for (const unplaced of [france, germany]) {
			expect(unplaced).not.toHaveProperty('lat')
			expect(unplaced).not.toHaveProperty('lon')
		}
	})

	it.each([
		['answers 502', () => new Response('', { status: 502 })],
		['serves none', () => Response.json([])]
	])('publishes no chapters when the CRM is down and pauseai.info %s', async (_, answer) => {
		callCrmRows.mockResolvedValue(down)
		liveList.mockResolvedValue(answer())
		expect(await getNationalGroupsForBuild()).toEqual([])
		expect(Reflect.get(globalThis, BUILD_FAILURE)).toBeUndefined()
	})

	it('fails a production build that would publish no chapters', async () => {
		buildContext.SENTRY_ENVIRONMENT = 'production'
		callCrmRows.mockResolvedValue(down)
		liveList.mockResolvedValue(new Response('', { status: 502 }))
		await expect(getNationalGroupsForBuild()).rejects.toMatchObject({ status: 503 })
	})

	it('fails a production build whose only chapter is one the site leaves out', async () => {
		buildContext.SENTRY_ENVIRONMENT = 'production'
		callCrmRows.mockResolvedValue({
			ok: true,
			rows: [{ country: 'United States', country_codes: ['US'] }]
		})
		await expect(getNationalGroupsForBuild()).rejects.toMatchObject({ status: 503 })
		expect(Reflect.get(globalThis, BUILD_FAILURE)).toMatch(/No national chapters/)
	})

	it("builds production with pauseai.info's list when the CRM can't be read", async () => {
		buildContext.SENTRY_ENVIRONMENT = 'production'
		callCrmRows.mockResolvedValue(down)
		liveList.mockResolvedValue(Response.json([{ name: 'Belgium' }]))
		expect(names(await getNationalGroupsForBuild())).toEqual(['Belgium'])
	})

	it('reads once per build, however many pages ask', async () => {
		callCrmRows.mockResolvedValue(down)
		liveList.mockImplementation(() => Promise.resolve(Response.json([{ name: 'Belgium' }])))
		const lists = await Promise.all([getNationalGroupsForBuild(), getNationalGroupsForBuild()])
		expect(await getNationalGroupsForBuild()).toBe(lists[0])
		expect(lists[1]).toBe(lists[0])
		expect(callCrmRows).toHaveBeenCalledTimes(1)
		expect(liveList).toHaveBeenCalledTimes(1)
	})

	it('reads each time on the dev server', async () => {
		appEnvironment.building = false
		callCrmRows.mockResolvedValue(down)
		liveList.mockImplementation(() => Promise.resolve(Response.json([{ name: 'Belgium' }])))
		await getNationalGroupsForBuild()
		await getNationalGroupsForBuild()
		expect(liveList).toHaveBeenCalledTimes(2)
	})
})
