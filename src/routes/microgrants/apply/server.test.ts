import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MicrograntRequest, MicrograntResult } from '$lib/server/micrograntCrm'

const checkNotSpam =
	vi.fn<(...args: unknown[]) => Promise<{ drop: true } | { drop: false; message?: string }>>()
const sendMicrograntToCrm =
	vi.fn<
		(request: MicrograntRequest, options: Record<string, unknown>) => Promise<MicrograntResult>
	>()
const switchState = { on: true }

vi.mock('$app/environment', () => ({ dev: false }))
vi.mock('$env/dynamic/private', () => ({ env: {} }))
vi.mock('$env/static/public', () => ({ PUBLIC_MICROGRANT_BACKEND: '' }))
vi.mock('$lib/server/turnstile-verify', () => ({ checkNotSpam }))
vi.mock('$lib/server/micrograntCrm', () => ({ sendMicrograntToCrm }))
vi.mock('$lib/microgrants', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/microgrants')>()
	return {
		...original,
		get micrograntsInCrm() {
			return switchState.on
		}
	}
})

const { actions, load } = await import('./+page.server.js')

type Result = {
	status?: number
	data?: { message?: string; fields?: Record<string, string>; newSubmission?: boolean }
} & Record<string, unknown>

const VALID: Record<string, string> = {
	submission_id: '6f1c2a9e-1b2c-4d5e-8f90-123456789abc',
	name: 'Mara Lindqvist',
	email: 'mara@example.org',
	country: 'Germany',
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
	payment_type: 'reimbursement',
	agreed: 'on'
}

async function submit(fields: Record<string, string> = VALID): Promise<Result> {
	const url = new URL('https://pauseai.info/microgrants/apply')
	const body = new FormData()
	for (const [field, value] of Object.entries(fields)) body.append(field, value)
	const request = new Request(url, { method: 'POST', body })
	return (await actions.default({ request, url, platform: undefined } as never)) as Result
}

beforeEach(() => {
	switchState.on = true
	checkNotSpam.mockReset().mockResolvedValue({ drop: false })
	sendMicrograntToCrm.mockReset().mockResolvedValue({ status: 'ok', reference: 'MG-2026-0052' })
})

describe('MicroGrant application action', () => {
	it('sends a valid application and answers its reference', async () => {
		expect(await submit()).toEqual({ success: true, reference: 'MG-2026-0052' })
		expect(sendMicrograntToCrm).toHaveBeenCalledOnce()
		expect(sendMicrograntToCrm.mock.calls[0][0]).toMatchObject({
			submission_id: VALID.submission_id,
			country: 'DE',
			agreed: true,
			quotes: []
		})
	})

	it('answers 404 and sends nothing while the switch is off', async () => {
		switchState.on = false
		await expect(submit()).rejects.toMatchObject({ status: 404 })
		expect(() => load({} as never)).toThrow()
		expect(checkNotSpam).not.toHaveBeenCalled()
		expect(sendMicrograntToCrm).not.toHaveBeenCalled()
	})

	it('drops a caught bot silently, and refuses a failed anti-spam check', async () => {
		checkNotSpam.mockResolvedValueOnce({ drop: true })
		expect(await submit()).toEqual({ success: true, reference: null })

		checkNotSpam.mockResolvedValueOnce({ drop: false, message: 'The anti-spam check failed.' })
		expect(await submit()).toMatchObject({
			status: 403,
			data: { message: 'The anti-spam check failed.' }
		})
		expect(sendMicrograntToCrm).not.toHaveBeenCalled()
	})

	it('names the fields at fault without calling the CRM', async () => {
		const result = await submit({ ...VALID, amount: '0', end_date: '2026-12-01' })
		expect(result.status).toBe(400)
		expect(Object.keys(result.data?.fields ?? {}).sort()).toEqual(['amount', 'end_date'])
		expect(sendMicrograntToCrm).not.toHaveBeenCalled()
	})

	it('answers a failed send with a visible error and nothing reset', async () => {
		sendMicrograntToCrm.mockResolvedValueOnce({ status: 'failed' })
		const result = await submit()
		expect(result.status).toBe(503)
		expect(result.data?.message).toContain('Your answers are still here')
	})

	it("passes on the CRM's refusal of a field, and of a file", async () => {
		sendMicrograntToCrm.mockResolvedValueOnce({
			status: 'refused',
			reason: 'invalid_request',
			field: 'city'
		})
		expect((await submit()).data?.fields).toEqual({ city: 'Please check this answer.' })

		sendMicrograntToCrm.mockResolvedValueOnce({
			status: 'refused',
			reason: 'file_rejected',
			field: 'quotes'
		})
		expect(Object.keys((await submit()).data?.fields ?? {})).toEqual(['quotes'])
	})

	it('asks for a new submission id when the CRM holds this one with other details', async () => {
		sendMicrograntToCrm.mockResolvedValueOnce({
			status: 'refused',
			reason: 'invalid_request',
			field: 'submission_id'
		})
		const result = await submit()
		expect(result.status).toBe(409)
		expect(result.data?.newSubmission).toBe(true)
	})
})
