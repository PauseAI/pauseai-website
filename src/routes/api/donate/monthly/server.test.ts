import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const env: Record<string, string | undefined> = {}
const verifyTurnstile = vi.fn<(...args: unknown[]) => Promise<{ ok: boolean; message?: string }>>()
const reportError = vi.fn<(...args: unknown[]) => Promise<void>>()
const flushReports = vi.fn<() => Promise<void>>()
const stripe = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

const appEnvironment = vi.hoisted(() => ({ dev: false }))

vi.mock('$app/environment', () => appEnvironment)
vi.mock('$env/dynamic/private', () => ({ env }))
vi.mock('$lib/server/sentry', () => ({ reportError, flushReports }))
vi.mock('$lib/server/turnstile-verify', () => ({
	checkNotSpam: async (data: FormData, hostname: string) => {
		if (data.get('nickname')) return { drop: true }
		const result = await verifyTurnstile(data.get('turnstile_token'), hostname)
		return { drop: false, message: result.ok ? undefined : result.message }
	}
}))

const { GET, POST } = await import('./+server')
const { resetRateLimits } = await import('$lib/server/rateLimit')

const LIVE_KEY = 'rk_live_example'
const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_live_example'
const PORTAL_URL = 'https://billing.stripe.com/p/login/example'

function configure(overrides: Record<string, string | undefined> = {}) {
	Object.assign(env, {
		STRIPE_DONATIONS_KEY: LIVE_KEY,
		STRIPE_MONTHLY_DONATION_PRODUCT: 'prod_monthly',
		STRIPE_PORTAL_LOGIN_URL: PORTAL_URL,
		...overrides
	})
}

async function get(origin = 'https://pauseai.info') {
	const response = await GET({ url: new URL('/api/donate/monthly', origin) } as never)
	const body: unknown = await response.json()
	return body
}

async function post(
	fields: Record<string, string>,
	{
		origin = 'https://pauseai.info',
		address = '192.0.2.1',
		platform
	}: { origin?: string; address?: string; platform?: unknown } = {}
) {
	const url = new URL('/api/donate/monthly', origin)
	const form = new FormData()
	for (const [name, value] of Object.entries({ turnstile_token: 'token', ...fields })) {
		form.set(name, value)
	}
	// Encoded first, as a server gets bytes, not a form still being written.
	const encoded = new Response(form)
	const request = new Request(url, {
		method: 'POST',
		headers: { 'content-type': encoded.headers.get('content-type') ?? '' },
		body: await encoded.arrayBuffer()
	})
	const response = await POST({ request, url, getClientAddress: () => address, platform } as never)
	return { response, body: (await response.json()) as { url?: string; error?: string } }
}

/** The form fields of the only request made to Stripe. */
function sentToStripe() {
	expect(stripe).toHaveBeenCalledTimes(1)
	const [url, init] = stripe.mock.calls[0]
	return {
		url,
		headers: new Headers(init.headers),
		params: Object.fromEntries(new URLSearchParams(init.body as URLSearchParams))
	}
}

