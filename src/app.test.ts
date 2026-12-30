import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

// app.html's Google Tag Manager loader, run as the browser would before the page renders.
const appHtml = readFileSync(new URL('./app.html', import.meta.url), 'utf8')
const loader = /<!-- Google Tag Manager -->\s*<script>([\s\S]*?)<\/script>/.exec(appHtml)?.[1]

type FakeWindow = {
	dataLayer?: unknown[]
	loadGoogleTagManager?: () => void
	googleTagManagerLoaded?: boolean
}

// 'blocked' makes localStorage throw, as where site data is blocked.
function runLoader(stored: string | null) {
	const scripts: { src?: string; async?: boolean }[] = []
	const window: FakeWindow & Record<string, unknown> = {
		document: {
			createElement: () => ({}),
			head: { appendChild: (el: { src?: string }) => scripts.push(el) }
		},
		localStorage: {
			getItem: (key: string) => {
				if (stored === 'blocked') throw new Error('SecurityError')
				return key === 'cookie-consent' ? stored : null
			}
		},
		Date
	}
	window.window = window
	runInNewContext(loader!, window)
	// Plain arrays, so assertions don't depend on the vm context's Arguments objects.
	const dataLayer = () =>
		(window.dataLayer ?? []).map((entry) =>
			Object.prototype.toString.call(entry) === '[object Arguments]'
				? Array.from(entry as ArrayLike<unknown>)
				: entry
		)
	return { window, scripts, dataLayer }
}

describe("app.html's Google Tag Manager loader", () => {
	it('is there', () => {
		expect(loader).toContain('googletagmanager.com/gtm.js?id=GTM-MZS328RW')
	})

	it('has no <noscript> frame: without JavaScript there is no way to consent', () => {
		expect(appHtml).not.toContain('ns.html')
		expect(appHtml).not.toContain('GTM-ABCDEFGH')
	})

	for (const stored of [null, 'declined', 'something else', 'blocked'] as const) {
		it(`loads nothing from Google when the stored choice is ${stored}`, () => {
			const { window, scripts, dataLayer } = runLoader(stored)
			expect(scripts).toEqual([])
			expect(window.googleTagManagerLoaded).toBeFalsy()
			expect(dataLayer()).toEqual([])
		})
	}

	it('loads Google Tag Manager after Accept, with the Consent Mode default first', () => {
		const { scripts, dataLayer } = runLoader('accepted')
		expect(scripts).toHaveLength(1)
		expect(scripts[0].src).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-MZS328RW')
		const denied = {
			ad_storage: 'denied',
			analytics_storage: 'denied',
			ad_user_data: 'denied',
			ad_personalization: 'denied'
		}
		const [first, second, third] = dataLayer()
		expect(JSON.parse(JSON.stringify(first))).toEqual(['consent', 'default', denied])
		// Analytics only: the banner doesn't ask about ads.
		expect(JSON.parse(JSON.stringify(second))).toEqual([
			'consent',
			'update',
			{ analytics_storage: 'granted' }
		])
		expect(third).toMatchObject({ event: 'gtm.js' })
	})

	it('loads Google Tag Manager once when Accept is clicked on the page', () => {
		const { window, scripts } = runLoader(null)
		window.loadGoogleTagManager!()
		window.loadGoogleTagManager!()
		expect(scripts).toHaveLength(1)
		expect(window.googleTagManagerLoaded).toBe(true)
	})

	it('drops events pushed before Accept, so none reach Google', () => {
		const { window, dataLayer } = runLoader(null)
		window.dataLayer!.push({ event: 'banner_dismiss' })
		window.loadGoogleTagManager!()
		expect(dataLayer()).not.toContainEqual({ event: 'banner_dismiss' })
		expect((JSON.parse(JSON.stringify(dataLayer()[0])) as unknown[]).slice(0, 2)).toEqual([
			'consent',
			'default'
		])
	})
})

