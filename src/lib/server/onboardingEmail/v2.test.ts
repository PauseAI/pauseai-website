import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAPTER_OVERRIDE_COUNTRIES } from './chapterOverrides.js'
import { escapeHtml } from './markdown.js'
import type { OnboardingEmailV2Params, OnboardingRouting } from './types.js'

// Stands in for the CRM's chapter directory, which v1 and v2 both read chapter links from.
const CHAPTER_DIRECTORY = {
	ok: true,
	rows: [
		{
			country: 'Canada',
			website: 'https://pauseai.ca/',
			luma: 'https://luma.com/pauseai-canada',
			discord: 'https://discord.gg/canada',
			leaders: []
		},
		{
			country: 'Sweden',
			website: 'pauseai.se',
			whatsapp: 'https://chat.whatsapp.com/sweden',
			luma: 'https://luma.com/pauseai-sweden',
			leaders: []
		},
		{ country: 'United Kingdom', website: 'https://pauseai.uk/', leaders: [] },
		{
			country: 'Netherlands',
			website: 'https://pauseai.nl/',
			whatsapp: 'https://chat.whatsapp.com/example',
			luma: 'https://luma.com/example',
			leaders: []
		}
	]
}

const { env, callCrmRows, reportError, flushReports } = vi.hoisted(() => {
	const env: Record<string, string | undefined> = {}
	return { env, callCrmRows: vi.fn(), reportError: vi.fn(), flushReports: vi.fn() }
})
vi.mock('$env/dynamic/private', () => ({ env }))
vi.mock('$lib/server/sentry', () => ({
	reportError,
	reportMessage: () => Promise.resolve(),
	flushReports
}))
vi.mock('$lib/server/crmIntake', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	callCrmRows
}))

const { renderOnboardingEmail, renderOnboardingEmailV2 } = await import('./index.js')
const { CHAPTER_READ_TIMEOUT_MS } = await import('./chapter.js')
const { resetNationalGroupsCacheForTests } = await import('$lib/server/nationalGroups')
const { FIXED_COPY } = await import('./fixed.js')

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const { parseV2Request } = await import('./v2Request.js')
const { mintVerificationToken, verificationLink, verifyVerificationToken } =
	await import('$lib/server/emailVerification')

const SECRET = 'verification-secret'
const NOW = Date.parse('2026-10-05T12:00:00Z')
const RECORD_ID = 'recTest1234567890'
const TO_EMAIL = 'Alex@Example.org'
// What the website's own mint gives for this row and address at NOW.
const LINK = verificationLink(
	'Test1234567890',
	await mintVerificationToken(SECRET, RECORD_ID, TO_EMAIL, NOW)
)
const INTENTS = ['None', 'Keep informed', 'Act now', 'Volunteer', 'Lead', '']
const KEEP_INFORMED = [true, false, undefined]

function chapter(country: string, name = `PauseAI ${country}`): OnboardingRouting {
	return { kind: 'chapter', chapterId: 7, name, country }
}

const ROUTINGS: OnboardingRouting[] = [
	{ kind: 'global' },
	chapter('Netherlands'),
	chapter('France', 'Pause IA'),
	...CHAPTER_OVERRIDE_COUNTRIES.map((country) => chapter(country))
]

function render(params: Partial<OnboardingEmailV2Params> = {}) {
	return renderOnboardingEmailV2(
		{
			firstName: 'Alex',
			language: 'en',
			routing: { kind: 'global' },
			recordId: RECORD_ID,
			toEmail: TO_EMAIL,
			...params
		},
		SECRET,
		NOW
	)
}

function tokenOf(text: string): string {
	return /[?&]token=(v1\.\d+\.[A-Za-z0-9_-]{43})/.exec(text)?.[1] ?? ''
}

