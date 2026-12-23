import escapeHtml from 'escape-html'
import { render } from 'svelte/server'
import { YEAR_IN_REVIEW_PATH as PATH } from '$lib/standalonePages'
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'
import interLatinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'
import sairaLatin from '@fontsource/saira-condensed/files/saira-condensed-latin-700-normal.woff2'
import sairaLatinExt from '@fontsource/saira-condensed/files/saira-condensed-latin-ext-700-normal.woff2'
import { content } from './content'
import Page from './Page.svelte'
import script from './page.client.js?raw'
import styles from './page.css?raw'

// Absolute even on previews and in dev: social crawlers and canonical links need the live address.
const ORIGIN = 'https://pauseai.info'

// Unicode ranges as published by Google Fonts and Fontsource for these subsets.
const LATIN =
	'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT =
	'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'

const fontFace = (family: string, weight: string, src: string, range: string) =>
	`@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${src}) format('woff2');unicode-range:${range}}`

const FONTS = [
	fontFace('Saira Condensed', '700', sairaLatinExt, LATIN_EXT),
	fontFace('Saira Condensed', '700', sairaLatin, LATIN),
	fontFace('Inter', '400 700', interLatinExt, LATIN_EXT),
	fontFace('Inter', '400 700', interLatin, LATIN)
].join('\n')

function headTags() {
	const url = ORIGIN + PATH
	const image = `${url}/thumb.jpg`
	const title = escapeHtml(content.title)
	const description = escapeHtml(content.hero.intro)
	return `<title>${title}</title>
<link rel="icon" href="/favicon.png">
<meta name="theme-color" content="#090a15">
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PauseAI">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<link rel="preload" href="${sairaLatin}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${interLatin}" as="font" type="font/woff2" crossorigin>`
}

/** The whole page as one HTML document, with its styles and script inside. */
export function renderDocument() {
	// Svelte's comments mark where its client-side code would attach, and this page has none.
	const body = render(Page).body.replace(/<!--[\s\S]*?-->/g, '')
	// "en" like the rest of the site: its search keeps a separate index for each language tag.
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headTags()}
<style>
${FONTS}
${styles}
</style>
</head>
<body>
${body}
<script type="module">
${script}
</script>
</body>
</html>
`
}
