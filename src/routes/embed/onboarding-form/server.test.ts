import type { WrittenRecord as Written } from '$lib/airtable'
import type { ListedChapter } from '$lib/components/onboarding/chapterShare'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const env: Record<string, string | undefined> = {}
const createRecord = vi.fn<(...args: unknown[]) => Promise<Written | undefined>>()
const updateRecord = vi.fn<(...args: unknown[]) => Promise<Written | 'missing' | 'failed'>>()
const getRecord =
	vi.fn<(...args: unknown[]) => Promise<Record<string, unknown> | 'missing' | 'failed'>>()
const reportError =
	vi.fn<(error: unknown, context?: Record<string, unknown>, options?: unknown) => Promise<void>>()

vi.mock('$env/dynamic/private', () => ({ env }))
vi.mock('$lib/airtable', () => ({ createRecord, getRecord, updateRecord }))
const checkNotSpam = vi.fn(() => Promise.resolve({ drop: false }))
vi.mock('$lib/server/turnstile-verify', () => ({ checkNotSpam }))
const subscribeToSubstackNewsletter = vi.fn()
vi.mock('$lib/server/substack', () => ({
	subscribeToSubstackNewsletter
}))
const submitSignup = vi.fn<(...args: unknown[]) => Promise<string>>()
vi.mock('$lib/server/memberCrm', async (original) => ({
	...(await original<typeof import('$lib/server/memberCrm')>()),
	submitSignup
}))
const flushReports = vi.fn(() => Promise.resolve())
vi.mock('$lib/server/sentry', () => ({ reportError, flushReports }))
// The National Chapters list the action reads (null: never read on this instance).
let nationalGroups: ListedChapter[] | null
// What a read for a list newer than LIST_AGE_MS answers, where that differs.
let newerNationalGroups: ListedChapter[] | null = null
const LIST_AGE_MS = 5 * 60_000
const getNationalGroups = vi.fn((maxAgeMs = Infinity) =>
	Promise.resolve((maxAgeMs <= LIST_AGE_MS && newerNationalGroups) || nationalGroups)
)
let readFailing = false
const nationalGroupsWork = Promise.resolve()
vi.mock('$lib/server/nationalGroups', () => ({
	getNationalGroups,
	nationalGroupsBackgroundWork: () => nationalGroupsWork,
	nationalGroupsReadFailing: () => readFailing
}))

const { actions } = await import('./+page.server.js')
const { TOKEN_TTL_SECONDS } = await import('$lib/server/onboardingContinuation')
const { chapterQuestion, chapterShareWording, intentWording, possibleWordings } =
	await import('$lib/components/onboarding/chapterShare')
const { CONSENT_VERSION, FORM_VERSION, LEGACY_FORM_VERSION, signupSource } =
	await import('$lib/components/onboarding/options')
const { onboardingMessages, retiredChapterWordings } =
	await import('$lib/components/onboarding/messages')

// What Airtable answers a write with: the whole row, so an update returns more
// than it sent.
const written = (id: string, fields: Written['fields'] = {}): Written => ({
	id,
	createdTime: '2026-10-04T12:00:00.000Z',
	fields: { Email: 'ada@example.org', ...fields }
})
const mockWrites = () => {
	createRecord
		.mockReset()
		.mockImplementation((_base, _table, fields) =>
			Promise.resolve(written('recAda', fields as Written['fields']))
		)
	updateRecord
		.mockReset()
		.mockImplementation((_base, _table, id, fields) =>
			Promise.resolve(written(id as string, fields as Written['fields']))
		)
}

type Result = { status?: number; data?: Record<string, unknown> } & Record<string, unknown>

// What /api/national-groups answers, which both the forms and the action read.
const CHAPTERS = ['France', 'Germany', 'United Kingdom'].map((name) => ({
	name,
	countryCodes: [] as string[]
}))

async function submit(fields: Record<string, string>, platform?: unknown): Promise<Result> {
	const body = new FormData()
	for (const [name, value] of Object.entries(fields)) body.set(name, value)
	const url = new URL('https://pauseai.info/embed/onboarding-form?/submit')
	const request = new Request(url, { method: 'POST', body })
	return (await actions.submit({ request, url, fetch, platform } as never)) as Result
}

// The wording the form renders, built the way the form builds it.
function wording(
	form: 'box' | 'join' | 'subscribe' | 'chapter-site',
	country: string,
	chapter: string | null,
	answer: 'yes' | 'no',
	locale = 'en'
): string {
	return chapterShareWording(
		chapterQuestion(onboardingMessages[locale], form, country, chapter)!,
		answer
	)
}

const WORDING_YES_DE = wording('join', 'Germany', 'PauseAI Deutschland', 'yes')
const WORDING_YES_PT = wording('join', 'Portugal', null, 'yes')
const WORDING_UK = wording('join', 'United Kingdom', 'PauseAI UK', 'no')
// What every form posts now (Form version 3): the chapter's email box, unticked.
const BOX_UK = wording('box', 'United Kingdom', 'PauseAI UK', 'no')
// The 15 Dec text of the box, unticked, which a form under join-2026-12-15.x posted.
const BOX_UK_15 =
	"[not ticked] Email me news, events and campaigns from PauseAI UK\nWe'll share your name, email and location with PauseAI UK, a separate organisation, so they can email you.\nQuestions, or to stop: privacy@pauseai.info · Privacy policy"

// A stored Members row's chapter fields, as getRecord returns them.
const row = (Country: string, permission: boolean, chapterWording: string) => ({
	Email: 'ada@example.org',
	Country,
	'GDPR chapter share permission': permission,
	'GDPR chapter share wording': chapterWording
})
const UK_ROW = row('United Kingdom', false, WORDING_UK)

// A signup from a form loaded before Form version 3 shipped: version 2's chapter
// question, and no consent_version.
const legacySignup = {
	full_name: 'Ada Lovelace',
	email: 'ada@example.org',
	country: 'United Kingdom',
	city: 'London',
	intent: 'None',
	agree_gdpr: 'on',
	chapter_share: 'no',
	chapter_share_wording: WORDING_UK
}
// A version 3 signup with nothing ticked, which the server refuses.
const signupNothingTicked = {
	...legacySignup,
	chapter_share_wording: BOX_UK,
	consent_version: CONSENT_VERSION
}
// A version 3 signup must tick something; the Substack box, which nothing else reads.
const signup = { ...signupNothingTicked, newsletter: 'on' }

const SESSION_EXPIRED = 'Your signup session has expired. Please fill in the form again.'
const FORM_OUTDATED = 'This form has been updated. Please reload the page and submit again.'
const CHAPTER_ANSWER_HELD =
	"We've kept your earlier answer about sharing your details with your local chapter, so this wasn't saved. To change that answer, email privacy@pauseai.info and our team will update it. If you ticked other boxes, untick the chapter box and submit again to save those."

const update = (recordToken?: string) => ({
	email: 'ada@example.org',
	intent: 'Act now',
	record_id: 'recAda',
	consent_version: CONSENT_VERSION,
	...(recordToken === undefined ? {} : { record_token: recordToken })
})
const currentUpdate = update
const legacyUpdate = (recordToken?: string) =>
	Object.fromEntries(
		Object.entries(update(recordToken)).filter(([name]) => name !== 'consent_version')
	)

