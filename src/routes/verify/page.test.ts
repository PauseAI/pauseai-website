import { render } from 'svelte/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const page = vi.hoisted(() => ({ url: new URL('https://pauseai.info/verify') }))
const afterNavigate = vi.hoisted(() => vi.fn<(callback: () => void) => void>())
const sentry = vi.hoisted(() => ({ captureException: vi.fn(), captureMessage: vi.fn() }))

vi.mock('$app/state', () => ({ page }))
vi.mock('@sentry/svelte', () => sentry)
vi.mock('$app/navigation', () => ({
	afterNavigate,
	replaceState: () => {},
	pushState: () => {}
}))

const { default: Page } = await import('./+page.svelte')
const { default: SignatureConfirmed } = await import('./SignatureConfirmed.svelte')
const { default: SignupConfirmed } = await import('./SignupConfirmed.svelte')
const { default: LinkProblem } = await import('./LinkProblem.svelte')
const { verifyMessages } = await import('./messages')

/** Runs the page's start-up for `search` as a client navigation would, and lets it settle. */
async function openPage(search: string) {
	page.url = new URL(`https://pauseai.info/verify${search}`)
	// render is lazy: reading body runs the component, which registers its afterNavigate.
	afterNavigate.mockClear()
	// Imported here because the tests below reset modules, the renderer's included.
	const server = await import('svelte/server')
	const { default: OpenedPage } = await import('./+page.svelte')
	void server.render(OpenedPage).body
	const [start] = afterNavigate.mock.calls[0]
	start()
	// A timer runs only once the microtasks of the mocked fetch chain have drained.
	await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('/verify', () => {
	it('confirms without promising the signature is listed yet', () => {
		const { body } = render(SignatureConfirmed)
		expect(body).toMatch(/<h1[^>]*>Your signature is confirmed<\/h1>/)
		expect(body).toMatch(/It\s+will\s+be\s+added\s+to\s+the\s+public\s+list\s+of\s+signatures/)
	})

	it('invites a confirmed signer to join PauseAI and to share the statement', () => {
		const { body } = render(SignatureConfirmed)
		expect(body).toMatch(
			/Get involved[\s\S]*Haven't\s+joined\s+PauseAI\s+yet\?\s+Join\s+to\s+hear\s+about\s+upcoming\s+actions[\s\S]*<a href="\/join"[^>]*>(<!---->)?Join PauseAI/
		)
		expect(body).toMatch(/Spread the word[\s\S]*<button[^>]*>Copy link<\/button>/)
		expect(body).toMatch(/aria-live="polite"/)
	})

	it('tells a confirmed signup they are signed up, and offers no way to sign up again', () => {
		const { body } = render(SignupConfirmed, { props: { messages: verifyMessages.en } })
		expect(body).toMatch(/<h1[^>]*>You're signed up<\/h1>/)
		expect(body).toMatch(
			/Your\s+email\s+is\s+confirmed\.\s+You\s+can\s+go\s+back\s+to\s+our\s+welcome\s+email/
		)
		expect(body).toMatch(/<a href="\/proposal"[^>]*>(<!---->)?what we're calling for/)
		// A sign-up link here gets people signing up twice.
		expect(body).not.toMatch(
			/href="(https:\/\/pauseai\.info)?(\/[a-z]{2})?\/(join|subscribe|action)\b/
		)
	})

	it("says it in the visitor's language, its link included", () => {
		const { body } = render(SignupConfirmed, { props: { messages: verifyMessages.de } })
		expect(body).toMatch(/<h1[^>]*>Deine Anmeldung ist abgeschlossen<\/h1>/)
		expect(body).toMatch(/<a href="\/proposal"[^>]*>(<!---->)?was wir fordern/)
		expect(body).not.toContain('[link]')
	})

	it('server-renders no invite on first load', () => {
		const { body } = render(Page)
		expect(body).toMatch(/Processing your request/)
		expect(body).not.toMatch(/href="\/join"/)
	})

	it.each([
		['missing', /No verification link found/, /opened without a verification link/],
		['notFound', /This link is not valid/, /could not match this link to a signup/]
	] as const)('explains a link problem (%s)', (reason, heading, explanation) => {
		const { body } = render(LinkProblem, { props: { reason, messages: verifyMessages.en } })
		expect(body).toMatch(heading)
		expect(body).toMatch(explanation)
		expect(body).toMatch(/open the link from your email again/)
		expect(body).toMatch(/href="mailto:info@pauseai.info"/)
	})
})

// Vitest fails the run on an unhandled rejection, so every test here also checks there is none.
describe('/verify start-up', () => {
	beforeEach(() => {
		// Each test is a newly opened tab: the page keeps its link in module state.
		vi.resetModules()
		vi.stubGlobal('window', {})
	})

	afterEach(() => {
		vi.unstubAllGlobals()
		sentry.captureException.mockClear()
		sentry.captureMessage.mockClear()
	})

	it.each(['', '?table=statement'])(
		'posts nothing when the link has no key (%j)',
		async (search) => {
			const fetch = vi.fn()
			vi.stubGlobal('fetch', fetch)
			await openPage(search)
			expect(fetch).not.toHaveBeenCalled()
		}
	)

	it('posts the key and token that app.html took out of the address', async () => {
		const fetch = vi.fn().mockResolvedValue(new Response('OK'))
		vi.stubGlobal('fetch', fetch)
		vi.stubGlobal('window', { takenFromAddress: 'verificationKey=abc&token=v1.2.sig' })
		await openPage('?table=join')
		expect(fetch).toHaveBeenCalledOnce()
		const [address, init] = fetch.mock.calls[0] as [string, RequestInit]
		expect(address).toBe('/api/verify')
		expect(init.body).toBe('table=join&verificationKey=abc&token=v1.2.sig')
	})

	it.each(['table=join&click=1', 'table=statement'])(
		'posts nothing on load for a link that needs a click (%s)',
		async (query) => {
			const fetch = vi.fn()
			vi.stubGlobal('fetch', fetch)
			vi.stubGlobal('window', { takenFromAddress: 'verificationKey=abc&token=v1.2.sig' })
			await openPage(`?${query}`)
			expect(fetch).not.toHaveBeenCalled()
		}
	)

	it('confirms in a browser that names no languages', async () => {
		const fetch = vi.fn().mockResolvedValue(new Response('OK'))
		vi.stubGlobal('fetch', fetch)
		vi.stubGlobal('navigator', {})
		await openPage('?verificationKey=abc')
		expect(fetch).toHaveBeenCalledOnce()
	})

	it('posts a member link once, even when the visitor comes back to the page', async () => {
		const fetch = vi.fn().mockResolvedValue(new Response('OK'))
		vi.stubGlobal('fetch', fetch)
		vi.stubGlobal('window', { takenFromAddress: 'verificationKey=abc' })
		await openPage('?table=join')
		await openPage('?table=join')
		expect(fetch).toHaveBeenCalledOnce()
	})

	it('posts a second member link opened in the same tab', async () => {
		const fetch = vi.fn().mockImplementation(() => Promise.resolve(new Response('OK')))
		vi.stubGlobal('fetch', fetch)
		await openPage('?verificationKey=abc')
		await openPage('?verificationKey=def')
		expect(fetch).toHaveBeenCalledTimes(2)
	})

	it.each([400, 404])(
		'handles a %i without an unhandled rejection or a Sentry report',
		async (status) => {
			const fetch = vi.fn().mockResolvedValue(new Response('Record not found', { status }))
			vi.stubGlobal('fetch', fetch)
			await openPage('?verificationKey=abc')
			expect(fetch).toHaveBeenCalledOnce()
			expect(sentry.captureException).not.toHaveBeenCalled()
			expect(sentry.captureMessage).not.toHaveBeenCalled()
		}
	)

	it('reports a gateway error to Sentry once, without an unhandled rejection', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 502 })))
		await openPage('?verificationKey=abc')
		expect(sentry.captureMessage).toHaveBeenCalledOnce()
		expect(sentry.captureMessage).toHaveBeenCalledWith(
			expect.stringContaining('502'),
			expect.objectContaining({ fingerprint: ['verify', 'http', '502'] })
		)
		expect(sentry.captureException).not.toHaveBeenCalled()
	})

	it('reports a failed request to Sentry once, without an unhandled rejection', async () => {
		const error = new TypeError('Failed to fetch')
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error))
		await openPage('?verificationKey=abc')
		expect(sentry.captureException).toHaveBeenCalledOnce()
		expect(sentry.captureException).toHaveBeenCalledWith(error)
	})
})
