import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const env: Record<string, string | undefined> = {}
const reportError =
	vi.fn<(error: unknown, context?: Record<string, unknown>, options?: unknown) => Promise<void>>()
const flushReports = vi.fn<() => Promise<void>>()

vi.mock('$app/environment', () => ({ dev: false }))
vi.mock('$env/dynamic/private', () => ({ env }))
vi.mock('$lib/server/sentry', () => ({ reportError, flushReports }))

const { sendMicrograntToCrm } = await import('./micrograntCrm.js')
const { CRM_RETRY_DELAY_MS } = await import('./crmIntake.js')

const KEY = 'test-key-not-real'
const REQUEST = {
	submission_id: '6f1c2a9e-1b2c-4d5e-8f90-123456789abc',
	name: 'Mara Lindqvist',
	email: 'mara@example.org',
	country: 'DE',
	city: 'Leipzig',
	title: 'Street stall kit',
	amount: '204.00',
	currency: 'EUR',
	start_date: '2026-12-10',
	end_date: '2027-01-20',
	summary: 'Folding table, banner and leaflets',
	budget: 'Table 60, banner 84, leaflets 60',
	deliverables: 'A stall every Saturday',
	impact: 'About 40 conversations a week',
	payment_type: 'reimbursement' as const,
	agreed: true as const,
	quotes: [{ name: 'offer.pdf', content: 'JVBERi0xLjQKJSVFT0YK' }]
}
const SUBMITTED = ['Mara', 'mara@example.org', 'Leipzig', 'Street stall', 'offer.pdf', 'JVBERi0x']

const fetchMock = vi.fn<typeof fetch>()
const reply = (body: unknown, status = 200) =>
	Promise.resolve(new Response(JSON.stringify(body), { status }))
const answerRow = (row: Record<string, unknown>) =>
	fetchMock.mockImplementation(() => reply({ values: [row] }))
const networkError = () => Promise.reject(new TypeError('fetch failed'))

const DEADLINE_MS = 19_500
const send = (options: Partial<Parameters<typeof sendMicrograntToCrm>[1]> = {}) =>
	sendMicrograntToCrm(REQUEST, {
		deadline: Date.now() + DEADLINE_MS,
		hostname: 'pauseai.info',
		...options
	})

const sentParams = (call = 0) =>
	JSON.parse((fetchMock.mock.calls[call][1]?.body as URLSearchParams).get('params')!) as Record<
		string,
		unknown
	>

async function sendThroughRetries() {
	vi.useFakeTimers()
	const pending = send()
	await vi.advanceTimersByTimeAsync(CRM_RETRY_DELAY_MS)
	return pending
}

function expectNothingSubmittedReported() {
	const reported = JSON.stringify([reportError.mock.calls, vi.mocked(console.warn).mock.calls])
	for (const value of [KEY, ...SUBMITTED]) expect(reported).not.toContain(value)
}