// app.html's first script, run as the browser would for a page opened at `href`, in a tab whose
// sessionStorage holds `stored`.
function openAt(
	href: string,
	stored: Record<string, string> = {},
	type: string | null = 'navigate'
) {
	const script = appHtml.split('<script>')[1].split('</script>')[0]
	const state = { kept: true }
	const replaceState = vi.fn()
	const store = new Map(Object.entries(stored))
	// The policy tags, and what the address was when the default policy came back.
	let policies = [{ name: 'referrer', content: 'origin' }]
	let addressAtReset: string | undefined
	const address = () =>
		replaceState.mock.calls.length ? String((replaceState.mock.calls[0] as unknown[])[2]) : href
	const window: Record<string, unknown> & { takenFromAddress?: string } = {
		document: {
			querySelector: () => ({ remove: () => (policies = []) }),
			createElement: () => ({}),
			head: {
				appendChild: (tag: { name: string; content: string }) => {
					policies.push(tag)
					addressAtReset = address()
				}
			}
		},
		location: { href },
		history: { state, replaceState },
		sessionStorage: {
			getItem: (key: string) => store.get(key) ?? null,
			setItem: (key: string, value: string) => store.set(key, value),
			removeItem: (key: string) => store.delete(key)
		},
		performance: { getEntriesByType: () => (type ? [{ type }] : []) },
		URL,
		URLSearchParams
	}
	window.window = window
	runInNewContext(script, window)
	return {
		address: address(),
		taken: window.takenFromAddress,
		replaceState,
		state,
		store,
		policies,
		addressAtReset
	}
}

