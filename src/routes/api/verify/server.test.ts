import {
	verificationConfirmedParameter,
	verificationNeedsClick,
	verificationParameter
} from '$lib/config.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = { id: string; fields: Record<string, unknown>; _rawJson?: { createdTime: string } }

const env: Record<string, string | undefined> = {}
let selected: Row[] = []
let lastFormula = ''
const find = vi.fn<(id: string) => Promise<Row>>()
const update = vi.fn<(id: string, fields: Record<string, unknown>) => Promise<void>>()
const tableIds: string[] = []
const reportError = vi.fn<(error: unknown, context?: Record<string, unknown>) => Promise<void>>()

vi.mock('$env/static/private', () => ({ AIRTABLE_WRITE_API_KEY: 'test-key' }))
vi.mock('$env/dynamic/private', () => ({ env }))
vi.mock('$lib/server/sentry', () => ({ reportError }))
const verifyStatementInCrm =
	vi.fn<(key: string, token: string) => Promise<'ok' | 'expired' | 'invalid' | 'failed'>>()
vi.mock('$lib/server/statementCrm', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/server/statementCrm')>()),
	verifyStatementInCrm
}))
const verifySignupInCrm =
	vi.fn<(key: string, token: string) => Promise<'ok' | 'expired' | 'invalid' | 'failed'>>()
vi.mock('$lib/server/memberCrm', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/server/memberCrm')>()),
	verifySignupInCrm
}))
const verifyMemberLinkInCrm =
	vi.fn<(key: string, token: string) => Promise<'ok' | 'expired' | 'invalid' | 'failed'>>()
vi.mock('$lib/server/memberLinkCrm', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/server/memberLinkCrm')>()),
	verifyMemberLinkInCrm
}))
vi.mock('airtable', () => ({
	default: class {
		base() {
			return {
				table: (tableId: string) => {
					tableIds.push(tableId)
					return {
						select: ({ filterByFormula }: { filterByFormula: string }) => {
							lastFormula = filterByFormula
							return { firstPage: () => Promise.resolve(selected) }
						},
						find,
						update
					}
				}
			}
		}
	}
}))

const { POST } = await import('./+server.js')

// A well-formed token for the links CiviCRM judges; the tests mock that judgement.
const TOKEN = 'v1.1800000000.' + 'A'.repeat(43)
const OLD = '2020-01-01T00:00:00.000Z'

const verify = (query: string) =>
	POST({
		request: new Request('https://pauseai.info/api/verify', { method: 'POST', body: query })
	} as Parameters<typeof POST>[0])

const link = (extraQuery = '') => verify(`${verificationParameter}=abc123${extraQuery}`)

