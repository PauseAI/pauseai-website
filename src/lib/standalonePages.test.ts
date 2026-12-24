import { afterEach, expect, it, vi } from 'vitest'
import { isStandalonePage, reloadStandaloneLinks } from './standalonePages'

afterEach(() => {
	vi.unstubAllGlobals()
})

it('knows which paths the client-side router must leave alone', () => {
	expect(isStandalonePage('/year-in-review-2026')).toBe(true)
	expect(isStandalonePage('/year-in-review-2026/')).toBe(true)
	expect(isStandalonePage('/')).toBe(false)
	expect(isStandalonePage('/faq')).toBe(false)
	expect(isStandalonePage('/year-in-review-2026-notes')).toBe(false)
})

it('marks only links to standalone pages on this site for a full load', () => {
	vi.stubGlobal('location', { origin: 'https://pauseai.info' })
	const click = (href: string) => {
		const setAttribute = vi.fn()
		// As browsers give them: empty for a link without an address.
		const { origin, pathname } = href ? new URL(href) : { origin: '', pathname: '' }
		// As from an icon in a link in a web component: icon, link, shadow root, document.
		const path = [
			{ href: { baseVal: '#icon' }, setAttribute: vi.fn() },
			{ href, origin, pathname, setAttribute },
			{},
			{}
		]
		reloadStandaloneLinks({ composedPath: () => path } as unknown as Event)
		return setAttribute.mock.calls
	}
	const marked = [['data-sveltekit-reload', '']]
	expect(click('https://pauseai.info/year-in-review-2026')).toEqual(marked)
	expect(click('https://pauseai.info/year-in-review-2026/?a=b#new')).toEqual(marked)
	expect(click('https://pauseai.info/faq')).toEqual([])
	expect(click('https://example.com/year-in-review-2026')).toEqual([])
	expect(click('mailto:someone@example.com')).toEqual([])
	expect(click('')).toEqual([])
})