beforeEach(() => {
	for (const key of Object.keys(env)) delete env[key]
	appEnvironment.dev = false
	resetRateLimits()
	verifyTurnstile.mockReset().mockResolvedValue({ ok: true })
	reportError.mockReset().mockResolvedValue()
	flushReports.mockReset().mockResolvedValue()
	stripe.mockReset().mockImplementation(() => Promise.resolve(Response.json({ url: CHECKOUT_URL })))
	vi.stubGlobal('fetch', stripe)
	vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

describe('GET', () => {
	it('offers monthly donations and the portal link once everything is set', async () => {
		configure()
		expect(await get()).toEqual({ available: true, manageUrl: PORTAL_URL })
	})

	it.each(['STRIPE_DONATIONS_KEY', 'STRIPE_MONTHLY_DONATION_PRODUCT'])(
		'stops offering them without %s, but still shows existing donors how to cancel',
		async (name) => {
			for (const value of [undefined, '']) {
				configure({ [name]: value })
				expect(await get()).toEqual({ available: false, manageUrl: PORTAL_URL })
			}
		}
	)

	it('does not offer them without a usable portal link', async () => {
		for (const value of [undefined, '', 'http://billing.stripe.com/p/login/x', 'javascript:x']) {
			configure({ STRIPE_PORTAL_LOGIN_URL: value })
			expect(await get()).toEqual({ available: false, manageUrl: null })
		}
	})

	it('does not offer them with a test key on the real site, or a live one on a preview', async () => {
		const preview = 'https://deploy-preview-1--pauseai.netlify.app'
		configure()
		expect(await get(preview)).toMatchObject({ available: false })
		configure({ STRIPE_DONATIONS_KEY: 'rk_test_example' })
		expect(await get()).toEqual({ available: false, manageUrl: PORTAL_URL })
		expect(await get(preview)).toMatchObject({ available: true })
	})

	it('neither offers them nor shows a test portal on the real site', async () => {
		configure({ STRIPE_PORTAL_LOGIN_URL: 'https://billing.stripe.com/p/login/test_example' })
		expect(await get()).toEqual({ available: false, manageUrl: null })
	})

	it('reports each problem once, without the key', async () => {
		vi.resetModules()
		const fresh = await import('./+server')
		configure({ STRIPE_DONATIONS_KEY: 'rk_test_example' })
		const event = { url: new URL('https://pauseai.info/api/donate/monthly') } as never
		await fresh.GET(event)
		await fresh.GET(event)
		expect(reportError).toHaveBeenCalledTimes(1)
		expect(String(reportError.mock.calls[0][0])).not.toContain('rk_test_example')
	})

	it('keeps the server running until a problem has been reported', async () => {
		vi.resetModules()
		const fresh = await import('./+server')
		configure({ STRIPE_DONATIONS_KEY: 'rk_test_example' })
		const waitUntil = vi.fn<(work: Promise<unknown>) => void>()
		const platform = { context: { deploy: { context: 'production' }, waitUntil } }
		await fresh.GET({ url: new URL('https://pauseai.info/api/donate/monthly'), platform } as never)
		expect(waitUntil).toHaveBeenCalledTimes(1)
		await waitUntil.mock.calls[0][0]
		expect(flushReports).toHaveBeenCalledTimes(1)
	})

	it('takes a test key only on a dev server, whatever address it is opened on', async () => {
		appEnvironment.dev = true
		configure()
		expect(await get('https://phone.example.ts.net:4130')).toMatchObject({ available: false })
		configure({ STRIPE_DONATIONS_KEY: 'rk_test_example' })
		expect(await get('https://phone.example.ts.net:4130')).toMatchObject({ available: true })
	})
})

describe('POST', () => {
	it('answers 400 to a body that is not a form', async () => {
		configure()
		const url = new URL('https://pauseai.info/api/donate/monthly')
		const request = new Request(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: '{}'
		})
		const response = await POST({ request, url, getClientAddress: () => '192.0.2.1' } as never)
		expect(response.status).toBe(400)
	})

	it('creates a monthly Checkout Session for the amount and answers its URL', async () => {
		configure()
		const { response, body } = await post({ amount: '3500' })
		expect(response.status).toBe(200)
		expect(body).toEqual({ url: CHECKOUT_URL })

		const { url, headers, params } = sentToStripe()
		expect(url).toBe('https://api.stripe.com/v1/checkout/sessions')
		expect(headers.get('authorization')).toBe(`Bearer ${LIVE_KEY}`)
		expect(headers.get('stripe-version')).toMatch(/^\d{4}-\d{2}-\d{2}\.\w+$/)
		expect(params).toEqual({
			mode: 'subscription',
			submit_type: 'donate',
			'line_items[0][quantity]': '1',
			'line_items[0][price_data][currency]': 'eur',
			'line_items[0][price_data][product]': 'prod_monthly',
			'line_items[0][price_data][unit_amount]': '3500',
			'line_items[0][price_data][recurring][interval]': 'month',
			'adaptive_pricing[enabled]': 'false',
			client_reference_id: 'website',
			'subscription_data[metadata][source]': 'website',
			success_url: 'https://pauseai.info/donate/thank-you',
			cancel_url: 'https://pauseai.info/donate?monthly=35'
		})
	})

	it.each(['', '0', '-500', '199', '100001', '35.5', '3500abc', '1e3', '0x1F4', ' 3500', 'NaN'])(
		'refuses the amount %j without calling Stripe',
		async (amount) => {
			configure()
			const { response, body } = await post({ amount })
			expect(response.status).toBe(400)
			expect(body.error).toMatch(/€2 and €1,000/)
			expect(stripe).not.toHaveBeenCalled()
		}
	)

	it('tags the donation with the source from the page link, also after going back', async () => {
		configure()
		await post({ amount: '3550', source: 'newsletter-2026-12-22' })
		expect(sentToStripe().params).toMatchObject({
			client_reference_id: 'newsletter-2026-12-22',
			'subscription_data[metadata][source]': 'newsletter-2026-12-22',
			cancel_url: 'https://pauseai.info/donate?monthly=35.5&source=newsletter-2026-12-22'
		})
	})

	it.each(['recA1b2C3d4E5f6G7', 'memA1b2C3d4E5f6G7h8I9j0K1', 'a b', 'x'.repeat(65)])(
		'takes the donation but not the source %j',
		async (source) => {
			configure()
			expect((await post({ amount: '3500', source })).response.status).toBe(200)
			expect(sentToStripe().params).toMatchObject({
				client_reference_id: 'website',
				'subscription_data[metadata][source]': 'website'
			})
		}
	)

	it('refuses an oversized body before checking anything in it', async () => {
		configure()
		const { response } = await post({ amount: '3500', padding: 'x'.repeat(10_000) })
		expect(response.status).toBe(413)
		expect(verifyTurnstile).not.toHaveBeenCalled()
		expect(stripe).not.toHaveBeenCalled()
	})

	it('ignores a locale the site does not have', async () => {
		configure()
		await post({ amount: '3500', locale: '//evil.example' })
		expect(sentToStripe().params.cancel_url).toBe('https://pauseai.info/donate?monthly=35')
	})

	it('refuses a request with no amount', async () => {
		configure()
		expect((await post({})).response.status).toBe(400)
	})

	it('refuses when monthly donations are not set up', async () => {
		const { response, body } = await post({ amount: '3500' })
		expect(response.status).toBe(503)
		expect(body.error).toBeTruthy()
		expect(stripe).not.toHaveBeenCalled()
	})

	it('refuses a sender who fails the anti-spam check', async () => {
		configure()
		verifyTurnstile.mockResolvedValue({ ok: false, message: 'The anti-spam check failed.' })
		const { response, body } = await post({ amount: '3500' })
		expect(response.status).toBe(403)
		expect(body.error).toMatch(/anti-spam check .* not been charged/)
		expect(stripe).not.toHaveBeenCalled()
	})

	it('keeps the server running until an anti-spam outage has been reported', async () => {
		configure()
		verifyTurnstile.mockResolvedValue({ ok: false, message: 'Spam protection is unavailable.' })
		const waitUntil = vi.fn<(work: Promise<unknown>) => void>()
		const platform = { context: { deploy: { context: 'production' }, waitUntil } }
		await post({ amount: '3500' }, { platform })
		expect(waitUntil).toHaveBeenCalledTimes(1)
		expect(flushReports).toHaveBeenCalledTimes(1)
	})

	it('refuses a filled honeypot', async () => {
		configure()
		expect((await post({ amount: '3500', nickname: 'bot' })).response.status).toBe(403)
		expect(stripe).not.toHaveBeenCalled()
	})

	it('limits how many checkouts one address can open', async () => {
		configure()
		for (let i = 0; i < 10; i++) {
			expect((await post({ amount: '3500' })).response.status).toBe(200)
		}
		const { response, body } = await post({ amount: '3500' })
		expect(response.status).toBe(429)
		expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
		expect(body.error).toBeTruthy()
		expect(stripe).toHaveBeenCalledTimes(10)
		expect((await post({ amount: '3500' }, { address: '192.0.2.2' })).response.status).toBe(200)
	})

	describe('when Stripe fails', () => {
		it('keeps the server running until the failure has been reported', async () => {
			configure()
			stripe.mockRejectedValue(new TypeError('fetch failed'))
			const waitUntil = vi.fn<(work: Promise<unknown>) => void>()
			const platform = { context: { deploy: { context: 'production' }, waitUntil } }
			await post({ amount: '3500' }, { platform })
			expect(waitUntil).toHaveBeenCalledTimes(1)
			expect(flushReports).toHaveBeenCalledTimes(1)
		})

		const failures: [string, () => Promise<Response>][] = [
			['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
			['times out', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
			[
				'refuses the key',
				() =>
					Promise.resolve(
						Response.json(
							{ error: { type: 'invalid_request_error', message: `Invalid key ${LIVE_KEY}` } },
							{ status: 401 }
						)
					)
			],
			['answers something else', () => Promise.resolve(new Response('<html>', { status: 502 }))],
			['answers no URL', () => Promise.resolve(Response.json({ url: null }))],
			[
				'answers an unsafe URL',
				() => Promise.resolve(Response.json({ url: 'javascript:alert(1)' }))
			]
		]
		it.each(failures)('says so readably and reports it if it %s', async (_, answer) => {
			configure()
			stripe.mockImplementation(answer)
			const { response, body } = await post({ amount: '3500' })
			expect(response.status).toBe(503)
			expect(body.error).toMatch(/not been charged/)
			expect(reportError).toHaveBeenCalledTimes(1)
			expect(String(reportError.mock.calls[0][0])).not.toContain(LIVE_KEY)
			expect(JSON.stringify(reportError.mock.calls[0])).not.toContain(LIVE_KEY)
		})
	})
})
