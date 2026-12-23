import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import supplied from './index.html?raw'
import { YEAR_IN_REVIEW_PATH as PATH } from '$lib/standalonePages'
import { DESCRIPTION, preparePage } from './prepare'

// These run on the real index.html, so they also check each new version of it.
const html = preparePage(supplied)
const head = html.slice(0, html.indexOf('</head>'))

describe('year in review 2026', () => {
	it('loads nothing from Google', () => {
		expect(html).not.toMatch(/googleapis|gstatic/)
	})

	it('declares both fonts itself', () => {
		for (const family of ['DM Serif Display', 'Inter'])
			expect(head).toContain(`@font-face{font-family:'${family}'`)
	})

	it('only uses letters the self-hosted fonts cover', () => {
		// Latin and Latin Extended; other scripts (Cyrillic, Greek, Vietnamese...) need their subset added in prepare.ts.
		const letters = html.match(/\p{L}/gu) ?? []
		expect(letters.filter((c) => !/[a-z\u00aa-\u02ff\u1e00-\u1e9f\u1ef2-\u1eff]/i.test(c))).toEqual(
			[]
		)
	})

	it('has no tags left over from the tool it was made with', () => {
		expect(html).not.toMatch(/artifact-thumbnail|claude:/)
	})

	it('uses no relative URLs, which break without a trailing slash', () => {
		// '+ starts a value the page's scripts fill in.
		const attributes = [...html.matchAll(/\b(?:src|href|poster)="([^"]*)"/g)].map((m) => m[1])
		expect(attributes.length).toBeGreaterThan(0)
		expect(attributes.filter((url) => !/^(?:https?:|mailto:|data:|\/|#|$|'\+)/.test(url))).toEqual(
			[]
		)
		expect(html).not.toMatch(/["'(](?:\.\/)?(?:img\/|thumb\.jpg)/)
	})

	it('only refers to images that exist', () => {
		const images = html.match(/\/year-in-review-2026\/[\w/-]+\.(?:jpe?g|png|webp|svg|gif)/g) ?? []
		expect(images.length).toBeGreaterThan(0)
		expect([...new Set(images)].filter((path) => !existsSync(`static${path}`))).toEqual([])
		const codes = /"codes": (\{[^}]*\})/.exec(html)?.[1]
		const flags = Object.values(JSON.parse(codes!) as Record<string, string>)
		expect(flags.filter((code) => !existsSync(`static${PATH}/img/flags/${code}.png`))).toEqual([])
	})

	it('has link preview tags', () => {
		const content = (name: string) =>
			new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`).exec(head)?.[1]
		const url = 'https://pauseai.info/year-in-review-2026'
		expect(head).toContain(`<link rel="canonical" href="${url}">`)
		expect(content('og:url')).toBe(url)
		expect(content('og:title')).toMatch(/PauseAI/)
		expect(content('twitter:title')).toBe(content('og:title'))
		expect(content('og:image')).toBe(`${url}/thumb.jpg`)
		expect(content('twitter:image')).toBe(`${url}/thumb.jpg`)
		expect(content('description')).toBeTruthy()
		expect(content('og:description')).toBe(content('description'))
		expect(content('twitter:description')).toBe(content('description'))
	})

	it("describes itself in the page's own words", () => {
		expect(supplied).toContain(DESCRIPTION)
	})

	it('has the agreed wording about the Infrastructure team', () => {
		expect(supplied).toContain(
			'is building and adopting tools to help with activities like tracking interactions with politicians, greeting new members, and making <a href="https://pauseai.info/tools/materials">flyers and posters</a> for their group.'
		)
		expect(supplied).not.toContain('Zolm')
	})

	it('leaves out the Reuters photo', () => {
		// Mentions of Reuters' coverage stay.
		expect(supplied).not.toMatch(/japan-reuters|(?:Photo|Image): Reuters/i)
		expect(existsSync(`static${PATH}/img/japan-reuters.jpg`)).toBe(false)
	})
})
