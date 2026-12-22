import { isRedirect } from '@sveltejs/kit'
import { describe, expect, it } from 'vitest'
import { handleRedirects } from './redirects'

/** Where `path` redirects to, and how, or null when it doesn't. */
function redirectOf(path: string, search = ''): { status: number; location: string } | null {
	try {
		handleRedirects(path, () => search)
		return null
	} catch (e) {
		if (!isRedirect(e)) throw e
		return { status: e.status, location: e.location }
	}
}

describe('handleRedirects', () => {
	it('redirects single pages permanently', () => {
		expect(redirectOf('/selfie')).toEqual({ status: 301, location: '/sayno' })
	})

	it("sends the old Australia pages to the matching page on PauseAI Australia's own site", () => {
		const expected = {
			'/australia': 'https://pauseai.org.au/',
			'/australia-detail': 'https://pauseai.org.au/detail/',
			'/australia-progress': 'https://pauseai.org.au/progress/',
			'/australia-wins': 'https://pauseai.org.au/progress/',
			'/australia-story': 'https://pauseai.org.au/'
		}
		for (const [from, location] of Object.entries(expected))
			expect(redirectOf(from), from).toEqual({ status: 301, location })
	})

	it('sends the retired volunteer stipend pages to microgrants, temporarily', () => {
		expect(redirectOf('/volunteer-stipends')).toEqual({ status: 302, location: '/microgrants' })
		expect(redirectOf('/stipends')).toEqual({ status: 302, location: '/microgrants' })
	})

	it('sends past event pages to their new home under /events, for now', () => {
		expect(redirectOf('/2024-may')).toEqual({ status: 302, location: '/events/2024-may' })
		expect(redirectOf('/brussels-ep-protest-2026/')).toEqual({
			status: 302,
			location: '/events/brussels-ep-protest-2026'
		})
		expect(redirectOf('/pauseconlondon26')).toEqual({
			status: 302,
			location: '/events/pausecon-london-2026'
		})
		expect(redirectOf('/2025-feb')).toEqual({ status: 301, location: '/2025-february' })
		expect(redirectOf('/events')).toBeNull()
		expect(redirectOf('/events/2024-may')).toBeNull()
	})

	it('sends press releases and statements to their new home under /news, for now', () => {
		for (const name of [
			'ai-is-not-just-coming-for-your-job',
			'protest-london-feb-2026',
			'statement-sam-altman-attack-2026',
			'uk-technology-secretary'
		]) {
			expect(redirectOf(`/${name}`), name).toEqual({ status: 302, location: `/news/${name}` })
			expect(redirectOf(`/news/${name}`), `/news/${name}`).toBeNull()
		}
		expect(redirectOf('/news')).toBeNull()
		// The campaign page with a similar name stays where it is
		expect(redirectOf('/ai-not-just-coming-for-your-job')).toBeNull()
	})

	it('sends the retired US event pages to US take action for now', () => {
		for (const from of [
			'/openai-protest',
			'/nyc-un-vigil',
			'/2023-july-nyc',
			'/2024-february',
			'/stop-the-ai-race-march',
			'/nyc-action',
			'/unprotest',
			'/pghflyer'
		])
			expect(redirectOf(from), from).toEqual({ status: 302, location: '/us-take-action' })
	})

	it('redirects single pages with a trailing slash too', () => {
		expect(redirectOf('/australia/')).toEqual({ status: 301, location: 'https://pauseai.org.au/' })
		expect(redirectOf('/selfie/')).toEqual({ status: 301, location: '/sayno' })
		expect(redirectOf('/see-why/')).toEqual(expect.objectContaining({ status: 302 }))
		expect(redirectOf('/')).toBeNull()
	})

	it('moves the collateral maker to the materials maker, keeping subpaths and the query string', () => {
		expect(redirectOf('/tools/collateral')).toEqual({ status: 301, location: '/tools/materials' })
		expect(redirectOf('/tools/collateral/', '?utm_source=qr')).toEqual({
			status: 301,
			location: '/tools/materials/?utm_source=qr'
		})
		expect(redirectOf('/tools/collateral/anything/else', '?a=1&b=2')).toEqual({
			status: 301,
			location: '/tools/materials/anything/else?a=1&b=2'
		})
	})

	it('moves /match to /donate/match, keeping the source in the query string', () => {
		expect(redirectOf('/match')).toEqual({ status: 301, location: '/donate/match' })
		expect(redirectOf('/match', '?source=x-test')).toEqual({
			status: 301,
			location: '/donate/match?source=x-test'
		})
		expect(redirectOf('/donate/match')).toBeNull()
	})

	it("doesn't read the query string unless a section redirect matches, as prerendered pages can't", () => {
		const search = () => {
			throw new Error('read the query string')
		}
		expect(() => handleRedirects('/tools/materials', search)).not.toThrow()
		expect(() => handleRedirects('/selfie', search)).toThrow(
			expect.objectContaining({ status: 301 })
		)
	})

	it('leaves other paths alone, including ones that only start the same way', () => {
		expect(redirectOf('/tools/materials')).toBeNull()
		expect(redirectOf('/tools/collateral-old')).toBeNull()
		expect(redirectOf('/tools')).toBeNull()
	})
})