describe('onboarding submit: continuation token', () => {
	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		nationalGroups = CHAPTERS
		reportError.mockClear()
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => vi.useRealTimers())

	it('returns a token with a create, and a fresh one with an update that posts it', async () => {
		const created = await submit(signup)
		expect(created).toMatchObject({ success: true, recordId: 'recAda' })
		expect(created.recordToken).toMatch(/^v1\./)

		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		const updated = await submit(update(String(created.recordToken)))
		expect(updated).toMatchObject({ success: true, recordId: 'recAda' })
		expect(updated.recordToken).toMatch(/^v1\./)
		expect(updateRecord).toHaveBeenCalledOnce()
		expect(reportError).not.toHaveBeenCalled()
	})

	it('writes and reports an update without a valid token while not enforcing, issuing none', async () => {
		for (const token of [undefined, 'v1.9999999999.' + 'A'.repeat(43)]) {
			const updated = await submit(update(token))
			expect(updated).toMatchObject({ success: true, recordId: 'recAda' })
			expect(updated.recordToken).toBeUndefined()
		}
		expect(updateRecord).toHaveBeenCalledTimes(2)
		expect(reportError).toHaveBeenCalledTimes(2)
	})

	it('issues no token on an update when the secret is missing', async () => {
		delete env.ONBOARDING_CONTINUATION_SECRET
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const updated = await submit(update())
		expect(updated).toMatchObject({ success: true, recordId: 'recAda' })
		expect(updated.recordToken).toBeUndefined()
	})

	it('refuses an update with a missing or forged token as gone when enforcing, creating nothing', async () => {
		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		const created = await submit(signup)
		createRecord.mockClear()
		for (const token of [undefined, 'v1.9999999999.' + 'A'.repeat(43)]) {
			const refused = await submit(update(token))
			expect(refused.status).toBe(410)
			expect(refused.data?.message).toBe(SESSION_EXPIRED)
		}
		const otherRow = await submit({ ...update(String(created.recordToken)), record_id: 'recGrace' })
		expect(otherRow.status).toBe(410)
		expect(otherRow.data?.message).toBe(SESSION_EXPIRED)
		expect(updateRecord).not.toHaveBeenCalled()
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('refuses an expired token when enforcing', async () => {
		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.setSystemTime(new Date('2026-10-01T12:00:00Z'))
		const created = await submit(signup)
		vi.setSystemTime(Date.now() + TOKEN_TTL_SECONDS * 1000)
		const refused = await submit(update(String(created.recordToken)))
		expect(refused.status).toBe(410)
		expect(refused.data?.message).toBe(SESSION_EXPIRED)
		expect(updateRecord).not.toHaveBeenCalled()
		expect(reportError.mock.calls[0][1]).toMatchObject({ verdict: 'expired' })
	})

	it('refuses a resumed signup with a bad token when enforcing, creating nothing', async () => {
		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		const refused = await submit({ ...signup, ...update('garbage'), resumed: '1' })
		expect(refused.status).toBe(410)
		expect(refused.data?.message).toBe(SESSION_EXPIRED)
		expect(updateRecord).not.toHaveBeenCalled()
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('issues and checks tokens in stub mode too', async () => {
		delete env.ONBOARDING_LIVE
		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const created = await submit(signup)
		expect(created.recordId).toMatch(/^stub-/)
		expect(created.recordToken).toMatch(/^v1\./)
		const stubUpdate = {
			...update(String(created.recordToken)),
			record_id: String(created.recordId)
		}
		const updated = await submit(stubUpdate)
		expect(updated).toMatchObject({ success: true, recordId: created.recordId })
		expect(updated.recordToken).toMatch(/^v1\./)
		const refused = await submit({ ...stubUpdate, record_token: 'garbage' })
		expect(refused.status).toBe(410)
		expect(refused.data?.message).toBe(SESSION_EXPIRED)
		expect(createRecord).not.toHaveBeenCalled()
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it('keeps its own message for a row that is gone', async () => {
		updateRecord.mockResolvedValue('missing')
		const created = await submit(signup)
		const gone = await submit(update(String(created.recordToken)))
		expect(gone.status).toBe(410)
		expect(gone.data?.message).toBe(
			'We could not find your earlier signup. Please go through the form again.'
		)
	})
})

const CHAPTER_ANSWER_MISSING =
	'Please answer whether to share your details with a PauseAI chapter. If you cannot see the question, reload the page.'

const usSignup = {
	full_name: 'Grace Hopper',
	email: 'grace@example.org',
	country: 'United States',
	city: 'New York',
	intent: 'None',
	agree_gdpr: 'on'
}

function writtenFields(mock: typeof createRecord | typeof updateRecord): Record<string, unknown> {
	const call = mock.mock.calls.at(-1)
	expect(call).toBeDefined()
	return call![call!.length - 1] as Record<string, unknown>
}

const CHAPTER_FIELDS = ['GDPR chapter share permission', 'GDPR chapter share wording']
const CLEARED = { 'GDPR chapter share permission': false, 'GDPR chapter share wording': '' }

// Version 2's chapter question, still accepted from a form loaded before version 3.
describe('onboarding submit: chapter sharing', () => {
	const signup = legacySignup
	const update = (recordToken?: string) =>
		Object.fromEntries(
			Object.entries(currentUpdate(recordToken)).filter(([name]) => name !== 'consent_version')
		)
	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		nationalGroups = CHAPTERS
		reportError.mockClear()
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})

	it('refuses a create outside the US without an answer, writing nothing', async () => {
		for (const missing of [
			{ chapter_share: '' },
			{ chapter_share: 'on' },
			{ chapter_share_wording: '' }
		]) {
			const forms: Record<string, string>[] = [
				{},
				{ subscribe_form: '1' },
				{ mode: 'browse', intent: 'Act now' }
			]
			for (const form of forms) {
				const refused = await submit({ ...signup, ...form, ...missing })
				expect(refused.status).toBe(400)
				expect(refused.data?.message).toBe(CHAPTER_ANSWER_MISSING)
			}
		}
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('refuses a wording other than the one the form renders for the answer and country', async () => {
		const germany = { ...signup, country: 'Germany', city: 'Berlin' }
		for (const [fields, answer, posted] of [
			[signup, 'yes', WORDING_UK],
			[signup, 'no', WORDING_YES_DE],
			[signup, 'no', 'No, only PauseAI Global'],
			[germany, 'yes', `${WORDING_YES_DE}\nextra line`],
			// Another country's wording.
			[signup, 'yes', WORDING_YES_DE],
			// A fabricated question ending in an option the form offers.
			[
				germany,
				'yes',
				'Can we sell your details?\nWe will.\n[chosen] Yes, share my details with PauseAI Deutschland'
			],
			[signup, 'no', 'Anything at all\n[chosen] No, only PauseAI Global'],
			// Another chapter's name in an otherwise real wording.
			[germany, 'yes', wording('join', 'Germany', 'PauseAI Evil', 'yes')],
			// /subscribe's wording posted by /join.
			[germany, 'yes', wording('subscribe', 'Germany', 'PauseAI Deutschland', 'yes')]
		] as const) {
			const refused = await submit({
				...fields,
				chapter_share: answer,
				chapter_share_wording: posted
			})
			expect(refused.status, posted).toBe(400)
			expect(refused.data?.message).toBe(CHAPTER_ANSWER_MISSING)
		}
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('accepts the wording in any locale, with CRLF line breaks, or as the no-chapter variant', async () => {
		for (const posted of [
			wording('join', 'United Kingdom', 'PauseAI UK', 'no', 'de'),
			WORDING_UK.replace(/\n/g, '\r\n'),
			// Shown when the form's own chapter lookup failed.
			wording('join', 'United Kingdom', null, 'no', 'fr'),
			wording('join', 'United Kingdom', 'PauseAI UK', 'no', 'it')
		]) {
			const created = await submit({
				...signup,
				chapter_share: 'no',
				chapter_share_wording: posted
			})
			expect(created).toMatchObject({ success: true })
			expect(writtenFields(createRecord)['GDPR chapter share wording']).toBe(
				posted.replace(/\r\n/g, '\n')
			)
		}
	})

	it("accepts the chapter-site checkbox's label, and its earlier one from a form loaded before it changed", async () => {
		for (const locale of Object.keys(onboardingMessages)) {
			for (const posted of [
				wording('chapter-site', 'United Kingdom', 'PauseAI UK', 'yes', locale),
				`[chosen] ${retiredChapterWordings[locale]['chapter-site']![0]('PauseAI UK').yes}`
			]) {
				const created = await submit({
					...signup,
					chapter_share: 'yes',
					chapter_share_wording: posted
				})
				expect(created, posted).toMatchObject({ success: true })
				const fields = writtenFields(createRecord)
				expect(fields['GDPR chapter share wording']).toBe(posted)
				expect(fields['GDPR chapter share permission']).toBe(true)
				expect(fields['Data privacy policy agreed']).toBe(true)
			}
		}
		expect(wording('chapter-site', 'United Kingdom', 'PauseAI UK', 'yes')).toBe(
			"PauseAI UK's organisers will use your details to coordinate PauseAI's local activities. PauseAI UK may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] Share my details with PauseAI UK"
		)
		// The earlier label naming another chapter is still refused.
		const refused = await submit({
			...signup,
			chapter_share: 'yes',
			chapter_share_wording: '[chosen] Share my details with PauseAI Evil and PauseAI Global'
		})
		expect(refused.status).toBe(400)
	})

	it('accepts the earlier chapter-site labels word for word, as a form loaded before the change posts them', async () => {
		for (const posted of [
			'[chosen] Share my details with PauseAI UK and PauseAI Global',
			'[chosen] Meine Daten mit PauseAI UK und PauseAI Global teilen',
			'[chosen] Partager mes données avec PauseAI UK et PauseAI Global',
			'[chosen] Compartir mis datos con PauseAI UK y PauseAI Global',
			'[chosen] Condividi i miei dati con PauseAI UK e PauseAI Global'
		]) {
			const created = await submit({
				...signup,
				chapter_share: 'yes',
				chapter_share_wording: posted
			})
			expect(created, posted).toMatchObject({ success: true })
			expect(writtenFields(createRecord)['GDPR chapter share wording']).toBe(posted)
		}
	})

	it("accepts the chapter question's earlier explanation word for word, as a form loaded before the change posts it", async () => {
		for (const [extra, posted] of [
			[
				{},
				'Share your details with PauseAI UK?\nIf you say yes, we share your signup details with PauseAI UK, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] No, only PauseAI Global'
			],
			[
				{ subscribe_form: '1' },
				'Hear from PauseAI UK too?\nIf you say yes, we share your signup details with PauseAI UK, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] No, only PauseAI Global'
			]
		] as const) {
			const created = await submit({ ...signup, ...extra, chapter_share_wording: posted })
			expect(created, posted).toMatchObject({ success: true })
			expect(writtenFields(createRecord)['GDPR chapter share wording']).toBe(posted)
		}
	})

	it('checks a posted wording without the chapter list, so a form on an older list is not refused', async () => {
		// The form's list had a chapter for Italy; the server's has none, or none at all.
		for (const groups of [CHAPTERS, null]) {
			nationalGroups = groups
			for (const answer of ['yes', 'no'] as const) {
				const posted = wording('join', 'Italy', 'PauseAI Italy', answer)
				const created = await submit({
					...signup,
					country: 'Italy',
					city: 'Rome',
					chapter_share: answer,
					chapter_share_wording: posted
				})
				expect(created).toMatchObject({ success: true })
				expect(writtenFields(createRecord)['GDPR chapter share wording']).toBe(posted)
			}
		}
		// And the other way round: Germany is listed, the form showed no chapter.
		const created = await submit({
			...signup,
			country: 'Germany',
			chapter_share: 'yes',
			chapter_share_wording: wording('join', 'Germany', null, 'yes')
		})
		expect(created).toMatchObject({ success: true })
	})

	it('writes the box and the wording from a Yes or a No, in the same create', async () => {
		await submit({
			...signup,
			country: 'Germany',
			chapter_share: 'yes',
			chapter_share_wording: WORDING_YES_DE
		})
		expect(createRecord).toHaveBeenCalledOnce()
		expect(writtenFields(createRecord)).toMatchObject({
			'GDPR chapter share permission': true,
			'GDPR chapter share wording': WORDING_YES_DE
		})

		await submit(signup)
		expect(writtenFields(createRecord)).toMatchObject({
			'GDPR chapter share permission': false,
			'GDPR chapter share wording': WORDING_UK
		})
	})

	it('clears the chapter fields for a US signup, even if an answer is posted', async () => {
		const extras: Record<string, string>[] = [
			{},
			{ chapter_share: 'yes', chapter_share_wording: WORDING_YES_DE }
		]
		for (const extra of extras) {
			const created = await submit({ ...usSignup, ...extra })
			expect(created).toMatchObject({ success: true })
			expect(writtenFields(createRecord)).toMatchObject(CLEARED)
		}
	})

	it('clears an answer given for Germany when the signup is resubmitted as US', async () => {
		const germany = {
			...signup,
			country: 'Germany',
			city: 'Berlin',
			chapter_share: 'yes',
			chapter_share_wording: WORDING_YES_DE
		}
		const created = await submit(germany)
		expect(writtenFields(createRecord)['GDPR chapter share permission']).toBe(true)
		const unasked: Record<string, string> = { ...germany }
		delete unasked.chapter_share
		delete unasked.chapter_share_wording
		await submit({
			...unasked,
			...update(String(created.recordToken)),
			country: 'United States',
			city: 'Boston'
		})
		expect(writtenFields(updateRecord)).toMatchObject({ Country: 'United States', ...CLEARED })
	})

	it('no longer forces sharing on for Volunteer or Lead', async () => {
		for (const intent of ['Volunteer', 'Lead']) {
			await submit({ ...signup, intent })
			expect(writtenFields(createRecord)['GDPR chapter share permission']).toBe(false)
		}
		const created = await submit(signup)
		for (const intent of ['Volunteer', 'Lead', 'None']) {
			await submit({
				...update(String(created.recordToken)),
				intent,
				country: 'United Kingdom',
				subscribe_form: '1'
			})
			const fields = writtenFields(updateRecord)
			for (const field of CHAPTER_FIELDS) expect(fields).not.toHaveProperty(field)
		}
	})

	it('posts no chapter fields on an update without an answer for a row answered for that country', async () => {
		const created = await submit(signup)
		const token = String(created.recordToken)
		// The /subscribe "do more" step: /join's form, a /subscribe answer.
		getRecord.mockResolvedValueOnce(
			row('Germany', true, wording('subscribe', 'Germany', 'PauseAI Deutschland', 'yes'))
		)
		await submit({ ...update(token), intent: 'Volunteer', country: 'Germany' })
		// A /join resume of a row that already has an answer, in another language.
		getRecord.mockResolvedValueOnce(
			row('United Kingdom', false, wording('join', 'United Kingdom', 'PauseAI UK', 'no', 'es'))
		)
		const unasked: Record<string, string> = { ...signup }
		delete unasked.chapter_share
		delete unasked.chapter_share_wording
		await submit({ ...unasked, ...update(token), resumed: '1' })
		// An update posting no country, for the row's own.
		await submit(update(token))
		expect(updateRecord).toHaveBeenCalledTimes(3)
		for (const call of updateRecord.mock.calls) {
			const fields = call[call.length - 1] as Record<string, unknown>
			for (const field of CHAPTER_FIELDS) expect(fields).not.toHaveProperty(field)
		}
	})

	it('refuses an update without an answer for a country the row was not asked about', async () => {
		const created = await submit(signup)
		const token = String(created.recordToken)
		const resumedFrance = {
			...update(token),
			country: 'France',
			resumed: '1',
			agree_gdpr: 'on'
		}
		const unasked = [
			// A US row, never asked, resumed for France.
			row('United States', false, ''),
			// A row from before the question.
			row('France', false, ''),
			// Germany's Yes, now in France.
			row('Germany', true, WORDING_YES_DE)
		]
		for (const stored of unasked) {
			getRecord.mockResolvedValueOnce(stored)
			const refused = await submit(resumedFrance)
			expect(refused.status, JSON.stringify(stored)).toBe(400)
			// Sends the form back to the question.
			expect(refused.data).toEqual({ message: CHAPTER_ANSWER_MISSING, chapterAnswerMissing: true })
		}
		// The volunteer step after the country was changed without an answer.
		getRecord.mockResolvedValueOnce(row('Germany', true, WORDING_YES_DE))
		const volunteer = await submit({ ...update(token), country: 'France', intent: 'Volunteer' })
		expect(volunteer.status).toBe(400)
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it("keeps a stored answer for the row's own country through copy and chapter changes", async () => {
		const created = await submit(signup)
		const token = String(created.recordToken)
		const stillAnswered = [
			// Copy edited since, or edited by staff.
			row('France', false, 'Share your details with PauseAI France?\nOlder copy.\n[chosen] No'),
			// A chapter renamed or deactivated since.
			row('France', true, wording('join', 'France', 'PauseAI Ancien', 'yes')),
			// The country's case differs.
			row('france', true, wording('join', 'France', 'PauseAI France', 'yes'))
		]
		for (const stored of stillAnswered) {
			getRecord.mockResolvedValueOnce(stored)
			const updated = await submit({ ...update(token), country: 'France', intent: 'Volunteer' })
			expect(updated, JSON.stringify(stored)).toMatchObject({ success: true })
			const fields = writtenFields(updateRecord)
			for (const field of CHAPTER_FIELDS) expect(fields).not.toHaveProperty(field)
		}
		// No chapter list needed to keep one.
		nationalGroups = null
		getRecord.mockResolvedValueOnce(stillAnswered[0])
		expect(await submit({ ...update(token), country: 'France' })).toMatchObject({ success: true })
	})

	it('reads the row once per update, and none on a create', async () => {
		const created = await submit(signup)
		const token = String(created.recordToken)
		expect(getRecord).not.toHaveBeenCalled()
		await submit({ ...update(token), ...signup, resumed: '1' })
		await submit({ ...update(token), country: 'United States' })
		await submit({ ...update(token), country: 'United Kingdom' })
		await submit(update(token))
		expect(getRecord).toHaveBeenCalledTimes(4)
		expect(updateRecord).toHaveBeenCalledTimes(4)
	})

	it("checks an update that posts no country against the row's country", async () => {
		const created = await submit(signup)
		const token = String(created.recordToken)
		// A US row: any posted answer is dropped and both fields cleared.
		getRecord.mockResolvedValueOnce(row('United States', false, ''))
		await submit({ ...update(token), chapter_share: 'yes', chapter_share_wording: WORDING_YES_DE })
		expect(writtenFields(updateRecord)).toMatchObject(CLEARED)
		expect(writtenFields(updateRecord)).not.toHaveProperty('Country')
		// A Germany row: the answer must be Germany's.
		getRecord.mockResolvedValueOnce(row('Germany', false, ''))
		const refused = await submit({
			...update(token),
			chapter_share: 'yes',
			chapter_share_wording: WORDING_UK
		})
		expect(refused.status).toBe(400)
		getRecord.mockResolvedValueOnce(row('Germany', false, ''))
		await submit({ ...update(token), chapter_share: 'yes', chapter_share_wording: WORDING_YES_DE })
		expect(writtenFields(updateRecord)).toMatchObject({
			'GDPR chapter share permission': true,
			'GDPR chapter share wording': WORDING_YES_DE
		})
		expect(updateRecord).toHaveBeenCalledTimes(2)
	})

	it('treats a row it cannot read as gone, or as an outage', async () => {
		const created = await submit(signup)
		getRecord.mockResolvedValueOnce('missing')
		const gone = await submit(update(String(created.recordToken)))
		expect(gone.status).toBe(410)
		getRecord.mockResolvedValueOnce('failed')
		const failed = await submit(update(String(created.recordToken)))
		expect(failed.status).toBe(502)
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it('writes an answer posted on an update that showed the question', async () => {
		const created = await submit(signup)
		await submit({
			...update(String(created.recordToken)),
			country: 'Portugal',
			resumed: '1',
			agree_gdpr: 'on',
			chapter_share: 'yes',
			chapter_share_wording: WORDING_YES_PT
		})
		expect(writtenFields(updateRecord)).toMatchObject({
			'GDPR chapter share permission': true,
			'GDPR chapter share wording': WORDING_YES_PT
		})
	})

	it('stamps the Signup source per form and country, on a create only', async () => {
		const cases: [Record<string, string>, string][] = [
			[signup, 'October 2026 onboarding flow'],
			[{ ...signup, mode: 'browse', intent: 'Act now' }, 'October 2026 onboarding flow'],
			[
				{
					...signup,
					subscribe_form: '1',
					chapter_share_wording: wording('subscribe', 'United Kingdom', 'PauseAI UK', 'no')
				},
				'October 2026 subscribe form'
			],
			[usSignup, 'October 2026 onboarding flow (US)'],
			[{ ...usSignup, mode: 'browse', intent: 'Act now' }, 'October 2026 onboarding flow (US)'],
			[{ ...usSignup, subscribe_form: '1' }, 'October 2026 subscribe form (US)']
		]
		for (const [fields, source] of cases) {
			await submit(fields)
			expect(writtenFields(createRecord)['Signup source']).toBe(source)
		}
		const created = await submit(signup)
		await submit({ ...update(String(created.recordToken)), subscribe_form: '1' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Signup source')
	})

	it('stamps the Form version on every create, and never on an update', async () => {
		// Forms loaded before version 3 shipped post no consent_version.
		const legacyCreates: Record<string, string>[] = [
			signup,
			{ ...signup, mode: 'browse', intent: 'Act now' },
			{
				...signup,
				subscribe_form: '1',
				chapter_share_wording: wording('subscribe', 'United Kingdom', 'PauseAI UK', 'no')
			},
			usSignup,
			{ ...usSignup, subscribe_form: '1' }
		]
		for (const fields of legacyCreates) {
			await submit(fields)
			expect(writtenFields(createRecord)['Form version']).toBe(LEGACY_FORM_VERSION)
		}
		// A version 3 signup ticks at least one box.
		const current = {
			consent_version: CONSENT_VERSION,
			chapter_share_wording: BOX_UK,
			keep_informed: 'on'
		}
		const creates: Record<string, string>[] = [
			{ ...signup, ...current },
			{ ...signup, ...current, mode: 'browse', intent: 'Act now' },
			{ ...signup, ...current, subscribe_form: '1' },
			{ ...usSignup, consent_version: CONSENT_VERSION, keep_informed: 'on' },
			{ ...usSignup, consent_version: CONSENT_VERSION, keep_informed: 'on', subscribe_form: '1' }
		]
		for (const fields of creates) {
			await submit(fields)
			expect(writtenFields(createRecord)['Form version']).toBe(FORM_VERSION)
		}
		// A number, as the Airtable field is: a string would be refused.
		expect(typeof FORM_VERSION).toBe('number')
		const created = await submit(signup)
		await submit({ ...update(String(created.recordToken)), subscribe_form: '1' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Form version')
	})
})

describe('onboarding submit: named email consents (Form version 3)', () => {
	const BOX_UK_YES = wording('box', 'United Kingdom', 'PauseAI UK', 'yes')
	const created = () => writtenFields(createRecord)

	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		nationalGroups = CHAPTERS
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})

	it("records a ticked chapter box as the chapter's consent, with the wording, version and time", async () => {
		const before = Date.now()
		await submit({ ...signup, chapter_share: 'yes', chapter_share_wording: BOX_UK_YES })
		expect(created()).toMatchObject({
			'GDPR chapter share permission': true,
			'GDPR chapter share wording': BOX_UK_YES,
			'Form version': FORM_VERSION,
			'Consent version': `${CONSENT_VERSION}/join`
		})
		expect(BOX_UK_YES).toBe(
			"[ticked] Email me news, events and campaigns from PauseAI UK\nWe'll share the details you give on this form with PauseAI UK, a separate organisation, so they can email you."
		)
		const at = Date.parse(String(created()['Consent recorded at']))
		expect(at).toBeGreaterThanOrEqual(before)
		expect(at).toBeLessThanOrEqual(Date.now())
	})

	it('records which form showed the boxes with the consent version', async () => {
		await submit({ ...signup, consent_shown: '1' })
		expect(created()['Consent version']).toBe(`${CONSENT_VERSION}/join`)
		await submit({
			...signup,
			consent_shown: '1',
			mode: 'browse',
			intent: 'Act now',
			keep_informed: 'on'
		})
		expect(created()['Consent version']).toBe(`${CONSENT_VERSION}/browse`)
		await submit({ ...signup, consent_shown: '1', subscribe_form: '1', keep_informed: 'on' })
		expect(created()['Consent version']).toBe(`${CONSENT_VERSION}/subscribe`)
		// A form loaded before the label change still saves, recording the id it showed.
		const old = await submit({
			...signup,
			consent_shown: '1',
			consent_version: 'join-2026-12-13.1',
			chapter_share: 'yes',
			chapter_share_wording:
				"[ticked] Email me updates from PauseAI UK\nWe'll share your name, email and location with PauseAI UK, a separate organisation, so they can email you."
		})
		expect(old.status).toBeUndefined()
		expect(created()).toMatchObject({
			'Consent version': 'join-2026-12-13.1/join',
			'Form version': FORM_VERSION,
			'GDPR chapter share permission': true
		})
	})

	it('records an unticked box as a No, and infers no consent from any other answer', async () => {
		// Volunteering and the chapter box say nothing about PauseAI Global's email, and
		// PauseAI Global's email says nothing about the chapter's.
		await submit({ ...signup, intent: 'Volunteer' })
		expect(created()).toMatchObject({
			'GDPR chapter share permission': false,
			'GDPR chapter share wording': BOX_UK,
			'Email subscription': false
		})
		await submit({ ...signup, chapter_share: 'yes', chapter_share_wording: BOX_UK_YES })
		expect(created()['Email subscription']).toBe(false)
		await submit({ ...signup, keep_informed: 'on' })
		expect(created()).toMatchObject({
			'Email subscription': true,
			'GDPR chapter share permission': false
		})
	})

	it("refuses version 2's question from a version 3 form, and the box from a form without a version", async () => {
		for (const fields of [
			{ ...signup, chapter_share_wording: WORDING_UK },
			{ ...signup, chapter_share: 'yes', chapter_share_wording: BOX_UK.replace('[not', '[') },
			// The box's wording, but no or an unknown consent version: not a form that shows it.
			{ ...legacySignup, chapter_share_wording: BOX_UK },
			{ ...signup, consent_version: 'join-1999-01-01' },
			// The box marked unticked, posted as a Yes.
			{ ...signup, chapter_share: 'yes' }
		]) {
			const refused = await submit(fields)
			expect(refused.status).toBe(400)
			expect(refused.data?.message).toBe(CHAPTER_ANSWER_MISSING)
		}
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('accepts the note for a country with no named chapter only as a No', async () => {
		const note = wording('box', 'Portugal', null, 'no')
		const portugal = { ...signup, country: 'Portugal', city: 'Lisbon', chapter_share_wording: note }
		expect(await submit(portugal)).toMatchObject({ success: true })
		expect(created()['GDPR chapter share wording']).toBe(note)
		const refused = await submit({ ...portugal, chapter_share: 'yes' })
		expect(refused.status).toBe(400)
	})

	describe('for a country covered by a chapter named after another', () => {
		const EN_ESPANOL: ListedChapter = {
			name: 'Spain',
			countryCodes: ['ES', 'MX'],
			ownLegalEntity: true
		}
		const mexico = (answer: 'yes' | 'no', chapter: string | null) => ({
			...signup,
			country: 'Mexico',
			city: 'Oaxaca',
			chapter_share: answer,
			chapter_share_wording: wording('box', 'Mexico', chapter, answer)
		})
		const volunteer = (country: string, chapter: string | null, separate = true) => ({
			...signup,
			country,
			chapter_share_wording: wording('box', country, chapter, 'no'),
			keep_informed: 'on',
			intent: 'Volunteer',
			intent_wording: intentWording(
				onboardingMessages.en,
				{ volunteer: true, lead: false },
				{ chapter, unknown: false, separate, country }
			)
		})
		// With a box that is always accepted, so only the Volunteer line can be refused.
		const volunteerLineOnly = (country: string, chapter: string) => ({
			...volunteer(country, chapter),
			chapter_share_wording: wording('box', country, null, 'no')
		})

		beforeEach(() => {
			nationalGroups = [...CHAPTERS, EN_ESPANOL]
			newerNationalGroups = null
			getNationalGroups.mockClear()
			createRecord.mockClear()
		})
		afterEach(() => {
			newerNationalGroups = null
			readFailing = false
		})

		it("stores the chapter's box, in its own name, with a Yes or a No", async () => {
			for (const answer of ['yes', 'no'] as const) {
				const posted = mexico(answer, 'PauseAI en Español')
				expect(posted.chapter_share_wording).toContain('from PauseAI en Español\n')
				expect(await submit(posted)).toMatchObject({ success: true })
				expect(created()).toMatchObject({
					Country: 'Mexico',
					'GDPR chapter share permission': answer === 'yes',
					'GDPR chapter share wording': posted.chapter_share_wording
				})
			}
		})

		it("stores the chapter's Volunteer line", async () => {
			const posted = volunteer('Mexico', 'PauseAI en Español')
			expect(posted.intent_wording).toContain('PauseAI en Español')
			expect(await submit(posted)).toMatchObject({ success: true })
			expect(created()['Intent wording']).toBe(posted.intent_wording)
		})

		it("stores the chapter's box on an update of the row", async () => {
			const first = await submit(mexico('no', null))
			getRecord.mockResolvedValue({
				...row('Mexico', false, wording('box', 'Mexico', null, 'no')),
				'Form version': FORM_VERSION
			})
			const { chapter_share, chapter_share_wording } = mexico('yes', 'PauseAI en Español')
			const updated = await submit({
				...update(String(first.recordToken)),
				chapter_share,
				chapter_share_wording
			})
			expect(updated).toMatchObject({ success: true })
			expect(writtenFields(updateRecord)['GDPR chapter share wording']).toBe(chapter_share_wording)
		})

		it('refuses a chapter that does not cover the country, writing nothing', async () => {
			for (const name of [
				'PauseAI UK',
				'Pause IA',
				'PauseAI Deutschland',
				'PauseAI Spain',
				'Evil'
			]) {
				const box = await submit(mexico('yes', name))
				expect(box.status, name).toBe(400)
				expect(box.data?.chapterAnswerMissing, name).toBe(true)
				const line = await submit(volunteerLineOnly('Mexico', name))
				expect(line.status, name).toBe(409)
			}
			// Covered countries only: the same chapter, for a country it doesn't cover.
			const portugal = wording('box', 'Portugal', 'PauseAI en Español', 'yes')
			const refused = await submit({
				...signup,
				country: 'Portugal',
				chapter_share: 'yes',
				chapter_share_wording: portugal
			})
			expect(refused.status).toBe(400)
			const line = await submit(volunteerLineOnly('Portugal', 'PauseAI en Español'))
			expect(line.status).toBe(409)
			// A list from before chapters had country codes.
			nationalGroups = [{ name: 'Spain', countryCodes: [], ownLegalEntity: true }]
			expect((await submit(mexico('yes', 'PauseAI en Español'))).status).toBe(400)
			expect(createRecord).not.toHaveBeenCalled()
		})

		it.each([
			['cannot be read', null, false],
			['is an old copy, as reads fail', CHAPTERS, true]
		])('asks to try again where the list %s, writing nothing', async (_, groups, failing) => {
			nationalGroups = groups
			readFailing = failing
			for (const posted of [
				mexico('yes', 'PauseAI en Español'),
				volunteerLineOnly('Mexico', 'PauseAI en Español')
			]) {
				const refused = await submit(posted)
				expect(refused.status).toBe(502)
				expect(refused.data?.message).toBe(
					'Sorry, we could not save your details. Please try again.'
				)
				expect(refused.data?.chapterAnswerMissing).toBeUndefined()
			}
			expect(createRecord).not.toHaveBeenCalled()
		})

		it('still takes a chapter the last good list has while reads fail, as the form shows it', async () => {
			readFailing = true
			expect(await submit(mexico('yes', 'PauseAI en Español'))).toMatchObject({ success: true })
		})

		it("reads a newer list before refusing, as the form's may be newer than the server's", async () => {
			nationalGroups = CHAPTERS
			newerNationalGroups = [...CHAPTERS, EN_ESPANOL]
			const waitUntil = vi.fn<(promise: Promise<unknown>) => void>()
			const posted = mexico('yes', 'PauseAI en Español')
			expect(await submit(posted, { context: { waitUntil } })).toMatchObject({ success: true })
			// Never one younger than a minute, or every refused post reads the CRM.
			for (const [maxAgeMs = Infinity] of getNationalGroups.mock.calls)
				expect(maxAgeMs).toBeGreaterThanOrEqual(60_000)
			expect(waitUntil).toHaveBeenCalledWith(nationalGroupsWork)
		})

		it('does not read the list for a chapter named after the country, or for none', async () => {
			for (const posted of [
				{ ...signup, chapter_share: 'yes', chapter_share_wording: BOX_UK_YES },
				mexico('no', null),
				volunteer('Mexico', null, false)
			]) {
				expect(await submit(posted)).toMatchObject({ success: true })
			}
			expect(getNationalGroups).not.toHaveBeenCalled()
		})

		it('refuses an overlong wording without reading the list', async () => {
			const refused = await submit({
				...mexico('yes', 'PauseAI en Español'),
				chapter_share_wording: 'x'.repeat(100_000)
			})
			expect(refused.status).toBe(400)
			expect(getNationalGroups).not.toHaveBeenCalled()
		})

		it('does not take the chapter from a form under an earlier consent version', async () => {
			for (const consent_version of ['join-2026-12-13.1', 'join-2026-12-15.2']) {
				const [posted] = possibleWordings(['box'], 'Mexico', 'yes', consent_version, [
					EN_ESPANOL
				]).filter((text) => text.includes('PauseAI en Español'))
				const refused = await submit({
					...mexico('yes', 'PauseAI en Español'),
					consent_version,
					chapter_share_wording: posted
				})
				expect(refused.status, consent_version).toBe(400)
			}
			expect(getNationalGroups).not.toHaveBeenCalled()
			expect(createRecord).not.toHaveBeenCalled()
		})

		it('does not take the chapter from a version 2 form, which found one by its name alone', async () => {
			const refused = await submit({
				...legacySignup,
				country: 'Mexico',
				chapter_share: 'yes',
				chapter_share_wording: wording('join', 'Mexico', 'PauseAI en Español', 'yes')
			})
			expect(refused.status).toBe(400)
			expect(getNationalGroups).not.toHaveBeenCalled()
			expect(createRecord).not.toHaveBeenCalled()
		})
	})

	it('writes the consent time on the signup and a post that showed the box again, not on later steps', async () => {
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK),
			'Form version': FORM_VERSION
		})
		const first = await submit(signup)
		const token = String(first.recordToken)
		// The volunteer step reposts what was given; it shows no consent box.
		await submit({ ...update(token), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Consent recorded at')
		// Back to step 2 and submitted again: the answers were given again.
		await submit({
			...update(token),
			consent_shown: '1',
			country: 'United Kingdom',
			chapter_share: 'yes',
			chapter_share_wording: BOX_UK_YES
		})
		expect(writtenFields(updateRecord)).toMatchObject({
			'Consent version': `${CONSENT_VERSION}/join`,
			'Form version': FORM_VERSION
		})
		// The /subscribe continuation asking the chapter box again marks no consent_shown.
		await submit({
			...update(token),
			country: 'United Kingdom',
			chapter_share: 'yes',
			chapter_share_wording: BOX_UK_YES
		})
		expect(writtenFields(updateRecord)['Consent version']).toBe(`${CONSENT_VERSION}/continuation`)
		expect(writtenFields(updateRecord)).toHaveProperty('Consent recorded at')
		// A resumed signup is the person's signup.
		await submit({ ...update(token), resumed: '1', agree_gdpr: 'on', keep_informed: 'on' })
		expect(writtenFields(updateRecord)).toHaveProperty('Consent recorded at')
	})

	it('asks a version 2 row picked up again for the chapter box, and moves it to version 3', async () => {
		// No Form version and a stored Yes: a row created before version 3.
		getRecord.mockResolvedValue(
			row('United Kingdom', true, wording('join', 'United Kingdom', 'PauseAI UK', 'yes'))
		)
		const first = await submit(signup)
		const resumed = {
			...update(String(first.recordToken)),
			resumed: '1',
			agree_gdpr: 'on',
			keep_informed: 'on',
			country: 'United Kingdom'
		}
		// Its stored chapter Yes meant sharing only: not enough for version 3.
		updateRecord.mockClear()
		const refused = await submit(resumed)
		expect(refused.status).toBe(400)
		expect(refused.data?.message).toBe(CHAPTER_ANSWER_MISSING)
		expect(updateRecord).not.toHaveBeenCalled()
		await submit({ ...resumed, chapter_share: 'yes', chapter_share_wording: BOX_UK_YES })
		expect(writtenFields(updateRecord)).toMatchObject({
			'Form version': FORM_VERSION,
			'Consent version': `${CONSENT_VERSION}/join`,
			'GDPR chapter share permission': true,
			'Email subscription': true
		})
	})

	it('leaves a version 2 row alone on a post that is not the signup', async () => {
		const first = await submit(signup)
		await submit({ ...update(String(first.recordToken)), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Form version')
		expect(writtenFields(updateRecord)).not.toHaveProperty('Consent version')
	})

	it('keeps the launch notice choice on a post that did not show the box', async () => {
		getRecord.mockResolvedValue({
			...row('Portugal', false, wording('box', 'Portugal', null, 'no')),
			'Form version': FORM_VERSION
		})
		const first = await submit(signup)
		// The volunteer step shows no chapter slot.
		await submit({ ...update(String(first.recordToken)), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Chapter launch notice')
	})

	it('records a launch notice only from a post whose chapter answer is the no-chapter note', async () => {
		const unavailable = chapterShareWording(
			chapterQuestion(onboardingMessages.en, 'box', 'Portugal', null, true)!,
			'no'
		)
		await submit({ ...signup, chapter_share_wording: BOX_UK, chapter_launch_notice: 'on' })
		expect(created()['Chapter launch notice']).toBe(false)
		// The list-unavailable note, only from a page loaded before join-2026-12-17.2.
		await submit({
			...signup,
			country: 'Portugal',
			consent_version: 'join-2026-12-15.2',
			chapter_share_wording: unavailable,
			chapter_launch_notice: 'on'
		})
		expect(created()['Chapter launch notice']).toBe(false)
	})

	it("refuses the list-unavailable note from today's form, which holds the signup instead", async () => {
		createRecord.mockClear()
		for (const country of ['Sweden', 'Portugal']) {
			const unavailable = chapterShareWording(
				chapterQuestion(onboardingMessages.en, 'box', country, null, true)!,
				'no'
			)
			const refused = await submit({ ...signup, country, chapter_share_wording: unavailable })
			expect(refused.status, country).toBe(400)
			expect(refused.data?.chapterAnswerMissing, country).toBe(true)
		}
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('keeps the original email evidence when a current signup adds Volunteer after a reload', async () => {
		getRecord.mockResolvedValue({
			...row('United Kingdom', true, BOX_UK_YES),
			'Form version': FORM_VERSION,
			'Email subscription': true,
			'Urgent alerts': true
		})
		const first = await submit({
			...signup,
			chapter_share: 'yes',
			chapter_share_wording: BOX_UK_YES,
			keep_informed: 'on',
			consent_shown: '1',
			urgent_alerts: 'on'
		})
		const shown = intentWording(
			onboardingMessages.en,
			{ volunteer: true, lead: false },
			{ chapter: 'PauseAI UK', unknown: false, separate: true }
		)
		const pickup = {
			...update(String(first.recordToken)),
			resumed: '1',
			intent_only: '1',
			privacy_notice_shown: '1',
			country: 'United Kingdom',
			keep_informed: 'on',
			intent: 'Volunteer',
			intent_wording: shown
		}
		expect((await submit(pickup)).status).toBeUndefined()
		const fields = writtenFields(updateRecord)
		expect(fields).toMatchObject({
			Intent: 'Volunteer',
			'Intent wording': shown,
			'Privacy notice shown': true,
			'Email subscription': true
		})
		for (const key of [
			'Consent version',
			'Consent recorded at',
			'Urgent alerts',
			'Chapter launch notice',
			'GDPR chapter share permission',
			'GDPR chapter share wording'
		])
			expect(fields).not.toHaveProperty(key)
		const withdrawal = await submit({ ...pickup, intent: 'None', intent_wording: '' })
		expect(withdrawal.status).toBeUndefined()
		expect(writtenFields(updateRecord)).toMatchObject({
			Intent: 'None',
			'Intent wording': '',
			'Email subscription': true
		})
		expect(writtenFields(updateRecord)).not.toHaveProperty('Consent recorded at')
		expect((await submit({ ...pickup, country: 'France' })).data?.chapterAnswerMissing).toBe(true)
		getRecord.mockResolvedValue(UK_ROW)
		expect((await submit(pickup)).data?.chapterAnswerMissing).toBe(true)
	})

	it('refuses a resumed version 3 signup without a chapter answer, on either backend', async () => {
		getRecord.mockResolvedValue({ ...UK_ROW, 'Form version': FORM_VERSION })
		const first = await submit(signup)
		const resumed = {
			...update(String(first.recordToken)),
			resumed: '1',
			agree_gdpr: 'on',
			keep_informed: 'on',
			consent_shown: '1',
			country: 'United Kingdom'
		}
		const refused = await submit(resumed)
		expect(refused.status).toBe(400)
		expect(refused.data).toMatchObject({ chapterAnswerMissing: true })
		env.SIGNUP_BACKEND = 'civicrm'
		submitSignup.mockReset().mockResolvedValue('saved')
		const created2 = await submit(signup)
		submitSignup.mockClear()
		const crm = await submit({
			...resumed,
			record_id: String(created2.recordId),
			record_token: String(created2.recordToken)
		})
		expect(crm.status).toBe(400)
		expect(submitSignup).not.toHaveBeenCalled()
	})

	it('keeps a stored No CiviCRM keeps over a fresh tick, on an Airtable row too', async () => {
		// A version 2 No (UK_ROW), picked up again and ticked: refused before any write,
		// as CiviCRM would (chapter_answer_held), not confirmed to the person.
		const first = await submit(signup)
		const resumed = {
			...update(String(first.recordToken)),
			resumed: '1',
			agree_gdpr: 'on',
			consent_shown: '1',
			country: 'United Kingdom',
			chapter_share: 'yes',
			chapter_share_wording: BOX_UK_YES
		}
		updateRecord.mockClear()
		const held = await submit(resumed)
		expect(held.status).toBe(409)
		expect(held.data?.chapterAnswerHeld).toBe(true)
		expect(updateRecord).not.toHaveBeenCalled()
		// Submitted with the box unticked: the rest is saved, the held answer and its
		// wording left as they are, so a later tick is still held, as in CiviCRM.
		const unticked = await submit({
			...resumed,
			keep_informed: 'on',
			chapter_share: 'no',
			chapter_share_wording: BOX_UK
		})
		expect(unticked.status).toBeUndefined()
		expect(writtenFields(updateRecord)).toMatchObject({ 'Email subscription': true })
		expect(writtenFields(updateRecord)).not.toHaveProperty('GDPR chapter share wording')
		expect(writtenFields(updateRecord)).not.toHaveProperty('GDPR chapter share permission')
		// An objection keeps its ticked wording with the flag off: held too.
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK_YES),
			'Form version': FORM_VERSION
		})
		expect((await submit(resumed)).data?.chapterAnswerHeld).toBe(true)
		// The version 3 box left unticked is replaced by a tick.
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK),
			'Form version': FORM_VERSION
		})
		await submit(resumed)
		expect(writtenFields(updateRecord)['GDPR chapter share permission']).toBe(true)
		// A note that no box was shown (the list couldn't be read) isn't an answer to keep.
		getRecord.mockResolvedValue({
			...row(
				'United Kingdom',
				false,
				onboardingMessages.en.onboarding_chapter_box_unavailable('United Kingdom')
			),
			'Form version': FORM_VERSION
		})
		updateRecord.mockClear()
		await submit(resumed)
		expect(writtenFields(updateRecord)['GDPR chapter share permission']).toBe(true)
		// A No for another country is another chapter's.
		getRecord.mockResolvedValue({
			...row('France', false, WORDING_UK),
			'Form version': FORM_VERSION
		})
		updateRecord.mockClear()
		await submit(resumed)
		expect(writtenFields(updateRecord)['GDPR chapter share permission']).toBe(true)
	})

	it('refuses a form loaded before version 3 on a row that follows version 3', async () => {
		getRecord.mockResolvedValue({ ...UK_ROW, 'Form version': FORM_VERSION })
		const first = await submit(signup)
		updateRecord.mockClear()
		const refused = await submit({
			...legacyUpdate(String(first.recordToken)),
			country: 'United Kingdom',
			chapter_share: 'yes',
			chapter_share_wording: wording('join', 'United Kingdom', 'PauseAI UK', 'yes')
		})
		expect(refused.status).toBe(409)
		expect(refused.data?.formOutdated).toBe(true)
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it('stamps a post from step 2 that changes PauseAI Global email with no chapter answer', async () => {
		getRecord.mockResolvedValue({
			Email: 'grace@example.org',
			Country: 'United States',
			'Form version': FORM_VERSION
		})
		const us = { ...usSignup, consent_version: CONSENT_VERSION, consent_shown: '1' }
		const first = await submit({ ...us, newsletter: 'on' })
		// Back to step 2, Global ticked, submitted again.
		await submit({
			...us,
			record_id: 'recAda',
			record_token: String(first.recordToken),
			keep_informed: 'on'
		})
		expect(writtenFields(updateRecord)).toMatchObject({
			'Email subscription': true,
			'Consent version': `${CONSENT_VERSION}/join`
		})
		expect(writtenFields(updateRecord)).toHaveProperty('Consent recorded at')
	})

	it('refuses a Volunteer or Lead request from the US, where People for a Pause organises it', async () => {
		const us = { ...usSignup, consent_version: CONSENT_VERSION, consent_shown: '1' }
		for (const intent of ['Volunteer', 'Lead']) {
			createRecord.mockClear()
			const refused = await submit({ ...us, intent, keep_informed: 'on' })
			expect(refused.status).toBe(400)
			expect(refused.data?.usVolunteering).toBe(true)
			expect(createRecord).not.toHaveBeenCalled()
		}
		// Global's email is fine.
		const created = await submit({ ...us, keep_informed: 'on' })
		expect(created).toMatchObject({ success: true })
		// An update that leaves the country out is judged by the row's.
		getRecord.mockResolvedValue({ Email: 'grace@example.org', Country: 'United States' })
		updateRecord.mockClear()
		const update = await submit({
			email: 'grace@example.org',
			record_id: String(created.recordId),
			record_token: String(created.recordToken),
			intent: 'Volunteer',
			consent_version: CONSENT_VERSION
		})
		expect(update.data?.usVolunteering).toBe(true)
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it("lets an older form's browse post and stub mode through", async () => {
		// A form loaded before version 3 (no consent_version) means what version 2 meant.
		getRecord.mockResolvedValue(UK_ROW)
		const created = await submit({ ...legacySignup })
		updateRecord.mockClear()
		const old = await submit({
			...legacyUpdate(String(created.recordToken)),
			mode: 'browse',
			keep_informed: 'on',
			country: 'United Kingdom'
		})
		expect(old).toMatchObject({ success: true })
		// Stub mode reads no row, so it can't judge the version: let through.
		env.ONBOARDING_LIVE = ''
		const stub = await submit({
			...update(String(created.recordToken)),
			mode: 'browse',
			keep_informed: 'on',
			agree_gdpr: 'on',
			consent_shown: '1',
			country: 'United Kingdom'
		})
		expect(stub).toMatchObject({ success: true })
	})

	it('takes only the email choice from the browse card on a signup that exists', async () => {
		// A version 2 row with a Volunteer request and a chapter No.
		getRecord.mockResolvedValue({ ...UK_ROW, Intent: 'Volunteer' })
		const created = await submit({ ...signup, intent: 'Volunteer' })
		updateRecord.mockClear()
		const browse = {
			...update(String(created.recordToken)),
			mode: 'browse',
			intent: 'Act now',
			keep_informed: 'on',
			agree_gdpr: 'on',
			resumed: '1',
			consent_shown: '1',
			country: 'United Kingdom',
			chapter_share: 'yes',
			chapter_share_wording: BOX_UK_YES
		}
		const result = await submit(browse)
		// On a version 2 row the email choice would also mean chapter mail: nothing is
		// saved, and the person is told so rather than shown a success.
		expect(result.status).toBe(409)
		expect(result.data?.emailChoiceNotSaved).toBe(true)
		expect(updateRecord).not.toHaveBeenCalled()
		// On a version 3 row the email choice is stamped, still without a Form version.
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK),
			'Form version': FORM_VERSION
		})
		expect(await submit(browse)).toMatchObject({ success: true })
		const written = writtenFields(updateRecord)
		expect(written['Email subscription']).toBe(true)
		// Intent, the chapter answer, the launch notice and the country are left as they
		// are, and no Form version is sent.
		for (const field of [
			'Intent',
			'GDPR chapter share permission',
			'GDPR chapter share wording',
			'Chapter launch notice',
			'Form version',
			'Country'
		]) {
			expect(written, field).not.toHaveProperty(field)
		}
		expect(writtenFields(updateRecord)['Consent version']).toBe(`${CONSENT_VERSION}/browse`)
		expect(writtenFields(updateRecord)).not.toHaveProperty('Form version')
		expect(writtenFields(updateRecord)).not.toHaveProperty('Intent')
		// A create resent after an unconfirmed save is still a create, written whole.
		updateRecord.mockClear()
		await submit({ ...browse, create_retry: '1' })
		expect(writtenFields(updateRecord)).toMatchObject({
			Intent: 'Act now',
			Country: 'United Kingdom'
		})
	})

	it('stores what a Volunteer or Lead tick agreed to as Intent wording, only a line the form shows', async () => {
		const uk = { chapter: 'PauseAI UK', unknown: false, separate: true }
		const shown = intentWording(onboardingMessages.en, { volunteer: true, lead: false }, uk)
		const first = await submit({
			...signupNothingTicked,
			intent: 'Volunteer',
			intent_wording: shown
		})
		expect(first.status).toBeUndefined()
		expect(created()['Intent wording']).toBe(shown)
		// The same in another language.
		const fr = intentWording(onboardingMessages.fr, { volunteer: true, lead: true }, uk)
		await submit({ ...signupNothingTicked, intent: 'Lead', intent_wording: fr })
		expect(created()['Intent wording']).toBe(fr)
		// A line no form shows, one for an option not chosen, or one from an older form's
		// id is refused as outdated.
		createRecord.mockClear()
		for (const bad of [
			{ intent: 'Volunteer', intent_wording: '[chosen] I want to volunteer\nAnything at all.' },
			{ intent: 'Lead', intent_wording: shown },
			{ intent: 'Volunteer', intent_wording: fr }
		]) {
			const refused = await submit({ ...signupNothingTicked, ...bad })
			expect(refused.status).toBe(409)
			expect(refused.data?.formOutdated).toBe(true)
		}
		const old = await submit({
			...signupNothingTicked,
			intent: 'Volunteer',
			intent_wording: shown,
			consent_version: 'join-2026-12-15.2',
			chapter_share_wording: BOX_UK_15
		})
		expect(old.data?.formOutdated).toBe(true)
		expect(createRecord).not.toHaveBeenCalled()
		// Without Volunteer or Lead, or without a posted line, nothing is stored.
		await submit({ ...signup, intent_wording: shown })
		expect(created()).not.toHaveProperty('Intent wording')
		await submit({ ...signupNothingTicked, intent: 'Volunteer' })
		expect(created()).not.toHaveProperty('Intent wording')
	})

	it("stores the chapter's own-site box with no line, and a Stichting chapter's Volunteer line", async () => {
		const msgs = onboardingMessages.en
		// pauseai.uk's own embed: no line under the box; Volunteer names PauseAI UK.
		const box = chapterQuestion(msgs, 'box', 'United Kingdom', 'PauseAI UK', false, true, true)!
		const boxYes = chapterShareWording(box, 'yes')
		expect(boxYes).toBe('[ticked] Email me news, events and campaigns from PauseAI UK')
		const ukLine = intentWording(
			msgs,
			{ volunteer: true, lead: false },
			{
				chapter: 'PauseAI UK',
				unknown: false,
				separate: true,
				country: 'United Kingdom',
				embedded: true
			}
		)
		await submit({
			...signupNothingTicked,
			consent_shown: '1',
			intent: 'Volunteer',
			chapter_share: 'yes',
			chapter_share_wording: boxYes,
			intent_wording: ukLine
		})
		expect(created()).toMatchObject({
			'GDPR chapter share permission': true,
			'GDPR chapter share wording': boxYes,
			'Intent wording':
				'[chosen] I want to volunteer\nPauseAI UK will contact you about volunteering.'
		})
		// A chapter part of Stichting PauseAI: PauseAI Global's members in the country.
		const nlBox = chapterQuestion(msgs, 'box', 'Netherlands', 'PauseAI Netherlands', false, false)!
		const nlLine = intentWording(
			msgs,
			{ volunteer: true, lead: false },
			{ chapter: 'PauseAI Netherlands', unknown: false, separate: false, country: 'Netherlands' }
		)
		await submit({
			...signupNothingTicked,
			country: 'Netherlands',
			consent_shown: '1',
			intent: 'Volunteer',
			chapter_share: 'no',
			chapter_share_wording: chapterShareWording(nlBox, 'no'),
			intent_wording: nlLine
		})
		expect(created()['Intent wording']).toBe(
			"[chosen] I want to volunteer\nPauseAI Global's volunteer organisers in the Netherlands will get the details you give on this form and contact you about volunteering."
		)
	})

	it('clears Intent wording when the options are shown unticked, and stamps it on the continuation', async () => {
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK),
			'Form version': FORM_VERSION
		})
		const uk = { chapter: 'PauseAI UK', unknown: false, separate: true }
		const shown = intentWording(onboardingMessages.en, { volunteer: true, lead: false }, uk)
		const first = await submit(signup)
		const token = String(first.recordToken)
		// Back to step 2, Volunteer unticked: the earlier consent goes.
		await submit({
			...update(token),
			intent: 'None',
			consent_shown: '1',
			newsletter: 'on',
			country: 'United Kingdom',
			chapter_share: 'no',
			chapter_share_wording: BOX_UK
		})
		expect(writtenFields(updateRecord)['Intent wording']).toBe('')
		// The /subscribe continuation ticking Volunteer: its wording, stamped with today's
		// version and time.
		await submit({
			...update(token),
			intent: 'Volunteer',
			country: 'United Kingdom',
			intent_wording: shown
		})
		expect(writtenFields(updateRecord)).toMatchObject({
			'Intent wording': shown,
			'Consent version': `${CONSENT_VERSION}/continuation`
		})
		expect(writtenFields(updateRecord)).toHaveProperty('Consent recorded at')
		// The volunteer step's repost leaves both alone.
		await submit({ ...update(token), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Intent wording')
		expect(writtenFields(updateRecord)).not.toHaveProperty('Consent recorded at')
	})

	it('records that step 2 showed the privacy notice, not that it was agreed (Harry, 17 Dec)', async () => {
		const without = (fields: Record<string, string>, name: string) =>
			Object.fromEntries(Object.entries(fields).filter(([key]) => key !== name))
		const noAgreement = without(signup, 'agree_gdpr')
		// Step 2 of today's form: the notice shown, no agreement claimed.
		await submit({ ...noAgreement, consent_shown: '1', privacy_notice_shown: '1' })
		expect(created()['Privacy notice shown']).toBe(true)
		expect(created()).not.toHaveProperty('Data privacy policy agreed')
		// The browse card's checkbox and /subscribe ask for agreement: still recorded so.
		await submit({ ...signup, consent_shown: '1' })
		expect(created()['Data privacy policy agreed']).toBe(true)
		expect(created()).not.toHaveProperty('Privacy notice shown')
		// Neither: refused. And the notice alone from an older page isn't enough.
		createRecord.mockClear()
		// Today's step 2 without the marker: a page out of step, asked to reload.
		const neither = await submit({ ...noAgreement, consent_shown: '1' })
		expect(neither.status).toBe(409)
		expect(neither.data?.formOutdated).toBe(true)
		// The notice from an older consent version isn't enough either.
		const older = await submit({
			...noAgreement,
			consent_version: 'join-2026-12-15.2',
			chapter_share_wording: BOX_UK_15,
			privacy_notice_shown: '1'
		})
		expect(older.status).toBe(400)
		const legacyNoAgreement = without(noAgreement, 'consent_version')
		const legacy = await submit({ ...legacyNoAgreement, privacy_notice_shown: '1' })
		expect(legacy.status).toBe(400)
		expect(createRecord).not.toHaveBeenCalled()
		// Step 2 again after Back (an update), and a resumed signup: the notice, accepted.
		await submit({
			...update('tok'),
			consent_shown: '1',
			privacy_notice_shown: '1',
			country: 'United Kingdom',
			chapter_share: 'no',
			chapter_share_wording: BOX_UK
		})
		expect(writtenFields(updateRecord)['Privacy notice shown']).toBe(true)
		expect(writtenFields(updateRecord)).not.toHaveProperty('Data privacy policy agreed')
		const resumed = await submit({
			...noAgreement,
			record_id: 'recAda',
			record_token: 'tok',
			resumed: '1',
			consent_shown: '1',
			privacy_notice_shown: '1'
		})
		expect(resumed.status).toBeUndefined()
		expect(writtenFields(updateRecord)['Privacy notice shown']).toBe(true)
		// A later step of today's form (the volunteer step) sends neither.
		await submit({ ...update('tok'), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Data privacy policy agreed')
		expect(writtenFields(updateRecord)).not.toHaveProperty('Privacy notice shown')
	})

	it("records PauseAI Global's urgent alerts as their own opt-in, from the forms that show the box", async () => {
		// Ticked: its own field, true; and it counts as a box ticked.
		await submit({ ...signupNothingTicked, consent_shown: '1', urgent_alerts: 'on' })
		expect(created()).toMatchObject({ 'Urgent alerts': true, 'Email subscription': false })
		// Not ticked on a form that shows it: false, never inferred from another box.
		await submit({ ...signupNothingTicked, consent_shown: '1', keep_informed: 'on' })
		expect(created()).toMatchObject({ 'Urgent alerts': false, 'Email subscription': true })
		// It counts toward 'at least one box' only from a post that shows it (and stores it).
		createRecord.mockClear()
		const unmarked = await submit({ ...signupNothingTicked, urgent_alerts: 'on' })
		expect(unmarked.status).toBe(400)
		expect(createRecord).not.toHaveBeenCalled()
		// A post that doesn't show the box (the /subscribe continuation) leaves it alone.
		getRecord.mockResolvedValue({
			...row('United Kingdom', false, BOX_UK),
			'Form version': FORM_VERSION
		})
		const first = await submit({ ...signupNothingTicked, consent_shown: '1', urgent_alerts: 'on' })
		updateRecord.mockClear()
		await submit({ ...update(String(first.recordToken)), intent: 'Volunteer' })
		expect(writtenFields(updateRecord)).not.toHaveProperty('Urgent alerts')
	})

	it('refuses a step 2 signup with no box ticked', async () => {
		const refused = await submit({ ...signupNothingTicked, consent_shown: '1' })
		expect(refused.status).toBe(400)
		expect(refused.data?.message).toBe('Please tick at least one box.')
		// A post that leaves out consent_shown is refused the same: it can't skip the check.
		createRecord.mockClear()
		const unmarked = await submit(signupNothingTicked)
		expect(unmarked.status).toBe(400)
		expect(createRecord).not.toHaveBeenCalled()
		for (const ticked of <Record<string, string>[]>[
			{ keep_informed: 'on' },
			{ urgent_alerts: 'on' },
			{ newsletter: 'on' },
			{ intent: 'Volunteer' },
			{ chapter_share: 'yes', chapter_share_wording: BOX_UK_YES }
		]) {
			expect(await submit({ ...signupNothingTicked, consent_shown: '1', ...ticked })).toMatchObject(
				{
					success: true
				}
			)
		}
	})

	it("accepts the local-chapter line for a chapter that isn't its own legal entity", async () => {
		const local = chapterShareWording(
			chapterQuestion(
				onboardingMessages.en,
				'box',
				'Netherlands',
				'PauseAI Netherlands',
				false,
				false
			)!,
			'yes'
		)
		expect(local).not.toContain('separate organisation')
		await submit({
			...signup,
			country: 'Netherlands',
			city: 'Amsterdam',
			chapter_share: 'yes',
			chapter_share_wording: local
		})
		expect(created()['GDPR chapter share wording']).toBe(local)
	})

	it('writes no consent version for a form loaded before version 3', async () => {
		await submit(legacySignup)
		expect(created()).not.toHaveProperty('Consent version')
		expect(created()).not.toHaveProperty('Consent recorded at')
		expect(created()['Form version']).toBe(LEGACY_FORM_VERSION)
	})

	it('records the launch notice box as its own field, and never infers it', async () => {
		const portugal = {
			...signup,
			country: 'Portugal',
			city: 'Lisbon',
			chapter_share_wording: wording('box', 'Portugal', null, 'no')
		}
		await submit({ ...portugal, chapter_launch_notice: 'on' })
		expect(created()).toMatchObject({
			'Chapter launch notice': true,
			'GDPR chapter share permission': false,
			'Email subscription': false
		})
		await submit({ ...portugal, keep_informed: 'on' })
		expect(created()['Chapter launch notice']).toBe(false)
		// A form loaded before version 3 never showed it.
		await submit(legacySignup)
		expect(created()).not.toHaveProperty('Chapter launch notice')
	})

	it('records the consent for a US signup, which has no chapter box', async () => {
		await submit({
			...usSignup,
			consent_version: CONSENT_VERSION,
			consent_shown: '1',
			keep_informed: 'on'
		})
		expect(created()).toMatchObject({
			'Email subscription': true,
			'GDPR chapter share permission': false,
			'GDPR chapter share wording': '',
			'Consent version': `${CONSENT_VERSION}/join`,
			'Form version': FORM_VERSION
		})
	})
})

describe('onboarding submit: signup emails sent by', () => {
	const SENT_BY = 'Signup emails sent by'
	const subscribeSignup = {
		...signup,
		subscribe_form: '1',
		chapter_share_wording: wording('subscribe', 'United Kingdom', 'PauseAI UK', 'no')
	}
	const creates: Record<string, string>[] = [
		signup,
		{ ...signup, mode: 'browse', intent: 'Act now' },
		subscribeSignup,
		usSignup,
		{ ...usSignup, subscribe_form: '1' }
	]

	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		nationalGroups = CHAPTERS
		reportError.mockClear()
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})

	// The updates a row can receive after its create: a plain update (as the
	// volunteer step), the /subscribe continuation, and a resumed signup.
	async function updateAll(token: string) {
		await submit(update(token))
		expect(writtenFields(updateRecord)).not.toHaveProperty(SENT_BY)
		await submit({ ...update(token), subscribe_form: '1' })
		expect(writtenFields(updateRecord)).not.toHaveProperty(SENT_BY)
		await submit({ ...signup, ...update(token), resumed: '1' })
		expect(writtenFields(updateRecord)).not.toHaveProperty(SENT_BY)
		expect(updateRecord).toHaveBeenCalledTimes(3)
	}

	it('marks every create as sent by CiviCRM, and no update', async () => {
		for (const fields of creates) {
			await submit(fields)
			expect(writtenFields(createRecord)[SENT_BY]).toBe('CiviCRM')
		}
		const created = await submit(subscribeSignup)
		await updateAll(String(created.recordToken))
	})

	it('records the field in a stub submission', async () => {
		delete env.ONBOARDING_LIVE
		const created = await submit(signup)
		expect(createRecord).not.toHaveBeenCalled()
		expect(created.submission).toMatchObject({ fields: { [SENT_BY]: 'CiviCRM' } })
		const updated = await submit(update(String(created.recordToken)))
		expect((updated.submission as { fields: object }).fields).not.toHaveProperty(SENT_BY)
	})
})

describe('onboarding submit: CRM intake', () => {
	const crmFetch = vi.fn<typeof fetch>()
	const waitUntil = vi.fn<(promise: Promise<unknown>) => void>()
	const platform = { context: { waitUntil } }
	// What each queued CRM call posted, once every one has settled.
	const crmCalls = async () => {
		await Promise.all(waitUntil.mock.calls.map(([promise]) => promise))
		return crmFetch.mock.calls.map(
			([, init]) => JSON.parse((init!.body as URLSearchParams).get('params')!) as unknown
		)
	}
	const crmAnswers = (body: unknown, status = 200) =>
		crmFetch.mockImplementation(() =>
			Promise.resolve(new Response(JSON.stringify(body), { status }))
		)

	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		env.ONBOARDING_CONTINUATION_ENFORCE = 'true'
		env.CRM_INTAKE_ENABLED = 'true'
		env.CRM_URL = 'https://crm.example.org'
		env.CRM_KEY = 'test-key'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		nationalGroups = CHAPTERS
		reportError.mockClear()
		waitUntil.mockReset()
		crmAnswers({ values: [{ status: 'ok', contact_id: 1 }] })
		vi.stubGlobal('fetch', crmFetch)
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})
	afterEach(() => vi.unstubAllGlobals())

	it("sends an urgent-alerts No to the CRM as false, though Airtable's answer leaves it out", async () => {
		// Airtable leaves unticked checkboxes out of the record it answers with.
		createRecord.mockImplementationOnce((_base, _table, fields) => {
			const rest = { ...(fields as Written['fields']) }
			delete rest['Urgent alerts']
			return Promise.resolve(written('recAda', rest))
		})
		await submit({ ...signupNothingTicked, consent_shown: '1', keep_informed: 'on' }, platform)
		const [call] = (await crmCalls()) as { record: Written }[]
		expect(call.record.fields['Urgent alerts']).toBe(false)
	})

	it('sends the written record on a create without a token, and the posted token on each update', async () => {
		// Global's email rather than the Substack, whose subscription runs after the response too.
		const created = await submit({ ...signupNothingTicked, keep_informed: 'on' }, platform)
		const token = String(created.recordToken)
		await submit(update(token), platform)
		await submit({ ...update(token), intent: 'Volunteer' }, platform)

		expect(waitUntil).toHaveBeenCalledTimes(3)
		const calls = await crmCalls()
		const result = (mock: typeof createRecord | typeof updateRecord, call: number) =>
			mock.mock.results[call].value as Promise<Written>
		const [create, update1, update2] = await Promise.all([
			result(createRecord, 0),
			result(updateRecord, 0),
			result(updateRecord, 1)
		])
		expect(calls).toEqual([
			{ record: create, token: '' },
			{ record: update1, token },
			{ record: update2, token }
		])
		// The whole row Airtable answered with, not only the fields the post wrote.
		expect(calls[1]).toMatchObject({
			record: { id: 'recAda', fields: { Email: 'ada@example.org' } }
		})
	})

	it('sends the /subscribe create and its continuation', async () => {
		const created = await submit(
			{
				...signup,
				subscribe_form: '1',
				intent: 'Keep informed'
			},
			platform
		)
		expect(created).toMatchObject({ success: true })
		await submit({ ...update(String(created.recordToken)), subscribe_form: '1' }, platform)
		expect((await crmCalls()).map((call) => (call as { token: string }).token)).toEqual([
			'',
			created.recordToken
		])
	})

	it('makes no call while the flag is off, in stub mode, or when Airtable failed', async () => {
		delete env.CRM_INTAKE_ENABLED
		await submit(signup, platform)

		env.CRM_INTAKE_ENABLED = 'true'
		delete env.ONBOARDING_LIVE
		await submit(signup, platform)

		env.ONBOARDING_LIVE = 'true'
		vi.spyOn(console, 'error').mockImplementation(() => {})
		createRecord.mockResolvedValueOnce(undefined)
		expect(await submit(signup, platform)).toMatchObject({ status: 502 })
		updateRecord.mockResolvedValueOnce('failed')
		const token = String((await submit(signup)).recordToken)
		crmFetch.mockClear()
		waitUntil.mockClear()
		expect(await submit(update(token), platform)).toMatchObject({ status: 502 })

		expect(waitUntil).not.toHaveBeenCalled()
		expect(crmFetch).not.toHaveBeenCalled()
	})

	it('answers the signup the same whatever the CRM does, without waiting for it', async () => {
		const strip = (result: Result) => ({ ...result, recordToken: typeof result.recordToken })
		delete env.CRM_INTAKE_ENABLED
		const expected = strip(await submit(signup, platform))
		env.CRM_INTAKE_ENABLED = 'true'

		const outcomes: (() => void)[] = [
			() => crmAnswers({ values: [{ status: 'refused', reason: 'token_required' }] }),
			() => crmAnswers({ error_code: 0, error_message: 'Sorry', status: 500 }, 500),
			() => crmFetch.mockImplementation(() => Promise.reject(new TypeError('fetch failed'))),
			// Never answers: the action must not wait for it.
			() => crmFetch.mockImplementation(() => new Promise(() => {}))
		]
		for (const outcome of outcomes) {
			outcome()
			expect(strip(await submit(signup, platform))).toEqual(expected)
		}
		expect(reportError).not.toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ check: 'onboarding-continuation' })
		)
	})
})

describe('onboarding submit: verified address', () => {
	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		mockWrites()
		getRecord.mockReset().mockResolvedValue({ ...UK_ROW, 'Verified email': true })
		nationalGroups = CHAPTERS
		reportError.mockClear()
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})

	const writtenFields = () => updateRecord.mock.lastCall?.[3] as Record<string, unknown>

	it('unticks Verified email in the same write when an update changes the address', async () => {
		const token = String((await submit(signup)).recordToken)
		await submit({ ...update(token), email: 'grace@example.org' })
		expect(updateRecord).toHaveBeenCalledOnce()
		expect(writtenFields()).toMatchObject({ Email: 'grace@example.org', 'Verified email': false })
	})

	it('leaves it alone when the address only differs in case or padding', async () => {
		const token = String((await submit(signup)).recordToken)
		await submit({ ...update(token), email: ' ADA@Example.org ' })
		expect(writtenFields()).not.toHaveProperty('Verified email')
	})

	it('never writes it on a create', async () => {
		await submit(signup)
		expect(createRecord.mock.lastCall?.[2]).not.toHaveProperty('Verified email')
	})

	it('refuses the update rather than guess when the row cannot be read', async () => {
		const token = String((await submit(signup)).recordToken)
		getRecord.mockResolvedValueOnce('failed')
		const result = await submit({ ...update(token), email: 'grace@example.org' })
		expect(result).toMatchObject({ status: 502 })
		expect(updateRecord).not.toHaveBeenCalled()
	})
})

describe('onboarding submit: signups in CiviCRM alone (SIGNUP_BACKEND)', () => {
	const SIGNUP_KEY = /^mem[A-Za-z0-9]{22}$/
	const NOT_SAVED = "We couldn't confirm your signup was saved. Please try again."
	const sent = (call = 0) => {
		const [record, token, deadline] = submitSignup.mock.calls[call] as [
			{ id: string; createdTime: string; fields: Record<string, unknown> },
			string,
			number
		]
		return { record, token, deadline }
	}

	beforeEach(() => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_LIVE = 'true'
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		env.SIGNUP_BACKEND = 'civicrm'
		mockWrites()
		getRecord.mockReset().mockResolvedValue(UK_ROW)
		submitSignup.mockReset().mockResolvedValue('saved')
		subscribeToSubstackNewsletter.mockReset()
		nationalGroups = CHAPTERS
		reportError.mockClear()
		vi.spyOn(console, 'warn').mockImplementation(() => {})
	})

	it('mints a key and its token on a create, awaits CiviCRM, and writes nothing to Airtable', async () => {
		const result = await submit(signup)
		expect(result).toMatchObject({ success: true })
		expect(result.recordId).toMatch(SIGNUP_KEY)
		expect(result.recordToken).toMatch(/^v1\./)
		const { record, token, deadline } = sent()
		expect(record.id).toBe(result.recordId)
		expect(token).toBe(result.recordToken)
		expect(deadline - Date.now()).toBeLessThanOrEqual(25_000)
		expect(record.fields).toMatchObject({
			Email: 'ada@example.org',
			'Form version': FORM_VERSION,
			'Signup emails sent by': 'CiviCRM',
			'GDPR chapter share permission': false,
			'GDPR chapter share wording': BOX_UK,
			'Consent version': `${CONSENT_VERSION}/join`
		})
		expect(createRecord).not.toHaveBeenCalled()
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it.each([undefined, '', 'airtable', 'CiviCRM'])(
		'creates the signup in Airtable alone with SIGNUP_BACKEND=%s',
		async (backend) => {
			env.SIGNUP_BACKEND = backend
			const result = await submit(signup)
			expect(result).toMatchObject({ success: true, recordId: 'recAda' })
			expect(createRecord).toHaveBeenCalledOnce()
			expect(submitSignup).not.toHaveBeenCalled()
		}
	)

	it('mints a new key for every create', async () => {
		const first = await submit(signup)
		const second = await submit(signup)
		expect(first.recordId).not.toBe(second.recordId)
	})

	it('sends a continuation with its own key and token, the create-only fields, and reads no row', async () => {
		const created = await submit(signup)
		submitSignup.mockClear()
		env.SIGNUP_BACKEND = ''
		const updated = await submit({
			...update(String(created.recordToken)),
			record_id: String(created.recordId)
		})
		expect(updated).toMatchObject({ success: true, recordId: created.recordId })
		expect(updated.recordToken).toMatch(/^v1\./)
		const { record, token } = sent()
		expect(record.id).toBe(created.recordId)
		expect(token).toBe(created.recordToken)
		expect(record.fields).toMatchObject({ 'Form version': FORM_VERSION, Intent: 'Act now' })
		// No answer posted: CiviCRM decides against the stored one.
		expect(record.fields).not.toHaveProperty('GDPR chapter share permission')
		expect(getRecord).not.toHaveBeenCalled()
		expect(updateRecord).not.toHaveBeenCalled()
	})

	it("takes the browse card's email choice on a signup key only when the form saved it under version 3", async () => {
		const created = await submit(signup)
		submitSignup.mockClear()
		const browse = {
			...update(String(created.recordToken)),
			record_id: String(created.recordId),
			mode: 'browse',
			keep_informed: 'on',
			agree_gdpr: 'on',
			consent_shown: '1',
			country: 'United Kingdom'
		}
		// Not known to be version 3: nothing is sent, and the person is told.
		const refused = await submit(browse)
		expect(refused.status).toBe(409)
		expect(refused.data?.emailChoiceNotSaved).toBe(true)
		expect(submitSignup).not.toHaveBeenCalled()
		// A page from before version 3 still says Form version 2, so CiviCRM can refuse it
		// (form_outdated) for a version 3 contact.
		submitSignup.mockClear()
		await submit(
			Object.fromEntries(Object.entries(browse).filter(([name]) => name !== 'consent_version'))
		)
		expect(sent().record.fields['Form version']).toBe(LEGACY_FORM_VERSION)
		submitSignup.mockClear()
		// Saved under version 3 by the form: sent, without Intent, country or Form version.
		const sentOk = await submit({ ...browse, held_v3: '1' })
		expect(sentOk).toMatchObject({ success: true })
		const { record } = sent()
		expect(record.fields['Email subscription']).toBe(true)
		for (const field of ['Intent', 'Country', 'Form version']) {
			expect(record.fields, field).not.toHaveProperty(field)
		}
	})

	it('refuses a signup key continuation without a valid token, whatever the enforce switch says', async () => {
		const key = 'memAbCdEfGhIjKlMnOpQrStUv'
		for (const token of [undefined, 'v1.9999999999.' + 'A'.repeat(43)]) {
			const result = await submit({ ...update(token), record_id: key })
			expect(result.status).toBe(410)
			expect(result.data?.message).toBe(SESSION_EXPIRED)
		}
		expect(submitSignup).not.toHaveBeenCalled()
	})

	it('keeps a record id continuation on Airtable with the flag on', async () => {
		const created = await submit({ ...signup })
		expect(created.recordId).toMatch(SIGNUP_KEY)
		submitSignup.mockClear()
		env.SIGNUP_BACKEND = 'airtable'
		const fromAirtable = await submit(signup)
		expect(fromAirtable.recordId).toBe('recAda')
		env.SIGNUP_BACKEND = 'civicrm'
		const updated = await submit(update(String(fromAirtable.recordToken)))
		expect(updated).toMatchObject({ success: true, recordId: 'recAda' })
		expect(updateRecord).toHaveBeenCalledOnce()
		expect(submitSignup).not.toHaveBeenCalled()
	})

	it('fails closed without the continuation secret, keeping a saved signup, and reports it', async () => {
		const created = await submit(signup)
		submitSignup.mockClear()
		delete env.ONBOARDING_CONTINUATION_SECRET
		vi.spyOn(console, 'error').mockImplementation(() => {})
		const continued = {
			...update(String(created.recordToken)),
			record_id: String(created.recordId)
		}
		for (const post of [signup, continued]) {
			reportError.mockClear()
			flushReports.mockClear()
			const result = await submit(post)
			// Not a 410, which would make the browser drop a valid saved signup.
			expect(result.status).toBe(503)
			expect(result.data?.message).toBe(NOT_SAVED)
			const [error, , options] = reportError.mock.calls[0]
			expect(String(error)).toContain('CRM signup not configured')
			expect(options).toMatchObject({
				level: 'error',
				fingerprint: ['crm-signup', 'not_configured']
			})
			expect(flushReports).toHaveBeenCalled()
		}
		expect(submitSignup).not.toHaveBeenCalled()
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('retries an intent-only pickup on the same CRM key after 502 and reports a 410 on expiry', async () => {
		const created = await submit(signup)
		const pickup = {
			...update(String(created.recordToken)),
			record_id: String(created.recordId),
			country: 'United Kingdom',
			privacy_notice_shown: '1',
			resumed: '1',
			intent_only: '1',
			intent: 'Lead',
			intent_wording: intentWording(
				onboardingMessages.en,
				{ lead: true, volunteer: false },
				{ chapter: 'PauseAI UK', unknown: false, separate: true }
			)
		}
		submitSignup
			.mockClear()
			.mockResolvedValueOnce('not_saved')
			.mockResolvedValueOnce('session_expired')
		expect((await submit(pickup)).status).toBe(502)
		expect((await submit(pickup)).status).toBe(410)
		expect(submitSignup).toHaveBeenCalledTimes(2)
		for (const call of [0, 1]) {
			const { record } = sent(call)
			expect(record).toMatchObject({
				id: created.recordId,
				fields: {
					Intent: 'Lead',
					'Email subscription': false,
					'Intent wording': pickup.intent_wording
				}
			})
			expect(record.fields).not.toHaveProperty('Consent recorded at')
			expect(record.fields).not.toHaveProperty('Consent version')
			expect(record.fields).not.toHaveProperty('GDPR chapter share permission')
		}
	})

	it('maps refusals of a continuation to the outcomes the form knows', async () => {
		const created = await submit(signup)
		const continued = {
			...update(String(created.recordToken)),
			record_id: String(created.recordId)
		}
		const cases: [string, number, string | undefined][] = [
			['chapter_answer_missing', 400, undefined],
			['form_outdated', 409, FORM_OUTDATED],
			['chapter_answer_held', 409, CHAPTER_ANSWER_HELD],
			['row_gone', 410, 'We could not find your earlier signup. Please go through the form again.'],
			['session_expired', 410, SESSION_EXPIRED],
			['not_saved', 502, NOT_SAVED]
		]
		for (const [outcome, status, message] of cases) {
			submitSignup.mockResolvedValue(outcome)
			const result = await submit(continued)
			expect(result.status).toBe(status)
			if (message) expect(result.data?.message).toBe(message)
			if (outcome === 'chapter_answer_missing') expect(result.data?.chapterAnswerMissing).toBe(true)
			if (outcome === 'form_outdated') expect(result.data?.formOutdated).toBe(true)
			if (outcome === 'chapter_answer_held') expect(result.data?.chapterAnswerHeld).toBe(true)
			// A continuation's failure hands back no key: the form already holds its own.
			expect(result.data).not.toHaveProperty('recordId')
		}
	})

	it("answers CiviCRM's form_outdated on a create with a reload, not a resend", async () => {
		submitSignup.mockResolvedValue('form_outdated')
		const result = await submit(signup)
		expect(result.status).toBe(409)
		expect(result.data?.message).toBe(FORM_OUTDATED)
		expect(result.data?.formOutdated).toBe(true)
		// Not a 502: resending the same post would be refused again.
		expect(result.data).not.toHaveProperty('recordId')
	})

	it.each(['row_gone', 'session_expired'])(
		"answers a create's %s as not saved, not as an earlier signup lost, with no key to reuse",
		async (outcome) => {
			submitSignup.mockResolvedValue(outcome)
			const result = await submit(signup)
			expect(result.status).toBe(502)
			expect(result.data?.message).toBe(NOT_SAVED)
			expect(result.data).not.toHaveProperty('recordId')
		}
	)

	it("hands an unconfirmed create's key and token back, and its resend reuses them", async () => {
		submitSignup.mockResolvedValue('not_saved')
		const failed = await submit({ ...signup, newsletter: 'on' })
		expect(failed.status).toBe(502)
		const { record, token } = sent()
		expect(failed.data?.recordId).toBe(record.id)
		expect(failed.data?.recordToken).toBe(token)

		// The form resends the same signup under them, marked as its signup (resumed).
		submitSignup.mockReset().mockResolvedValue('saved')
		const resent = await submit({
			...signup,
			newsletter: 'on',
			record_id: String(failed.data?.recordId),
			record_token: String(failed.data?.recordToken),
			resumed: '1'
		})
		expect(resent).toMatchObject({ success: true, recordId: record.id })
		expect(resent.recordToken).toMatch(/^v1\./)
		const again = sent()
		expect(again.record.id).toBe(record.id)
		expect(again.token).toBe(token)
		expect(again.record.fields).toMatchObject({
			Email: 'ada@example.org',
			'Form version': FORM_VERSION,
			'Signup emails sent by': 'CiviCRM'
		})
		// Still the person's signup: the opt-in is honoured on the resend.
		expect(subscribeToSubstackNewsletter).toHaveBeenCalledOnce()
		expect(createRecord).not.toHaveBeenCalled()
	})

	it("answers 502 when CiviCRM could not confirm the write, and doesn't subscribe", async () => {
		submitSignup.mockResolvedValue('not_saved')
		const result = await submit({ ...signup, newsletter: 'on' })
		expect(result.status).toBe(502)
		expect(result.data?.message).toBe(NOT_SAVED)
		expect(subscribeToSubstackNewsletter).not.toHaveBeenCalled()
	})

	it('subscribes to Substack after a saved write, after the response where there is a platform', async () => {
		const waitUntil = vi.fn()
		await submit({ ...signup, newsletter: 'on' }, { context: { waitUntil } })
		expect(subscribeToSubstackNewsletter).toHaveBeenCalledWith('ada@example.org')
		expect(waitUntil).toHaveBeenCalledOnce()
	})

	it('writes nothing in stub mode', async () => {
		delete env.ONBOARDING_LIVE
		const result = await submit(signup)
		expect(String(result.recordId)).toMatch(/^stub-/)
		expect(submitSignup).not.toHaveBeenCalled()
	})
	it('waits for CiviCRM before it answers', async () => {
		let settled = false
		submitSignup.mockImplementation(
			() =>
				new Promise((resolve) =>
					setTimeout(() => {
						settled = true
						resolve('not_saved')
					}, 20)
				)
		)
		const result = await submit(signup)
		expect(settled).toBe(true)
		expect(result.status).toBe(502)
	})

	it('creates a /subscribe signup in CiviCRM with its own Signup source', async () => {
		const result = await submit({
			...signup,
			subscribe_form: '1',
			newsletter: 'on'
		})
		expect(result).toMatchObject({ success: true })
		expect(result.recordId).toMatch(SIGNUP_KEY)
		const { record, token } = sent()
		expect(record.id).toBe(result.recordId)
		expect(token).toBe(result.recordToken)
		expect(record.fields).toMatchObject({
			'Signup source': signupSource('subscribe', 'United Kingdom'),
			'Form version': FORM_VERSION,
			'Signup emails sent by': 'CiviCRM'
		})
		expect(subscribeToSubstackNewsletter).toHaveBeenCalledOnce()
		expect(createRecord).not.toHaveBeenCalled()
	})

	it('answers a token refusal of a create as not saved, and reports it as an error', async () => {
		const { submitSignup: realSubmitSignup } =
			await vi.importActual<typeof import('$lib/server/memberCrm')>('$lib/server/memberCrm')
		submitSignup.mockImplementation(realSubmitSignup as never)
		env.CRM_URL = 'https://crm.example.org'
		env.CRM_KEY = 'test-key-not-real'
		vi.stubGlobal('fetch', () =>
			Promise.resolve(
				new Response(
					JSON.stringify({ values: [{ status: 'refused', reason: 'token_unverifiable' }] })
				)
			)
		)
		try {
			const result = await submit(signup)
			expect(result.status).toBe(502)
			expect(result.data?.message).toBe(NOT_SAVED)
		} finally {
			vi.unstubAllGlobals()
		}
		expect(reportError.mock.calls[0][2]).toMatchObject({ level: 'error' })
	})

	it('retries only the CRM call: one Turnstile check, one Substack call, the same payload', async () => {
		const { submitSignup: realSubmitSignup } =
			await vi.importActual<typeof import('$lib/server/memberCrm')>('$lib/server/memberCrm')
		submitSignup.mockImplementation(realSubmitSignup as never)
		env.CRM_URL = 'https://crm.example.org'
		env.CRM_KEY = 'test-key-not-real'
		const answers = [503, 502, 200]
		const crmFetch = vi.fn<typeof fetch>(() => {
			const status = answers.shift()!
			const body = status === 200 ? { values: [{ status: 'ok', contact_id: 7 }] } : {}
			return Promise.resolve(new Response(JSON.stringify(body), { status }))
		})
		vi.stubGlobal('fetch', crmFetch)
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
		checkNotSpam.mockClear()
		try {
			let result: Result | undefined
			const pending = submit({ ...signup, newsletter: 'on' }).then((r) => (result = r))
			// The clock moves only through the retry waits: the action's other awaits (the form
			// data, the token's HMAC) are real work the fake clock must not run past.
			while (!result) {
				if (vi.getTimerCount()) await vi.advanceTimersToNextTimerAsync()
				else await new Promise((resolve) => setImmediate(resolve))
			}
			expect(await pending).toMatchObject({ success: true })
		} finally {
			vi.useRealTimers()
			vi.unstubAllGlobals()
		}
		expect(checkNotSpam).toHaveBeenCalledOnce()
		expect(subscribeToSubstackNewsletter).toHaveBeenCalledOnce()
		const posted = crmFetch.mock.calls.map(([, init]) =>
			(init!.body as URLSearchParams).get('params')
		)
		expect(posted).toHaveLength(3)
		expect(new Set(posted).size).toBe(1)
		const { record } = JSON.parse(posted[0]!) as { record: { fields: object } }
		expect(record.fields).not.toHaveProperty('resumed')
	})
})

describe('onboarding submit: stub mode', () => {
	it("keeps the chapter list read's work alive past the response", async () => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		nationalGroups = CHAPTERS
		const waitUntil = vi.fn<(promise: Promise<unknown>) => void>()
		expect(await submit(signup, { context: { waitUntil } })).toMatchObject({ success: true })
		expect(waitUntil).toHaveBeenCalledExactlyOnceWith(nationalGroupsWork)
	})

	it("records the matched chapter by name only, never a lead's name", async () => {
		for (const key of Object.keys(env)) delete env[key]
		env.ONBOARDING_CONTINUATION_SECRET = 'test-secret'
		// A group carrying an extra field, as an older list might.
		nationalGroups = [
			{ name: 'United Kingdom', countryCodes: ['GB'], leader: 'Grace Hopper' } as ListedChapter
		]
		const result = await submit(signup)
		const meta = (result.submission as { meta: { chapterMatch: unknown } }).meta
		expect(meta.chapterMatch).toEqual({ name: 'United Kingdom' })
		nationalGroups = [{ name: 'Spain', countryCodes: ['ES', 'MX'] }]
		const covered = await submit({
			...signup,
			country: 'Mexico',
			chapter_share_wording: wording('box', 'Mexico', null, 'no')
		})
		expect((covered.submission as { meta: { chapterMatch: unknown } }).meta.chapterMatch).toEqual({
			name: 'Spain'
		})
	})
})