// Every https URL in a body other than the verification link: the chapter's links.
function chapterUrls(text: string): string[] {
	return [...text.matchAll(/https:\/\/[^\s)\]"<>]+/g)]
		.map(([found]) => found)
		.filter((found) => !found.startsWith('https://pauseai.info/'))
		.sort()
}

beforeEach(() => {
	env.CRM_URL = 'https://crm.pauseai.info/'
	resetNationalGroupsCacheForTests()
	callCrmRows.mockReset().mockResolvedValue(CHAPTER_DIRECTORY)
	reportError.mockReset().mockResolvedValue(undefined)
	flushReports.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
	vi.restoreAllMocks()
})

describe('renderOnboardingEmailV2', () => {
	// The caller sends what comes back, so this is the only check that the link is in it.
	it('carries the signed verification link in both bodies of every variant', async () => {
		let variants = 0
		for (const language of ['en', 'es'] as const) {
			for (const routing of ROUTINGS) {
				for (const intent of INTENTS) {
					for (const keepInformed of KEEP_INFORMED) {
						const email = await render({ language, routing, intent, keepInformed })
						const where = `${language} / ${routing.kind === 'chapter' ? routing.country : 'global'} / ${intent || '(empty)'} / ${keepInformed}`
						expect(email.text, where).toContain(LINK)
						expect(email.html, where).toMatch(
							new RegExp(`href="${escapeRegExp(escapeHtml(LINK))}(&amp;chapter=[^"&]+)?"`)
						)
						variants++
					}
				}
			}
		}
		expect(variants).toBe(2 * ROUTINGS.length * INTENTS.length * KEEP_INFORMED.length)
	})

	it('shows the same chapter links v1 shows for the same chapter', async () => {
		for (const country of ['Canada', 'Sweden', 'Netherlands']) {
			for (const intent of ['Volunteer', 'Act now', 'None']) {
				const v1 = await renderOnboardingEmail({
					firstName: 'Alex',
					country,
					intent,
					chapterShare: true,
					airtable_id: 'Test1234567890',
					verificationLink: LINK
				})
				const v2 = await render({ routing: chapter(country), intent })
				const where = `${country} / ${intent}`
				expect(chapterUrls(v2.text), where).toEqual(chapterUrls(v1.text))
				expect(chapterUrls(v2.html), where).toEqual(chapterUrls(v1.html))
			}
		}
		// The rows' links do reach the emails, so the comparison above is not of two empty lists.
		const sweden = await render({ routing: chapter('Sweden'), intent: 'Volunteer' })
		expect(sweden.text).toContain('https://chat.whatsapp.com/sweden')
		const canada = await render({ routing: chapter('Canada'), intent: 'Volunteer' })
		expect(canada.text).toContain('https://luma.com/pauseai-canada')
	})

	it('reads no chapter links for a member routed to global onboarding', async () => {
		await render({ intent: 'Volunteer', routing: { kind: 'global' } })
		expect(callCrmRows).not.toHaveBeenCalled()
	})

	// The chapter list's own read reports its failure separately, with no record id.
	const linksReport = () =>
		reportError.mock.calls
			.map(([, context]) => context as Record<string, unknown>)
			.filter((context) => context.operation === 'onboardingEmailV2ChapterLinks')

	it('renders without chapter links when the chapter list cannot be read', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		callCrmRows.mockResolvedValue({ ok: false, cause: 'http', httpStatus: 500 })
		const email = await render({ intent: 'Volunteer', routing: chapter('Netherlands') })
		expect(email.text).toContain('PauseAI Netherlands will be in touch')
		expect(email.text).not.toContain('https://chat.whatsapp.com/example')
		expect(email.text).toContain(LINK)
		const reports = linksReport()
		expect(reports).toHaveLength(1)
		expect(reports[0]).toMatchObject({ recordId: RECORD_ID })
		// One flush for the chapter list's own report, one for this one.
		expect(flushReports).toHaveBeenCalledTimes(2)
		expect(JSON.stringify(reports[0]).toLowerCase()).not.toContain('alex')
	})

	it('renders without chapter links when the chapter list is slow', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
		try {
			callCrmRows.mockReturnValue(new Promise(() => {}))
			const rendering = render({ intent: 'Volunteer', routing: chapter('Netherlands') })
			// Signing the link first runs on real time, before the chapter read starts.
			await vi.waitFor(() => expect(callCrmRows).toHaveBeenCalled())
			await vi.advanceTimersByTimeAsync(CHAPTER_READ_TIMEOUT_MS)
			const email = await rendering
			expect(email.text).toContain('PauseAI Netherlands will be in touch')
			expect(email.text).not.toContain('https://chat.whatsapp.com/example')
			expect(email.text).toContain(LINK)
			expect(linksReport()).toHaveLength(1)
		} finally {
			vi.useRealTimers()
		}
	})

	describe('the chapter hint on the verification link', () => {
		// pauseai-civicrm's SignupMail::verifyLink: the CRM refuses to send a rendered welcome
		// whose bodies don't match it.
		const CRM_LINK_CHECK =
			/\/verify\?table=join&(?:amp;)?verificationKey=Test1234567890&(?:amp;)?token=[^\s"'<>()[\]&]+/

		it('names the routed chapter after the token, where the CRM check still finds the link', async () => {
			const email = await render({ intent: 'Volunteer', routing: chapter('United Kingdom') })
			expect(email.text).toContain(`${LINK}&chapter=United%20Kingdom`)
			expect(email.html).toContain(`href="${escapeHtml(LINK)}&amp;chapter=United%20Kingdom"`)
			expect(email.text).toMatch(CRM_LINK_CHECK)
			expect(email.html).toMatch(CRM_LINK_CHECK)
		})

		it('names the routed chapter even when its links cannot be read', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => {})
			callCrmRows.mockResolvedValue({ ok: false, cause: 'http', httpStatus: 500 })
			const email = await render({ intent: 'Volunteer', routing: chapter('Netherlands') })
			expect(email.text).toContain(`${LINK}&chapter=Netherlands`)
		})

		it.each([
			['routed to global onboarding', { routing: { kind: 'global' } as const }],
			[
				'a Spanish speaker, whose email names no chapter',
				{ routing: chapter('Netherlands'), language: 'es' as const }
			]
		])('names none for a member %s', async (_, params) => {
			const email = await render({ intent: 'Volunteer', ...params })
			expect(email.text).toContain(LINK)
			expect(email.text).not.toContain('chapter=')
			expect(email.html).not.toContain('chapter=')
		})
	})

	it('links a signup key whole, with a token bound to it', async () => {
		const key = 'memAbCdEfGhIjKlMnOpQrStUv'
		const email = await render({ recordId: key })
		for (const body of [email.text, email.html]) {
			expect(body).toContain(`verificationKey=${key}${body === email.html ? '&amp;' : '&'}`)
		}
		const token = tokenOf(email.text)
		expect(await verifyVerificationToken(SECRET, key, TO_EMAIL, token, NOW)).toBe('valid')
		expect(await verifyVerificationToken(SECRET, RECORD_ID, TO_EMAIL, token, NOW)).toBe('invalid')
	})

	it('signs a token that verifies for that row and address only', async () => {
		const token = tokenOf((await render()).text)
		expect(token).toMatch(/^v1\./)
		expect(await verifyVerificationToken(SECRET, RECORD_ID, 'alex@example.org', token, NOW)).toBe(
			'valid'
		)
		expect(await verifyVerificationToken(SECRET, RECORD_ID, 'other@example.org', token, NOW)).toBe(
			'invalid'
		)
		expect(await verifyVerificationToken(SECRET, 'recOther123456789', TO_EMAIL, token, NOW)).toBe(
			'invalid'
		)
	})

	it('never puts the address in the email', async () => {
		const email = await render()
		for (const body of [email.subject, email.html, email.text]) {
			expect(body.toLowerCase()).not.toContain('alex@example.org')
		}
	})

	it('reaches every chapter override through chapter routing', async () => {
		for (const country of CHAPTER_OVERRIDE_COUNTRIES) {
			const overrides = await Promise.all(
				INTENTS.map(
					async (intent) => (await render({ routing: chapter(country), intent })).chapterOverride
				)
			)
			expect(
				overrides.some((override) => override !== null),
				country
			).toBe(true)
		}
	})

	it('follows the given routing, not the country', async () => {
		const global = await render({ intent: 'Volunteer', routing: { kind: 'global' } })
		expect(global.text).toContain('Our onboarding team will be in touch.')
		expect(global.text).not.toContain('PauseAI chapter')
		expect(global.chapterOverride).toBeNull()

		const routed = await render({ intent: 'Volunteer', routing: chapter('Netherlands') })
		expect(routed.text).toContain('PauseAI Netherlands will be in touch')
		expect(routed.text).toContain('https://chat.whatsapp.com/example')
	})

	it('names the chapter by its own name where it says who will be in touch', async () => {
		const email = await render({ intent: 'Lead', routing: chapter('France', 'Pause IA') })
		expect(email.text).toContain('Pause IA will be in touch')
		expect(email.text).not.toContain('PauseAI France')
	})

	it("gives a chapter's own email only when routed to that chapter", async () => {
		const uk = await render({
			intent: 'Volunteer',
			routing: chapter('United Kingdom', 'PauseAI UK')
		})
		expect(uk.chapterOverride).not.toBeNull()
		expect(uk.subject).toBe('Welcome to PauseAI UK Alex!')

		const german = await render({ intent: 'Volunteer', routing: chapter('Germany') })
		expect(german.language).toBe('de')
		expect(german.html).toContain(`href="${escapeHtml(LINK)}&amp;chapter=Germany"`)

		// A UK member routed to global onboarding gets the shared copy.
		const fallback = await render({ intent: 'Volunteer', routing: { kind: 'global' } })
		expect(fallback.chapterOverride).toBeNull()
		expect(fallback.subject).toBe('Welcome to PauseAI, Alex!')
	})

	it('writes each supported language', async () => {
		const english = await render({ intent: 'Volunteer' })
		expect(english.language).toBe('en')
		expect(english.text).toContain('To confirm your email address')

		const spanish = await render({ intent: 'Volunteer', language: 'es' })
		expect(spanish.language).toBe('es')
		expect(spanish.text).toContain('haz clic en')
		expect(spanish.text).not.toContain('critical alert')
	})

	it('states the newsletter line from the Keep me informed answer', async () => {
		expect((await render({ intent: 'Volunteer', keepInformed: true })).text).toContain(
			"You'll receive the PauseAI monthly update"
		)
		expect((await render({ intent: 'Volunteer', keepInformed: false })).text).toContain(
			"You didn't opt in to our newsletter"
		)
		expect((await render({ intent: 'Volunteer' })).text).toContain(
			'If you opted in to our newsletter'
		)
	})

	it('carries the unsubscribe line in both bodies of every variant when given a link', async () => {
		const unsubscribeUrl = 'https://crm.pauseai.info/civicrm/mailing/optout?cid=1&cs=abc'
		const questions = new Set<string>()
		for (const language of ['en', 'es'] as const) {
			for (const routing of ROUTINGS) {
				for (const intent of ['Volunteer', 'None']) {
					const email = await render({ language, routing, intent, unsubscribeUrl })
					const where = `${language} / ${routing.kind === 'chapter' ? routing.country : 'global'} / ${intent}`
					const { question, linkText } = FIXED_COPY[email.language].unsubscribe
					questions.add(question)
					expect(email.text, where).toContain(`${question} [${linkText}](${unsubscribeUrl}).`)
					expect(email.html, where).toContain(escapeHtml(question))
					expect(email.html, where).toMatch(
						new RegExp(
							`<a href="${escapeRegExp(escapeHtml(unsubscribeUrl))}"[^>]*>${escapeRegExp(escapeHtml(linkText))}</a>`
						)
					)
				}
			}
		}
		// English, Spanish, and the overrides' Swedish and German.
		expect(questions.size).toBe(4)
	})

	it('leaves the unsubscribe line out when given no link', async () => {
		for (const routing of ROUTINGS) {
			const email = await render({ routing, intent: 'Volunteer' })
			for (const { question } of Object.values(FIXED_COPY).map((copy) => copy.unsubscribe)) {
				expect(email.text).not.toContain(question)
				expect(email.html).not.toContain(escapeHtml(question))
			}
		}
	})

	it('returns no sender', async () => {
		expect(await render()).not.toHaveProperty('from')
		expect(await render({ routing: chapter('United Kingdom') })).not.toHaveProperty('from')
	})
})