beforeEach(() => {
	for (const key of Object.keys(env)) delete env[key]
	env.CRM_URL = 'https://crm.example.org'
	env.CRM_KEY = KEY
	fetchMock.mockReset()
	answerRow({ status: 'ok', reference: 52, reference_code: 'MG-2026-0052' })
	vi.stubGlobal('fetch', fetchMock)
	reportError.mockReset().mockResolvedValue()
	flushReports.mockReset().mockResolvedValue()
	vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
	vi.useRealTimers()
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe('sendMicrograntToCrm', () => {
	it('sends the application to PauseaiGrant.apply as it is and answers the reference', async () => {
		expect(await send()).toEqual({ status: 'ok', reference: 'MG-2026-0052' })

		expect(fetchMock).toHaveBeenCalledOnce()
		expect(fetchMock.mock.calls[0][0]).toBe(
			'https://crm.example.org/civicrm/ajax/api4/PauseaiGrant/apply'
		)
		expect(sentParams()).toEqual(REQUEST)
		expect(reportError).not.toHaveBeenCalled()
	})

	it('answers a refusal with its reason and field, reported as a warning without submitted values', async () => {
		answerRow({ status: 'refused', reason: 'invalid_request', field: 'end_date' })

		expect(await send()).toEqual({
			status: 'refused',
			reason: 'invalid_request',
			field: 'end_date'
		})
		expect(fetchMock).toHaveBeenCalledOnce()
		const [error, context, options] = reportError.mock.calls[0]
		expect((error as Error).message).toBe('MicroGrant application refused:invalid_request')
		expect(context).toEqual({
			check: 'microgrant',
			outcome: 'refused:invalid_request',
			field: 'end_date'
		})
		expect(options).toEqual({
			fingerprint: ['microgrant', 'refused:invalid_request'],
			level: 'warning',
			tags: { check: 'microgrant' }
		})
		expectNothingSubmittedReported()
	})

	it('answers a rejected file without a retry', async () => {
		answerRow({ status: 'refused', reason: 'file_rejected', field: 'quotes' })
		expect(await send()).toEqual({ status: 'refused', reason: 'file_rejected', field: 'quotes' })
		expect(fetchMock).toHaveBeenCalledOnce()
	})

	it('never passes on free text as a reason or field', async () => {
		answerRow({ status: 'refused', reason: 'Bad: mara@example.org', field: 'Mara Lindqvist' })
		expect(await send()).toEqual({ status: 'refused', reason: 'unknown', field: 'unknown' })
		expectNothingSubmittedReported()
	})

	it("retries the CRM's locked once, with the same submission id", async () => {
		fetchMock
			.mockImplementationOnce(() => reply({ values: [{ status: 'error', reason: 'locked' }] }))
			.mockImplementationOnce(() =>
				reply({ values: [{ status: 'ok', reference: 52, reference_code: 'MG-2026-0052' }] })
			)

		expect(await sendThroughRetries()).toEqual({ status: 'ok', reference: 'MG-2026-0052' })
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(sentParams(1)).toEqual(sentParams(0))
		expect(reportError).not.toHaveBeenCalled()
	})

	it('retries a network failure once, then fails and reports it without submitted values', async () => {
		fetchMock.mockImplementation(networkError)

		expect(await sendThroughRetries()).toEqual({ status: 'failed' })
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(sentParams(1)).toEqual(sentParams(0))
		expect(reportError).toHaveBeenCalledOnce()
		const [error, context, options] = reportError.mock.calls[0]
		expect((error as Error).message).toBe('MicroGrant application error')
		expect(context).toEqual({
			check: 'microgrant',
			outcome: 'error',
			cause: 'network',
			errorName: 'TypeError',
			attempt: 2
		})
		expect(options).toEqual({
			fingerprint: ['microgrant', 'error'],
			level: 'error',
			tags: { check: 'microgrant' }
		})
		expectNothingSubmittedReported()
	})

	it('reports locked by name when the retry is locked too', async () => {
		answerRow({ status: 'error', reason: 'locked' })
		expect(await sendThroughRetries()).toEqual({ status: 'failed' })
		expect(reportError.mock.calls[0][1]).toMatchObject({
			cause: 'crm_error',
			reason: 'locked',
			attempt: 2
		})
	})

	it('answers a reference with letters as it is', async () => {
		answerRow({ status: 'ok', reference: 6, reference_code: 'MG-2026-MTL-006' })
		expect(await send()).toEqual({ status: 'ok', reference: 'MG-2026-MTL-006' })
	})

	it('answers ok with no reference when the answer has none to show', async () => {
		for (const reference_code of [
			undefined,
			52,
			'',
			'52',
			'MG-2026-',
			`MG-2026-${'0'.repeat(30)}`
		]) {
			answerRow({ status: 'ok', reference: 52, reference_code })
			expect(await send()).toEqual({ status: 'ok' })
		}
		expect(reportError).not.toHaveBeenCalled()
	})

	it('fails on an ok without a usable reference, or an answer of unknown shape', async () => {
		answerRow({ status: 'ok' })
		expect(await send()).toEqual({ status: 'failed' })
		expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'http', httpStatus: 200 })

		reportError.mockClear()
		answerRow({ status: 'something new' })
		expect(await send()).toEqual({ status: 'failed' })
		expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'http', httpStatus: 200 })
	})

	it('does not retry a 4xx', async () => {
		fetchMock.mockImplementation(() => reply({ error_message: 'nope' }, 403))
		expect(await send()).toEqual({ status: 'failed' })
		expect(fetchMock).toHaveBeenCalledOnce()
		expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'http', httpStatus: 403 })
	})

	describe('without the CRM settings', () => {
		beforeEach(() => {
			delete env.CRM_KEY
		})

		it('sends nothing and answers ok without a reference on a local server', async () => {
			expect(await send({ hostname: 'localhost' })).toEqual({ status: 'ok' })
			expect(fetchMock).not.toHaveBeenCalled()
			expect(reportError).not.toHaveBeenCalled()
		})

		it('fails and reports on the real site', async () => {
			expect(await send()).toEqual({ status: 'failed' })
			expect(fetchMock).not.toHaveBeenCalled()
			expect(reportError.mock.calls[0][1]).toMatchObject({ cause: 'not_configured', attempt: 1 })
		})
	})

	it('reports after the response when the platform can wait for it', async () => {
		answerRow({ status: 'refused', reason: 'invalid_request', field: 'amount' })
		const waitUntil = vi.fn<(promise: Promise<unknown>) => void>()

		const result = await send({
			platform: { context: { waitUntil } } as unknown as App.Platform
		})

		expect(result).toMatchObject({ status: 'refused' })
		expect(waitUntil).toHaveBeenCalledOnce()
		await waitUntil.mock.calls[0][0]
		expect(reportError).toHaveBeenCalledOnce()
	})
})
