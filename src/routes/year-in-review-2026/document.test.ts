import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { YEAR_IN_REVIEW_PATH as PATH } from '$lib/standalonePages'
import { content } from './content'
import { renderDocument } from './document'
import { pins } from './map'
import { rich } from './rich'

// These run on the real content, so they also check each wording update.
const html = renderDocument()
const head = html.slice(0, html.indexOf('</head>'))
const groups = content.groups.stories.flatMap((story) => story.groups)

describe('year in review 2026', () => {
	it('loads no fonts, styles or scripts from other sites', () => {
		expect(html).not.toMatch(/<(?:script|link rel="(?:stylesheet|preload)")[^>]*https?:/)
		expect(html).not.toMatch(/url\(["']?https?:|googleapis|gstatic/)
	})

	it('has the same language tag as the site, whose search keeps an index for each', () => {
		expect(html).toContain('<html lang="en">')
	})

	it('declares both fonts itself', () => {
		for (const family of ['Saira Condensed', 'Inter'])
			expect(head).toContain(`@font-face{font-family:'${family}'`)
	})

	it('only uses letters the self-hosted fonts cover', () => {
		// Latin and Latin Extended; other scripts (Cyrillic, Greek, Vietnamese...) need their subset added in document.ts.
		const letters = html.match(/\p{L}/gu) ?? []
		expect(letters.filter((c) => !/[a-z\u00aa-\u02ff\u1e00-\u1e9f\u1ef2-\u1eff]/i.test(c))).toEqual(
			[]
		)
	})

	it('uses no relative URLs, which break without a trailing slash', () => {
		const attributes = [...html.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((m) => m[1])
		expect(attributes.length).toBeGreaterThan(0)
		expect(attributes.filter((url) => !/^(?:https?:|mailto:|data:|\/|#)/.test(url))).toEqual([])
	})

	it('uses every supplied image, and none that is missing', () => {
		const used = new Set(
			[...html.matchAll(/\/year-in-review-2026\/img\/([\w.-]+)/g)].map((m) => m[1])
		)
		expect([...used].sort()).toEqual(readdirSync(`static${PATH}/img`).sort())
		expect(existsSync(`static${PATH}/thumb.jpg`)).toBe(true)
	})

	it('credits or captions every photo, and describes it', () => {
		const photos = content.groups.stories
			.flatMap((story) => story.photos)
			.concat(content.moments.items.flatMap((moment) => moment.photos))
			.concat(content.hellos.items.map((hello) => hello.photo))
		expect(photos.filter((photo) => !photo.alt || !photo.caption)).toEqual([])
	})

	it('turns every link into a real one', () => {
		expect(html).not.toMatch(/\]\(/)
	})

	it('has link preview tags', () => {
		const tag = (name: string) =>
			new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`).exec(head)?.[1]
		const url = 'https://pauseai.info/year-in-review-2026'
		expect(head).toContain(`<link rel="canonical" href="${url}">`)
		expect(tag('og:url')).toBe(url)
		expect(tag('og:title')).toMatch(/PauseAI/)
		expect(tag('twitter:title')).toBe(tag('og:title'))
		expect(tag('og:image')).toBe(`${url}/thumb.jpg`)
		expect(tag('twitter:image')).toBe(`${url}/thumb.jpg`)
		expect(tag('description')).toBeTruthy()
		expect(tag('og:description')).toBe(tag('description'))
		expect(tag('twitter:description')).toBe(tag('description'))
	})

	it('has the agreed wording about the Infrastructure team', () => {
		expect(html).toContain(
			'is building and adopting tools to help with activities like tracking interactions with politicians, greeting new members, and making <a href="https://pauseai.info/tools/materials">flyers and posters</a> for their group.'
		)
		expect(html).not.toContain('Zolm')
	})

	it('leaves out the Reuters photo', () => {
		// Mentions of Reuters' coverage stay.
		expect(html).toMatch(/Reuters/)
		expect(html).not.toMatch(/japan-reuters|(?:Photo|Image): Reuters/i)
		expect(existsSync(`static${PATH}/img/japan-reuters.jpg`)).toBe(false)
	})
})

describe('country groups', () => {
	it('add up to the numbers in the headline', () => {
		const isNew = groups.filter((group) => group.isNew)
		expect(content.numbers.items[0].value).toBe(
			`${groups.length - isNew.length} → ${groups.length}`
		)
		expect(content.groups.title).toBe(
			`From ${groups.length - isNew.length} groups to ${groups.length}`
		)
	})

	it('each have a dot on the map', () => {
		expect(Object.keys(pins).sort()).toEqual(groups.map((group) => group.name).sort())
	})

	it('each open a story that exists from a button in the list', () => {
		const list = html.slice(html.indexOf('class="group-list"'), html.indexOf('class="story"'))
		const targets = [...list.matchAll(/popovertarget="([^"]+)"/g)].map((m) => m[1])
		expect(targets).toHaveLength(groups.length)
		for (const id of targets) expect(html.split(`id="${id}"`)).toHaveLength(2)
	})
})

describe('rich', () => {
	it('makes links and italics', () => {
		expect(rich('See [_This_ page](https://a.b/c_d_e) and _that_')).toBe(
			'See <a href="https://a.b/c_d_e"><em>This</em> page</a> and <em>that</em>'
		)
	})

	it('escapes everything else', () => {
		expect(rich('<b> & [x](https://a.b/?c=1&d="2")')).toBe(
			'&lt;b&gt; &amp; <a href="https://a.b/?c=1&amp;d=&quot;2&quot;">x</a>'
		)
	})
})