// The same member, as v1 renders them and as the CRM asks v2.
type Member = {
	country: string
	/** What the CRM sends for the same country. */
	countryCode: string
	languages: string[]
	chapterShare: boolean
	routing: Record<string, unknown>
}

const routedTo = (country: string, countryCode: string) => ({
	kind: 'chapter',
	chapter_id: 7,
	// v1 names a chapter "PauseAI <country>"; v2 takes the CRM's name for it.
	name: `PauseAI ${country}`,
	country_code: countryCode
})

const MEMBERS: Record<string, Member> = {
	'United Kingdom': {
		country: 'United Kingdom',
		countryCode: 'GB',
		languages: ['English'],
		chapterShare: true,
		routing: routedTo('United Kingdom', 'GB')
	},
	Sweden: {
		country: 'Sweden',
		countryCode: 'SE',
		languages: [],
		chapterShare: true,
		routing: routedTo('Sweden', 'SE')
	},
	'Canada, French': {
		country: 'Canada',
		countryCode: 'CA',
		languages: ['French', 'English'],
		chapterShare: true,
		routing: routedTo('Canada', 'CA')
	},
	'Netherlands, Spanish': {
		country: 'Netherlands',
		countryCode: 'NL',
		languages: ['Spanish'],
		chapterShare: true,
		routing: routedTo('Netherlands', 'NL')
	},
	'Mexico, no chapter': {
		country: 'Mexico',
		countryCode: 'mx',
		languages: [],
		chapterShare: false,
		routing: { kind: 'global' }
	},
	'no chapter': {
		country: 'Japan',
		countryCode: 'JP',
		languages: [],
		chapterShare: false,
		routing: { kind: 'global' }
	}
}

