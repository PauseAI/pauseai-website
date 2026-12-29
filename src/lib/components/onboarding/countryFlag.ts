import { countryCode } from '$lib/eventCountries'

const PIN = '📍'

/** The flag emoji for a country name from COUNTRIES, or a pin where there is none to show. */
export function countryFlag(country: string, userAgent: string): string {
	// Windows has no flag emoji: Chrome and Edge show the letters "AT". Firefox brings its own.
	if (/Windows/.test(userAgent) && !/Firefox/.test(userAgent)) return PIN
	const code = countryCode(country)
	if (!code) return PIN
	// The two letters as regional indicator symbols, which start at U+1F1E6 for A.
	return String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) - 65 + 0x1f1e6))
}
