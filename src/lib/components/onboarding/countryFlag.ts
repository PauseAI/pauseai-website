import { countryCode } from '$lib/eventCountries'
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill'
import flagFont from 'country-flag-emoji-polyfill/dist/TwemojiCountryFlags.woff2'
import type { CountryChapter } from './chapterShare'

const PIN = '📍'

// Chapters that work across countries though the chapter list gives them one country's code, by the
// name the form gives them: one country's flag would be wrong.
const MULTI_COUNTRY_CHAPTERS = ['PauseAI en Español']

/** The emoji for the box about a country's chapter: its flag, or a pin for one covering several. */
export function chapterIcon(country: string, chapter: CountryChapter | null): string {
	return chapter && (chapter.several || MULTI_COUNTRY_CHAPTERS.includes(chapter.name))
		? PIN
		: countryFlag(country)
}

/** The flag emoji for a country name from COUNTRIES, or a pin where there is none to show. */
export function countryFlag(country: string): string {
	const code = countryCode(country)
	if (!code) return PIN
	// The two letters as regional indicator symbols, which start at U+1F1E6 for A.
	return String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) - 65 + 0x1f1e6))
}

/**
 * Loads a font with only the flags where the browser has none: Windows has no flag emoji, so Chrome
 * and Edge there show the letters "AT". Text gets it through the CSS font "Twemoji Country Flags".
 */
export function loadFlagFont(): void {
	const name = 'Twemoji Country Flags'
	try {
		if (!polyfillCountryFlagEmojis(name, flagFont)) return
		// Loaded ahead of the step that shows a flag, so that the letters don't flash up first.
		document.fonts.load(`1em "${name}"`, '🇦🇹').catch(() => {})
	} catch {
		// It draws on a canvas to find out, which a browser can refuse. The form works without flags.
	}
}