beforeEach(() => {
	for (const key of Object.keys(env)) delete env[key]
	selected = []
	tableIds.length = 0
	find.mockReset()
	update.mockReset().mockResolvedValue()
	reportError.mockReset().mockResolvedValue()
	verifyStatementInCrm.mockReset().mockResolvedValue('ok')
	verifySignupInCrm.mockReset().mockResolvedValue('ok')
	verifyMemberLinkInCrm.mockReset().mockResolvedValue('ok')
	vi.spyOn(console, 'error').mockImplementation(() => {})
	vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('POST /api/verify: statement table', () => {
	const CONFIRMED = `&table=statement&${verificationConfirmedParameter}=true`

	it('verifies a confirmed link by id alone and never follows a link', async () => {
		selected = [{ id: 'recStatement', fields: { 'Merged into': ['recSurvivor'] } }]
		const response = await link(CONFIRMED)
		expect(response.status).toBe(200)
		expect(tableIds).toEqual(['tbl2emfOWNWoVz1kW'])
		expect(lastFormula).toBe('{airtable_id} = "abc123"')
		expect(find).not.toHaveBeenCalled()
		expect(update).toHaveBeenCalledExactlyOnceWith('recStatement', { email_verified: true })
	})

	it.each([
		['no click', '&table=statement'],
		['anything but a click', `&table=statement&${verificationConfirmedParameter}=1`]
	])('publishes nothing on %s, without touching the table', async (_label, query) => {
		selected = [{ id: 'recStatement', fields: {} }]
		const response = await link(query)

		expect(response.status).toBe(400)
		expect(tableIds).toEqual([])
		expect(update).not.toHaveBeenCalled()
	})

	it('still accepts a link already sent, with no token or expiry, however old', async () => {
		selected = [{ id: 'recStatement', fields: {}, _rawJson: { createdTime: OLD } }]
		const response = await link(CONFIRMED)

		expect(response.status).toBe(200)
		expect(update).toHaveBeenCalledExactlyOnceWith('recStatement', { email_verified: true })
	})
})

describe('verificationNeedsClick', () => {
	it.each([
		['table=statement&verificationKey=abc', true],
		['verificationKey=abc&table=statement', true],
		['table=join&verificationKey=abc', false],
		['table=join&verificationKey=abc&token=x', false],
		['verificationKey=abc', false],
		['', false]
	])('for %j is %s', (query, expected) => {
		expect(verificationNeedsClick(query)).toBe(expected)
	})
})

describe('POST /api/verify: input', () => {
	it('refuses a missing or non-alphanumeric key and an unknown table', async () => {
		expect((await verify('')).status).toBe(400)
		expect((await verify(`${verificationParameter}=abc"`)).status).toBe(400)
		expect((await link('&table=nope')).status).toBe(400)
	})
})

describe('POST /api/verify: statement links in CiviCRM', () => {
	const CONFIRMED = `&table=statement&${verificationConfirmedParameter}=true`
	const crmLink = (extraQuery = '') =>
		verify(`${verificationParameter}=s12345&token=${TOKEN}${CONFIRMED}${extraQuery}`)

	it.each([undefined, 'airtable', 'civicrm'])(
		'sends an s<id> key with a token to CiviCRM with STATEMENT_BACKEND=%s',
		async (backend) => {
			env.STATEMENT_BACKEND = backend
			const response = await crmLink()

			expect(response.status).toBe(200)
			expect(verifyStatementInCrm).toHaveBeenCalledExactlyOnceWith('s12345', TOKEN)
			expect(tableIds).toEqual([])
			expect(update).not.toHaveBeenCalled()
		}
	)

	it.each([
		['an old Airtable key', 'abc123', 200],
		['an s<id> key without a token', 's12345', 404]
	])('sends %s to Airtable with the Airtable backend', async (_label, key, status) => {
		selected = key === 'abc123' ? [{ id: 'recStatement', fields: {} }] : []
		const response = await verify(`${verificationParameter}=${key}${CONFIRMED}`)

		expect(response.status).toBe(status)
		expect(verifyStatementInCrm).not.toHaveBeenCalled()
		expect(tableIds).toEqual(['tbl2emfOWNWoVz1kW'])
		if (status === 200) {
			expect(update).toHaveBeenCalledExactlyOnceWith('recStatement', { email_verified: true })
		}
	})

	it('sends an old Airtable key to CiviCRM with the CiviCRM backend, token empty', async () => {
		env.STATEMENT_BACKEND = 'civicrm'
		const response = await link(CONFIRMED)

		expect(response.status).toBe(200)
		expect(verifyStatementInCrm).toHaveBeenCalledExactlyOnceWith('abc123', '')
		expect(tableIds).toEqual([])
	})

	it.each([
		['expired', 410],
		['invalid', 404],
		['failed', 502]
	] as const)('answers %s with %i', async (outcome, status) => {
		verifyStatementInCrm.mockResolvedValue(outcome)
		const response = await crmLink()

		expect(response.status).toBe(status)
		if (outcome === 'expired') expect(await response.json()).toEqual({ outcome: 'expired' })
	})

	it('still needs the click before calling CiviCRM', async () => {
		env.STATEMENT_BACKEND = 'civicrm'
		const response = await verify(`${verificationParameter}=s12345&token=${TOKEN}&table=statement`)

		expect(response.status).toBe(400)
		expect(verifyStatementInCrm).not.toHaveBeenCalled()
	})

	it('leaves member links to the member check with the CiviCRM backend', async () => {
		env.STATEMENT_BACKEND = 'civicrm'
		const response = await verify(`${verificationParameter}=AbCdEf12345678&token=${TOKEN}`)

		expect(response.status).toBe(200)
		expect(verifyStatementInCrm).not.toHaveBeenCalled()
		expect(verifyMemberLinkInCrm).toHaveBeenCalledExactlyOnceWith('AbCdEf12345678', TOKEN)
	})
})

describe('POST /api/verify: signup keys in CiviCRM', () => {
	const KEY = 'memAbCdEfGhIjKlMnOpQrStUv'
	const TOKEN = 'v1.1800000000.' + 'A'.repeat(43)
	const signupLink = (query = `&token=${TOKEN}`) =>
		verify(
			`${verificationParameter}=${KEY}${query}&table=join&${verificationConfirmedParameter}=true`
		)

	it.each([undefined, 'airtable', 'civicrm'])(
		'sends a signup key to CiviCRM with SIGNUP_BACKEND=%s, reading no Airtable row',
		async (backend) => {
			env.SIGNUP_BACKEND = backend
			const response = await signupLink()

			expect(response.status).toBe(200)
			expect(verifySignupInCrm).toHaveBeenCalledExactlyOnceWith(KEY, TOKEN)
			expect(tableIds).toEqual([])
			expect(update).not.toHaveBeenCalled()
		}
	)

	it.each([
		['expired', 410],
		['invalid', 410],
		['failed', 502]
	] as const)('answers %s with %i', async (outcome, status) => {
		verifySignupInCrm.mockResolvedValue(outcome)
		const response = await signupLink()

		expect(response.status).toBe(status)
		if (status === 410) expect(await response.json()).toEqual({ outcome: 'expired' })
	})

	it('sends a signup key to its own check, not the record-id one', async () => {
		await signupLink()

		expect(verifySignupInCrm).toHaveBeenCalledExactlyOnceWith(KEY, TOKEN)
		expect(verifyMemberLinkInCrm).not.toHaveBeenCalled()
	})

	it('refuses a signup key without a token as expired, calling nothing', async () => {
		const response = await signupLink('')
		expect(response.status).toBe(410)
		expect(verifySignupInCrm).not.toHaveBeenCalled()
	})

	it('sends a record id link to the record-id check', async () => {
		await verify(`${verificationParameter}=AbCdEf12345678&token=${TOKEN}`)
		expect(verifySignupInCrm).not.toHaveBeenCalled()
		expect(verifyMemberLinkInCrm).toHaveBeenCalledOnce()
	})
})

describe('POST /api/verify: record-id member links in CiviCRM', () => {
	const KEY = 'AbCdEf12345678'
	const memberLink = (key = KEY, query = `&token=${TOKEN}`) =>
		verify(`${verificationParameter}=${key}${query}&table=join`)

	it('sends the key as the link carries it to CiviCRM, reading no Airtable row', async () => {
		const response = await memberLink()

		expect(response.status).toBe(200)
		expect(verifyMemberLinkInCrm).toHaveBeenCalledExactlyOnceWith(KEY, TOKEN)
		expect(tableIds).toEqual([])
		expect(update).not.toHaveBeenCalled()
	})

	it('sends a link without the table parameter to CiviCRM', async () => {
		const response = await verify(`${verificationParameter}=${KEY}&token=${TOKEN}`)

		expect(response.status).toBe(200)
		expect(verifyMemberLinkInCrm).toHaveBeenCalledExactlyOnceWith(KEY, TOKEN)
	})

	it.each([
		['ok', 200],
		['expired', 410],
		['invalid', 410],
		['failed', 502]
	] as const)('answers %s with %i', async (outcome, status) => {
		verifyMemberLinkInCrm.mockResolvedValue(outcome)
		const response = await memberLink()

		expect(response.status).toBe(status)
		if (status === 410) expect(await response.json()).toEqual({ outcome: 'expired' })
	})

	it.each([
		['no token', ''],
		['an empty token', '&token=']
	])('refuses a link with %s as expired, calling nothing', async (_label, query) => {
		const response = await memberLink(KEY, query)

		expect(response.status).toBe(410)
		expect(await response.json()).toEqual({ outcome: 'expired' })
		expect(verifyMemberLinkInCrm).not.toHaveBeenCalled()
		expect(tableIds).toEqual([])
	})

	it.each(['AbCdEf1234567', 'AbCdEf123456789', 'recAbCdEf12345678'])(
		'answers 404 for the key %s, calling nothing',
		async (key) => {
			const response = await memberLink(key)

			expect(response.status).toBe(404)
			expect(verifyMemberLinkInCrm).not.toHaveBeenCalled()
			expect(tableIds).toEqual([])
		}
	)

	describe('leaves statement links as they were', () => {
		const CONFIRMED = `&table=statement&${verificationConfirmedParameter}=true`

		it('verifies an old Airtable statement link in Airtable', async () => {
			selected = [{ id: 'recStatement', fields: {} }]
			const response = await link(CONFIRMED)

			expect(response.status).toBe(200)
			expect(verifyMemberLinkInCrm).not.toHaveBeenCalled()
			expect(verifyStatementInCrm).not.toHaveBeenCalled()
			expect(update).toHaveBeenCalledExactlyOnceWith('recStatement', { email_verified: true })
		})

		it("answers CiviCRM's invalid for an s<id> link with 404", async () => {
			verifyStatementInCrm.mockResolvedValue('invalid')
			const response = await verify(`${verificationParameter}=s12345&token=${TOKEN}${CONFIRMED}`)

			expect(response.status).toBe(404)
			expect(verifyStatementInCrm).toHaveBeenCalledExactlyOnceWith('s12345', TOKEN)
			expect(verifyMemberLinkInCrm).not.toHaveBeenCalled()
		})
	})
})