describe('v1 and v2 parity', () => {
	it.each(Object.entries(MEMBERS))(
		'render the same email for %s',
		async (_name, { country, countryCode, languages, chapterShare, routing }) => {
			for (const intent of ['Volunteer', 'Act now', 'None']) {
				for (const keepInformed of KEEP_INFORMED) {
					const v1 = await renderOnboardingEmail({
						firstName: 'Alex',
						country,
						languages,
						intent,
						subscribed: keepInformed,
						chapterShare,
						airtable_id: 'Test1234567890',
						verificationLink: LINK
					})
					const parsed = parseV2Request({
						version: 2,
						first_name: 'Alex',
						languages,
						country_code: countryCode,
						intent,
						keep_informed: keepInformed ?? null,
						routing,
						record_id: RECORD_ID,
						to_email: TO_EMAIL
					})
					if (!parsed.ok) throw new Error(parsed.error.message)
					const v2 = await renderOnboardingEmailV2(parsed.params, SECRET, NOW)
					const where = `${intent} / ${keepInformed}`
					expect(v2.subject, where).toBe(v1.subject)
					expect(v2.text, where).toBe(v1.text)
					expect(v2.html, where).toBe(v1.html)
					expect(v1.text, where).not.toContain(FIXED_COPY[v2.language].unsubscribe.question)
				}
			}
		}
	)
})

