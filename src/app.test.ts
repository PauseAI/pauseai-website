import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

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
