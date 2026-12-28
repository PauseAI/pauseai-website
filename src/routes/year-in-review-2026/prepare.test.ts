import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import supplied from './index.html?raw'
import { YEAR_IN_REVIEW_PATH as PATH } from '$lib/standalonePages'
import {
	AL_JAZEERA,
	DESCRIPTION,
	preparePage,
	SHARE_IMAGE,
	TITLE,
	X_IMAGE,
	X_TITLE
} from './prepare'

// These run on the real index.html, so they also check each new version of it.
// Stand-ins for the resized photos, which take a while to make.
const photos = Object.keys(import.meta.glob('./img/**/*'))
const resized = Object.fromEntries(
	photos.map((path) => [
		path,
		{
			src: `/large/${path.slice(2)}`,
			srcset: `/small/${path.slice(2)} 320w, /large/${path.slice(2)} 960w`,
			w: 960,
			h: 640
		}
	])
)
const html = preparePage(supplied, resized)
const head = html.slice(0, html.indexOf('</head>'))

describe('year in review 2026', () => {
	it('loads nothing from Google', () => {
		expect(html).not.toMatch(/googleapis|gstatic/)
	})

	it('links to Al Jazeera in one agreed place, and to nothing on Google Drive', () => {
		const links = html.match(/<a\b[^>]*>Al Jazeera[^<]*<\/a>/g) ?? []
		expect(links.length).toBeGreaterThan(0)
		expect(new Set(links)).toEqual(new Set([`<a href="${AL_JAZEERA.href}">${AL_JAZEERA.text}</a>`]))
		expect(supplied + html).not.toContain('drive.google.com')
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

	it('has every photo and flag it uses, and no others', () => {
		const used = [...supplied.matchAll(/["'](img\/[\w/-]+\.\w+)["']/g)].map((m) => `./${m[1]}`)
		expect(used.length).toBeGreaterThan(0)
		expect([...new Set(used)].sort()).toEqual(photos.sort())
		const codes = /"codes": (\{[^}]*\})/.exec(html)?.[1]
		const flags = Object.values(JSON.parse(codes!) as Record<string, string>)
		expect(flags.map((code) => `${code}.png`).sort()).toEqual(
			readdirSync(`static${PATH}/img/flags`).sort()
		)
		expect(readdirSync(`static${PATH}`).sort()).toEqual(
			['img', SHARE_IMAGE.file, X_IMAGE.file].sort()
		)
	})

	it('shows resized photos, loading those below the first screen only when needed', () => {
		const tags = html.match(/<img\b[^>]*src="\/(?:small|large)\/[^>]*>/g) ?? []
		expect(tags.length).toBe(supplied.match(/<img\b[^>]*src="img\/[^"']*"/g)?.length)
		for (const tag of tags) expect(tag).toMatch(/ srcset="[^"]+" sizes="[^"]+"/)
		expect(tags.filter((tag) => !tag.includes('loading="lazy"')).length).toBe(1)
	})

	it('shows a photo that is too small for more than one size', () => {
		const small = { './img/face.jpg': { src: '/face.webp', w: 300, h: 300 } }
		expect(preparePage('<section><img src="img/face.jpg">', small)).toContain(
			'<img src="/face.webp" srcset="/face.webp 300w" sizes="100vw" loading="lazy">'
		)
	})

	it('has originals without metadata, which can hold the place a photo was taken', () => {
		// The repository is public, so this matters although the resized photos have none.
		const withMetadata = photos.filter((path) => {
			const file = readFileSync(new URL(path, import.meta.url), 'latin1')
			return /Exif\0\0|http:\/\/ns\.adobe\.com\/xap|Photoshop 3\.0|eXIf/.test(file)
		})
		expect(withMetadata).toEqual([])
	})

	it('has link preview tags', () => {
		const content = (name: string) =>
			new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(head)?.[1]
		const url = 'https://pauseai.info/year-in-review-2026'
		expect(head).toContain(`<link rel="canonical" href="${url}">`)
		expect(content('og:url')).toBe(url)
		expect(head.match(/<title>.*<\/title>/g)).toEqual([`<title>${TITLE}</title>`])
		expect(content('og:title')).toBe(TITLE)
		expect(content('twitter:title')).toBe(X_TITLE)
		// The name the site's search shows. Without this it would be the heading, which doesn't say what the page is.
		expect(head).toContain(`content="${TITLE}" data-pagefind-meta="title[content]"`)
		expect(content('og:image')).toBe(`${url}/${SHARE_IMAGE.file}`)
		expect(content('twitter:image')).toBe(`${url}/${X_IMAGE.file}`)
		expect(content('description')).toBeTruthy()
		expect(content('og:description')).toBe(content('description'))
		expect(content('twitter:description')).toBe(content('description'))
	})

	it('describes the link preview image as it is', () => {
		const content = (property: string) =>
			new RegExp(`<meta (?:name|property)="${property}" content="([^"]*)"`).exec(head)?.[1]
		expect(content('og:image:alt')).toBe(SHARE_IMAGE.alt)
		expect(content('twitter:image:alt')).toBe(X_IMAGE.alt)
		expect(content('og:image:height')).toBe(String(SHARE_IMAGE.height))
		expect(content('og:image:width')).toBe(String(SHARE_IMAGE.width))
	})

	it.each([SHARE_IMAGE, X_IMAGE])('has the stated size, under 300 KB: $file', (image) => {
		const file = readFileSync(`static${PATH}/${image.file}`)
		// From the JPEG's frame header.
		let at = 2
		while (file[at + 1] < 0xc0 || file[at + 1] > 0xc2) at += 2 + file.readUInt16BE(at + 2)
		expect([file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)]).toEqual([
			image.width,
			image.height
		])
		expect(file.length).toBeLessThan(300_000)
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

	it('keeps each photo credit on one line, unless it is very long', () => {
		// In captions, and in the attributes that sliders and enlarged photos take theirs from.
		expect(supplied.match(/\bPhoto: /g)?.length).toBeGreaterThan(0)
		expect(html).not.toMatch(/\b(?:Photo|Image): [^<".]{1,40}[<".]/)
		expect(html).toContain('London, 21 November. Photo:\u00a0PauseAI\u00a0UK</p>')
		const long = `<small>Photo: ${'a long name '.repeat(5)}</small>`
		expect(preparePage(long, {})).toContain(long)
	})

	it('shows no browser tooltips over the wall photos or the map', () => {
		expect(supplied).not.toMatch(/<figure\b[^>]* title=/)
		expect(supplied.match(/<figure\b[^>]* data-title="[^"]+"/g)?.length).toBeGreaterThan(0)
		// A title straight inside the map would show over all of it. The pins' own are taken out by the page's script.
		expect(supplied).toMatch(/<svg class="gmap"[^>]* aria-label="[^"]+"[^>]*>(?!\s*<title)/)
	})

	it('leaves out the Reuters photo', () => {
		// Mentions of Reuters' coverage stay.
		expect(supplied).not.toMatch(/japan-reuters|(?:Photo|Image): Reuters/i)
		expect(photos).not.toContain('./img/japan-reuters.jpg')
	})
})