describe('parseV2Request', () => {
	const valid = {
		version: 2,
		first_name: 'Alex',
		language: 'en',
		country: 'Netherlands',
		intent: 'Volunteer',
		keep_informed: true,
		routing: { kind: 'global' },
		record_id: RECORD_ID,
		to_email: TO_EMAIL
	}

	function parse(overrides: Record<string, unknown>) {
		return parseV2Request({ ...valid, ...overrides })
	}

	function errorOf(overrides: Record<string, unknown>) {
		const result = parse(overrides)
		if (result.ok) throw new Error('expected a refusal')
		return result.error
	}

	it('accepts a full request', () => {
		const result = parse({})
		expect(result.ok && result.params.recordId).toBe(RECORD_ID)
		expect(result.ok && result.params.toEmail).toBe(TO_EMAIL)
	})

	it('accepts a signup key as the record id', () => {
		const result = parse({ record_id: 'memAbCdEfGhIjKlMnOpQrStUv' })
		expect(result.ok && result.params.recordId).toBe('memAbCdEfGhIjKlMnOpQrStUv')
	})

	it('accepts only version 2', () => {
		expect(errorOf({ version: 1 }).code).toBe('unsupported_version')
		expect(errorOf({ version: undefined }).code).toBe('unsupported_version')
	})

	it('falls back to English for a language the copy is not written in', () => {
		for (const [language, expected] of [
			['es-MX', 'es'],
			['es_ES', 'es'],
			['ES', 'es'],
			['fr', 'en'],
			['de', 'en']
		]) {
			const result = parse({ language })
			expect(result.ok && result.params.language, language).toBe(expected)
		}
	})

	it('takes the language from the country only when none is given', () => {
		const fromCountry = parse({ language: null, country: 'Mexico' })
		expect(fromCountry.ok && fromCountry.params.language).toBe('es')
		const given = parse({ language: 'en', country: 'Mexico' })
		expect(given.ok && given.params.language).toBe('en')
	})

	it('resolves the language from languages with the rule v1 uses', () => {
		for (const [languages, country, expected] of [
			[['Spanish'], 'Netherlands', 'es'],
			[['English', 'Español'], 'Netherlands', 'es'],
			[['English'], 'Netherlands', 'en'],
			[[], 'Netherlands', 'en'],
			[[], 'Mexico', 'es'],
			[['English'], 'Mexico', 'es']
		] as const) {
			const result = parse({ language: undefined, languages, country })
			expect(result.ok && result.params.language, `${languages.join()} / ${country}`).toBe(expected)
		}
	})

	it('takes the country from country_code, before country', () => {
		const tanzania = parse({ language: undefined, country: undefined, country_code: 'TZ' })
		expect(tanzania.ok && tanzania.params.language).toBe('en')
		const mexico = parse({ language: undefined, country: 'Netherlands', country_code: 'mx' })
		expect(mexico.ok && mexico.params.language).toBe('es')
	})

	it('treats a well-formed code the website does not know as no country', () => {
		const result = parse({ language: undefined, country: undefined, country_code: 'ZZ' })
		expect(result.ok && result.params.language).toBe('en')
	})

	it('resolves a chapter routing by its country code', () => {
		const result = parse({
			routing: { kind: 'chapter', chapter_id: 1, name: 'X', country_code: 'GB' }
		})
		expect(result.ok && result.params.routing).toMatchObject({ country: 'United Kingdom' })
		const unknown = errorOf({
			routing: { kind: 'chapter', chapter_id: 1, name: 'X', country_code: 'ZZ' }
		})
		expect(unknown.message).toContain('routing.country_code')
	})

	it('accepts an unsubscribe link on the CRM and encodes brackets in it', () => {
		const result = parse({
			unsubscribe_url: 'https://crm.pauseai.info/civicrm/mailing/optout?cid=1&cs=a(b)'
		})
		expect(result.ok && result.params.unsubscribeUrl).toBe(
			'https://crm.pauseai.info/civicrm/mailing/optout?cid=1&cs=a%28b%29'
		)
		const absent = parse({ unsubscribe_url: null })
		expect(absent.ok && absent.params.unsubscribeUrl).toBeUndefined()
	})

	it('takes the CRM host from CRM_URL, port included', () => {
		env.CRM_URL = 'https://localhost:8443'
		const local = parse({ unsubscribe_url: 'https://localhost:8443/civicrm/mailing/optout?cid=1' })
		expect(local.ok && local.params.unsubscribeUrl).toBe(
			'https://localhost:8443/civicrm/mailing/optout?cid=1'
		)
		expect(errorOf({ unsubscribe_url: 'https://crm.pauseai.info/optout' }).code).toBe(
			'invalid_request'
		)
	})

	it('refuses every unsubscribe link while CRM_URL is unset', () => {
		for (const unset of [undefined, '', 'not a url']) {
			env.CRM_URL = unset
			const error = errorOf({ unsubscribe_url: 'https://crm.pauseai.info/optout' })
			expect(error.code).toBe('invalid_request')
			expect(error.message).toContain('unsubscribe_url')
		}
		const absent = parse({ unsubscribe_url: undefined })
		expect(absent.ok).toBe(true)
	})

	it.each([
		['not https', 'http://crm.pauseai.info/optout'],
		['another host', 'https://example.org/optout'],
		['a host that starts like the CRM', 'https://crm.pauseai.info.example.org/optout'],
		['a port', 'https://crm.pauseai.info:8443/optout'],
		['credentials', 'https://user:pw@crm.pauseai.info/optout'],
		['not a URL', 'optout'],
		['a script', 'javascript:alert(1)'],
		['a non-string', 42]
	])('refuses an unsubscribe link that is %s', (_name, unsubscribe_url) => {
		const error = errorOf({ unsubscribe_url })
		expect(error.code).toBe('invalid_request')
		expect(error.message).toContain('unsubscribe_url')
	})

	it('prefers languages to language', () => {
		const result = parse({ language: 'es', languages: ['English'] })
		expect(result.ok && result.params.language).toBe('en')
	})

	it('ignores chapter links sent by the caller', () => {
		const result = parse({
			routing: {
				kind: 'chapter',
				chapter_id: 1,
				name: 'X',
				country: 'Y',
				links: [{ label: 'Website', url: 'javascript:alert(1)' }]
			}
		})
		expect(result.ok && result.params.routing).toEqual({
			kind: 'chapter',
			chapterId: 1,
			name: 'X',
			country: 'Y'
		})
	})

	it.each([
		['missing first name', { first_name: '' }],
		['non-string intent', { intent: 3 }],
		['non-boolean keep_informed', { keep_informed: 'yes' }],
		['an unknown field', { airtable_id: 'recTest1234567890' }],
		['no routing', { routing: undefined }],
		['an unknown routing kind', { routing: { kind: 'country' } }],
		['a chapter without an id', { routing: { kind: 'chapter', name: 'X', country: 'Y' } }],
		['languages that are not an array', { languages: 'Spanish' }],
		['a country code that is not two letters', { country_code: 'GBR' }],
		['a chapter without a country', { routing: { kind: 'chapter', chapter_id: 1, name: 'X' } }],
		['languages that are not strings', { languages: [3] }]
	])('refuses %s', (_name, overrides) => {
		expect(errorOf(overrides).code).toBe('invalid_request')
	})

	it.each([
		['no record id', { record_id: undefined }],
		['a record id without rec', { record_id: 'Test1234567890' }],
		['a short record id', { record_id: 'recTest' }],
		['a record id with other characters', { record_id: 'recTest12345678)0' }],
		['a short signup key', { record_id: 'memAbCdEfGhIjKlMnOpQrStU' }],
		['a signup key with an underscore', { record_id: 'mem_bCdEfGhIjKlMnOpQrStUv' }],
		['no address', { to_email: undefined }],
		['an address without @', { to_email: 'alex.example.org' }],
		['an address with spaces inside', { to_email: 'alex smith@example.org' }],
		['a verification link instead', { verification_link: LINK }]
	])('refuses %s', (_name, overrides) => {
		const error = errorOf(overrides)
		expect(error.code).toBe('invalid_request')
		expect(error.message).not.toContain('example.org')
	})
})
