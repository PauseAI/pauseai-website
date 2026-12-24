import escapeHtml from 'escape-html'
import { YEAR_IN_REVIEW_PATH as PATH } from '$lib/standalonePages'
import { type Photo, usePhotoSizes } from './photos'
import photosAhead from './photos-ahead.js?raw'
import dmSerifLatin from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2'
import dmSerifLatinExt from '@fontsource/dm-serif-display/files/dm-serif-display-latin-ext-400-normal.woff2'
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'
import interLatinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'

// Absolute even on previews and in dev: social crawlers and canonical links need the live address.
const ORIGIN = 'https://pauseai.info'

/**
 * The link preview image, in static/year-in-review-2026/. Apps keep an image by its address, so a new one needs a new
 * name.
 */
export const SHARE_IMAGE = {
	file: 'share-2026.jpg',
	width: 1200,
	height: 630,
	alt: 'Marchers behind an orange PauseAI banner in London, above the words PauseAI, 2026 in review: A year of firsts'
}

/**
 * The same for X, which lays the page's title over the bottom left of the image: nothing that matters is below the
 * 490th of its 630 rows there.
 */
export const X_IMAGE = {
	file: 'share-2026-x.jpg',
	width: 1200,
	height: 630,
	alt: 'The words PauseAI, 2026 in review: A year of firsts, above marchers behind an orange PauseAI banner in London'
}

/**
 * Where every "Al Jazeera" link on the page goes, whatever index.html says: their own post about the Tokyo march.
 * A link to a version with subtitles needs their permission first.
 */
export const AL_JAZEERA = {
	href: 'https://www.instagram.com/reel/DgnIeHxCsug/',
	text: 'Al Jazeera (in Arabic)'
}

/** Replaces the title in index.html. With X_TITLE, the words match the share images. */
export const TITLE = 'PauseAI 2026 in review: A year of firsts'
/** Shorter, as X lays it over the picture. */
export const X_TITLE = 'PauseAI 2026 in review'

/** Word for word from the page's opening paragraph; prepare.test.ts fails if a new version changes it. */
export const DESCRIPTION =
	"Our first groups in Asia. France's first march. The biggest AI safety protest ever. 15 new country groups, and politicians listening from Bucharest to Canberra."

// Unicode ranges as published by Google Fonts and Fontsource for these subsets.
const LATIN =
	'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT =
	'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'

const fontFace = (family: string, weight: string, src: string, range: string) =>
	`@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${src}) format('woff2');unicode-range:${range}}`

// Inter stops at 700, the heaviest weight the page was designed with: its 800s and 900s render as 700.
const FONTS = [
	fontFace('DM Serif Display', '400', dmSerifLatinExt, LATIN_EXT),
	fontFace('DM Serif Display', '400', dmSerifLatin, LATIN),
	fontFace('Inter', '400 700', interLatinExt, LATIN_EXT),
	fontFace('Inter', '400 700', interLatin, LATIN)
].join('\n')

function headTags() {
	const url = ORIGIN + PATH
	const title = escapeHtml(TITLE)
	const description = escapeHtml(DESCRIPTION)
	return `<link rel="icon" href="/favicon.png">
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PauseAI">
<meta property="og:title" content="${title}" data-pagefind-meta="title[content]">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}/${SHARE_IMAGE.file}">
<meta property="og:image:width" content="${SHARE_IMAGE.width}">
<meta property="og:image:height" content="${SHARE_IMAGE.height}">
<meta property="og:image:alt" content="${escapeHtml(SHARE_IMAGE.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(X_TITLE)}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${url}/${X_IMAGE.file}">
<meta name="twitter:image:alt" content="${escapeHtml(X_IMAGE.alt)}">
<style>
${FONTS}
</style>
`
}

/**
 * Joins the words of a photo credit with non-breaking spaces, so a caption too long for one line breaks before "Photo:".
 * Works for captions the page's scripts fill in as well. A credit over 40 characters may still wrap.
 */
const keepCreditsTogether = (html: string) =>
	html.replace(/\b(?:Photo|Image): [^<".]{1,40}(?=[<".])/g, (credit) =>
		credit.trimEnd().replaceAll(' ', '\u00a0')
	)

/**
 * Turns index.html, kept in the form its author supplies it, into the page we publish. `photos`: see usePhotoSizes.
 */
export function preparePage(supplied: string, photos: Record<string, Photo>) {
	return (
		keepCreditsTogether(usePhotoSizes(supplied, photos))
			.replace(/<link\b[^>]*\brel="artifact-thumbnail"[^>]*>\n?/g, '')
			.replace(/<meta\b[^>]*\bname="claude:[^>]*>\n?/g, '')
			.replace(/<link\b[^>]*\bhref="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g, '')
			// Relative paths would resolve against the site root, as the page's URL has no trailing slash.
			// Also matches paths built in the page's scripts. A <base> tag would break its SVG url(#…) references.
			.replace(/(["'])(?=img\/)/g, `$1${PATH}/`)
			.replace(
				/<a\b[^>]*>Al Jazeera\b[^<]*<\/a>/g,
				`<a href="${AL_JAZEERA.href}">${AL_JAZEERA.text}</a>`
			)
			.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(TITLE)}</title>`)
			.replace('</head>', () => `${headTags()}</head>`)
			.replace('</body>', () => `<script>\n${photosAhead}</script>\n</body>`)
	)
}