describe("app.html's address script", () => {
	const KEY = 'taken-from-address'

	it('comes before anything that loads or reads the address', () => {
		const first = appHtml.search(/<script|<link|%sveltekit\.head%/)
		expect(appHtml.slice(first).startsWith('<script>')).toBe(true)
		expect(appHtml.indexOf('subscribe-email')).toBeGreaterThan(first)
		expect(appHtml.indexOf('subscribe-email')).toBeLessThan(appHtml.indexOf('</script>'))
	})

	it('keeps the address out of the Referer until it is clean, on every page', () => {
		const policy = appHtml.indexOf('<meta name="referrer" content="origin" />')
		expect(policy).toBeGreaterThan(-1)
		expect(policy).toBeLessThan(appHtml.search(/<script|<link|%sveltekit\.head%/))
		for (const path of ['/subscribe?subscribe-email=ada%40example.org', '/donate']) {
			const { policies, addressAtReset } = openAt(`https://pauseai.info${path}`)
			expect(policies).toEqual([{ name: 'referrer', content: 'strict-origin-when-cross-origin' }])
			expect(addressAtReset).toBe(`https://pauseai.info${path.split('?')[0]}`)
		}
	})

	it.each([
		[
			'/join?collagen_uid_sayno=u1&subscribe-email=ada%40example.org&x002#form',
			'/join?collagen_uid_sayno=u1&x002=#form',
			'subscribe-email=ada%40example.org'
		],
		[
			'/submitted?payment=Yes&prefilled_email=ada%40example.org&client_reference_id=x',
			'/submitted?payment=Yes&client_reference_id=x',
			'prefilled_email=ada%40example.org'
		],
		[
			'/verify?table=join&verificationKey=abc&token=v1.2.sig',
			'/verify?table=join',
			'verificationKey=abc&token=v1.2.sig'
		],
		['/verify?VerificationKey=abc&TOKEN=x', '/verify', 'verificationKey=abc&token=x'],
		// Every copy goes, whatever its spelling, and no question mark is left behind.
		[
			'/de/subscribe?subscribe-email=ada%40example.org&subscribe%2Demail=b%40example.org&Subscribe-Email=c%40example.org',
			'/de/subscribe',
			'subscribe-email=ada%40example.org'
		]
	])('takes details out of %s and keeps them for the page', (from, to, taken) => {
		const page = openAt(`https://pauseai.info${from}`)
		expect(page.address).toBe(`https://pauseai.info${to}`)
		expect(page.taken).toBe(taken)
		expect(page.replaceState.mock.calls[0][0]).toBe(page.state)
	})

	it('leaves the strict policy in place if the address cannot be cleaned', () => {
		const script = appHtml.split('<script>')[1].split('</script>')[0]
		const appendChild = vi.fn()
		const replaceState = () => {
			throw new Error('SecurityError')
		}
		const window: Record<string, unknown> = {
			document: { head: { appendChild } },
			location: { href: 'https://pauseai.info/subscribe?subscribe-email=ada%40example.org' },
			history: { state: null, replaceState },
			URL,
			URLSearchParams
		}
		window.window = window
		expect(() => {
			runInNewContext(script, window)
		}).toThrow('SecurityError')
		expect(appendChild).not.toHaveBeenCalled()
	})

	it.each(['/', '/about', '/verify', '/de/donate', '/submitted'])(
		'removes a signup email from %s, which does not read it, and keeps it nowhere',
		(path) => {
			const page = openAt(`https://pauseai.info${path}?subscribe-email=ada%40example.org`)
			expect(page.address).toBe(`https://pauseai.info${path}`)
			expect(page.taken).toBeUndefined()
			expect(page.store.size).toBe(0)
		}
	)

	it('removes prefilled_email from a page that does not read it, and keeps it nowhere', () => {
		const page = openAt('https://pauseai.info/join?prefilled_email=ada%40example.org')
		expect(page.address).toBe('https://pauseai.info/join')
		expect(page.taken).toBeUndefined()
		expect(page.store.size).toBe(0)
	})

	it('leaves a key or token on other pages alone', () => {
		const href = 'https://pauseai.info/donate?token=x&verificationKey=y'
		const { replaceState, taken, store } = openAt(href)
		expect(replaceState).not.toHaveBeenCalled()
		expect(taken).toBeUndefined()
		expect(store.size).toBe(0)
	})

	it.each(['/de/verify', '/verify/'])('takes the key and token on %s', (path) => {
		const page = openAt(`https://pauseai.info${path}?verificationKey=abc&token=x`)
		expect(page.address).toBe(`https://pauseai.info${path}`)
		expect(page.taken).toBe('verificationKey=abc&token=x')
	})

	it('keeps the details for a reload even without a navigation entry', () => {
		const url = 'https://pauseai.info/verify?verificationKey=abc'
		expect(openAt(url, {}, null).store.get(KEY)).toBe('/verify?verificationKey=abc')
	})

	it('leaves other addresses alone', () => {
		const { taken, replaceState } = openAt('https://pauseai.info/donate?monthly=10')
		expect(replaceState).not.toHaveBeenCalled()
		expect(taken).toBeUndefined()
	})

	it('keeps the details through reloads until the page takes them', () => {
		const first = openAt('https://pauseai.info/verify?table=join&verificationKey=abc')
		const again = openAt(first.address, Object.fromEntries(first.store), 'reload')
		const third = openAt(again.address, Object.fromEntries(again.store), 'back_forward')
		expect(third.taken).toBe('verificationKey=abc')
	})

	it('prefers what the address carries to what was kept', () => {
		const { taken, store } = openAt('https://pauseai.info/verify?verificationKey=new', {
			[KEY]: '/verify?verificationKey=old'
		})
		expect(taken).toBe('verificationKey=new')
		expect(store.get(KEY)).toBe('/verify?verificationKey=new')
	})

	it.each([
		['for another page', '/verify?verificationKey=abc', 'reload'],
		['when the page is opened anew', '/subscribe?subscribe-email=ada%40example.org', 'navigate']
	])('drops what was kept %s', (_, kept, type) => {
		const { taken, store } = openAt('https://pauseai.info/subscribe', { [KEY]: kept }, type)
		expect(taken).toBeUndefined()
		expect(store.size).toBe(0)
	})
})
