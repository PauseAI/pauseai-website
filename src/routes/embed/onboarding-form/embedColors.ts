import { contrastOf, hexToRgb, luminance, type Rgb } from '$lib/materials/contrast'

/** --bg-subtle of the light theme, which embeds are locked to (styles.css). */
const DEFAULT_CARD: Rgb = [255, 231, 204]
/** WCAG AA for text. */
const MIN_CONTRAST = 4.5
/** Opacity of the faintest text on the card, which is black (OnboardingFlow.svelte). Lower
    this if any text there gets fainter. */
const FADED_TEXT_OPACITY = 0.7

/** The param as #rrggbb, or null. */
function hexParam(params: URLSearchParams, name: string): string | null {
	const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(params.get(name)?.trim() ?? '')?.[1]
	if (!hex) return null
	return `#${hex.length === 3 ? hex.replace(/./g, '$&$&') : hex}`.toLowerCase()
}

function contrast(a: Rgb, b: Rgb): number {
	return contrastOf(luminance(a), luminance(b))
}

function background(params: URLSearchParams): string {
	const value = params.get('bg')?.trim() ?? ''
	if (/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
		return value.startsWith('#') ? value : `#${value}`
	}
	return /^[a-z]{1,30}$/i.test(value) ? value : ''
}

/**
 * CSS declarations for the colours a host page sets with ?bg=, ?accent= and ?card=
 * (docs/ONBOARDING_EMBED.md). Only a hex value or, for bg, a bare colour name gets
 * through, which keeps arbitrary CSS out of the page. An accent or card that would make
 * the form hard to read is left out, so the default shows.
 */
export function embedColors(params: URLSearchParams): string {
	const declarations: string[] = []
	const bg = background(params)
	if (bg) declarations.push(`background-color:${bg}`)

	let onCard = DEFAULT_CARD
	const card = hexParam(params, 'card')
	const cardRgb = card && hexToRgb(card)
	if (cardRgb) {
		const fadedText = cardRgb.map((c) => c * (1 - FADED_TEXT_OPACITY)) as Rgb
		if (contrast(fadedText, cardRgb) >= MIN_CONTRAST) {
			declarations.push(`--bg-subtle:${card}`)
			onCard = cardRgb
		}
	}

	// Text and borders on the card, and the button behind its white text. The card is never
	// lighter than white, so an accent that passes against the card passes against white too.
	const accent = hexParam(params, 'accent')
	const accentRgb = accent && hexToRgb(accent)
	if (accentRgb && contrast(accentRgb, onCard) >= MIN_CONTRAST) {
		declarations.push(`--brand:${accent}`, `--brand-subtle:${accent}`)
	}
	return declarations.join(';')
}
