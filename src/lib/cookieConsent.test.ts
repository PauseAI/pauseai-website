import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('$app/environment', () => ({ browser: true }))

const {
	accept,
	clearGoogleCookies,
	decline,
	googleCookieNames,
	hasUnsavedInput,
	isReloadPending,
	reloadOnNextNavigation,
	storedChoice
} = await import('./cookieConsent')

// A cookie jar that understands enough of document.cookie: name, domain and max-age=0.
function fakeDocument(initial: { name: string; domain?: string }[]) {
	let jar = initial.map((c) => ({ ...c, domain: c.domain?.replace(/^\./, '') }))
	return {
		get cookie() {
			return jar.map((c) => `${c.name}=1`).join('; ')
		},
		set cookie(value: string) {
			const [pair, ...attrs] = value.split(';').map((s) => s.trim())
			const name = pair.split('=')[0]
			const domain = attrs
				.find((a) => a.startsWith('domain='))
				?.slice('domain='.length)
				.replace(/^\./, '')
			if (attrs.includes('max-age=0')) {
				jar = jar.filter((c) => !(c.name === name && c.domain === domain))
			} else {
				jar.push({ name, domain })
			}
		},
		names: () => jar.map((c) => c.name)
	}
}

let storage: Record<string, string>
let doc: ReturnType<typeof fakeDocument>
let win: Partial<Window>

function setup(cookies: { name: string; domain?: string }[] = []) {
	doc = fakeDocument(cookies)
	vi.stubGlobal('document', doc)
}

beforeEach(() => {
	storage = {}
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => storage[k] ?? null,
		setItem: (k: string, v: string) => (storage[k] = v)
	})
	vi.stubGlobal('location', { hostname: 'pauseai.info' })
	win = {}
	vi.stubGlobal('window', win)
	setup()
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('googleCookieNames', () => {
	it("finds GA's cookies and nothing else", () => {
		expect(
			googleCookieNames(
				'geo_country=GB; _ga=GA1.1.1; _ga_VRJ4J53FC8=GS1; _gid=GA1; _gat_UA1=1; _gcl_au=1; _gac_UA1=1; _dc_gtm_UA1=1; x_ga=1; _gcl=1'
			)
		).toEqual(['_ga', '_ga_VRJ4J53FC8', '_gid', '_gat_UA1', '_gcl_au', '_gac_UA1', '_dc_gtm_UA1'])
	})
})

describe('clearGoogleCookies', () => {
	it("deletes GA's cookies on the site's domain and host-only, keeping others", () => {
		setup([
			{ name: '_ga', domain: '.pauseai.info' },
			{ name: '_ga_VRJ4J53FC8', domain: '.pauseai.info' },
			{ name: '_gid' },
			{ name: 'geo_country' }
		])
		clearGoogleCookies()
		expect(doc.names()).toEqual(['geo_country'])
	})

	it('deletes them on parent domains from a subdomain', () => {
		vi.stubGlobal('location', { hostname: 'www.pauseai.info' })
		setup([
			{ name: '_ga', domain: '.pauseai.info' },
			{ name: '_gid', domain: 'www.pauseai.info' }
		])
		clearGoogleCookies()
		expect(doc.names()).toEqual([])
	})
})

describe('storedChoice', () => {
	it('is null until a choice is made', () => {
		expect(storedChoice()).toBeNull()
		storage['cookie-consent'] = 'maybe'
		expect(storedChoice()).toBeNull()
		storage['cookie-consent'] = 'declined'
		expect(storedChoice()).toBe('declined')
	})
})

describe('accept', () => {
	it('stores the choice and loads Google Tag Manager', () => {
		win.loadGoogleTagManager = vi.fn()
		accept()
		expect(storage['cookie-consent']).toBe('accepted')
		expect(win.loadGoogleTagManager).toHaveBeenCalledOnce()
	})

	it('loads nothing where the loader was stripped (embed pages)', () => {
		expect(() => accept()).not.toThrow()
		expect(storage['cookie-consent']).toBe('accepted')
	})
})

describe('decline', () => {
	it('stores the choice and deletes Google cookies, with nothing to reload', () => {
		setup([{ name: '_ga', domain: '.pauseai.info' }])
		win.gtag = vi.fn()
		expect(decline()).toBe(false)
		expect(storage['cookie-consent']).toBe('declined')
		expect(doc.names()).toEqual([])
		expect(win.gtag).not.toHaveBeenCalled()
	})

	it('after Accept: denies consent to the running tags, deletes cookies, asks for a reload', () => {
		setup([
			{ name: '_ga', domain: '.pauseai.info' },
			{ name: '_ga_VRJ4J53FC8', domain: '.pauseai.info' }
		])
		win.googleTagManagerLoaded = true
		win.gtag = vi.fn()
		expect(decline()).toBe(true)
		expect(win.gtag).toHaveBeenCalledWith('consent', 'update', {
			ad_storage: 'denied',
			analytics_storage: 'denied',
			ad_user_data: 'denied',
			ad_personalization: 'denied'
		})
		expect(doc.names()).toEqual([])
	})
})

describe('hasUnsavedInput', () => {
	const root = (controls: object[]) => ({
		querySelectorAll: () => controls as unknown as NodeListOf<Element>
	})

	it('is false for a page as it loaded', () => {
		expect(
			hasUnsavedInput(
				root([
					{ type: 'text', value: '', defaultValue: '' },
					{ type: 'email', value: 'a@b.c', defaultValue: 'a@b.c' },
					{ type: 'checkbox', checked: false, defaultChecked: false },
					{ options: [{ selected: true, defaultSelected: true }] },
					// Set by scripts, not typed: Turnstile's token
					{ type: 'hidden', value: 'token', defaultValue: '' }
				])
			)
		).toBe(false)
	})

	it.each([
		['typed text', { type: 'text', value: 'Ada', defaultValue: '' }],
		['a textarea', { type: 'textarea', value: 'Hi', defaultValue: '' }],
		['a ticked box', { type: 'checkbox', checked: true, defaultChecked: false }],
		[
			'a changed select',
			{
				options: [
					{ selected: false, defaultSelected: true },
					{ selected: true, defaultSelected: false }
				]
			}
		]
	])('is true after %s', (_, control) => {
		expect(hasUnsavedInput(root([control]))).toBe(true)
	})
})

describe('reloadOnNextNavigation', () => {
	it('marks a full load as pending, and makes links do one', () => {
		const setAttribute = vi.fn()
		vi.stubGlobal('document', { ...doc, body: { setAttribute } })
		expect(isReloadPending()).toBe(false)
		reloadOnNextNavigation()
		expect(isReloadPending()).toBe(true)
		expect(setAttribute).toHaveBeenCalledWith('data-sveltekit-reload', '')
	})
})
