/**
 * Countries for filtering events on /events and /events/past. An event's countries are ISO 3166-1 alpha-2 codes
 * ("GB"), or ONLINE for an event with no place. An event in several countries (an international day of protests)
 * lists each one.
 */

export const ALL = 'all'
export const ONLINE = 'online'

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

/** "United Kingdom" for "GB"; the code itself if Intl doesn't know it */
export function countryName(code: string): string {
	try {
		return regionNames.of(code.toUpperCase()) ?? code
	} catch {
		return code
	}
}

let codesByName: Map<string, string> | undefined

/** "GB" for "United Kingdom" (Luma's older events only give the country's name); undefined if unknown */
export function countryCode(name: string): string | undefined {
	if (!codesByName) {
		codesByName = new Map()
		const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
		for (const a of letters)
			for (const b of letters) {
				const code = a + b
				// Skip retired codes (DD for Germany, UK for GB): only a code that is its own canonical form
				if (Intl.getCanonicalLocales(`und-${code}`)[0] !== `und-${code}`) continue
				const known = countryName(code)
				// The first code wins: GB before the reserved UK
				if (known !== code && !codesByName.has(known.toLowerCase()))
					codesByName.set(known.toLowerCase(), code)
			}
		codesByName.set('usa', 'US')
		codesByName.set('united states of america', 'US')
		codesByName.set('uk', 'GB')
		// Names that differ between ICU versions or from Luma's spelling
		for (const [name, code] of [
			['turkey', 'TR'],
			['türkiye', 'TR'],
			['czech republic', 'CZ'],
			['czechia', 'CZ'],
			['burma', 'MM'],
			['myanmar (burma)', 'MM'],
			['democratic republic of the congo', 'CD'],
			['republic of the congo', 'CG'],
			['south korea', 'KR'],
			['the netherlands', 'NL']
		])
			codesByName.set(name, code)
	}
	return codesByName.get(name.trim().toLowerCase())
}

export type CountryOption = { value: string; label: string }

/** All countries, Online, then the countries that have events, by name */
export function countryOptions(eventCountries: string[][]): CountryOption[] {
	const codes = new Set(eventCountries.flat().filter((c) => c !== ONLINE))
	const hasOnline = eventCountries.some((countries) => countries.includes(ONLINE))
	return [
		{ value: ALL, label: 'All countries' },
		...(hasOnline ? [{ value: ONLINE, label: 'Online' }] : []),
		...[...codes]
			.map((code) => ({ value: code, label: countryName(code) }))
			.sort((a, b) => a.label.localeCompare(b.label))
	]
}

/** Whether an event with these countries shows under the chosen option (one with none shows under All only) */
export function matchesCountry(countries: string[], selected: string): boolean {
	return selected === ALL || countries.includes(selected)
}

/**
 * Which option to show first: the `?country=` query if given, else the visitor's country, else all. When the chosen
 * country has no events, show all of them and say so (`missing` is the country that had none).
 */
export function initialCountry(
	options: CountryOption[],
	{ query, visitor }: { query?: string | null; visitor?: string | null }
): { selected: string; missing?: string } {
	const wanted = (query || visitor || ALL).trim()
	const normalised = [ALL, ONLINE].includes(wanted.toLowerCase())
		? wanted.toLowerCase()
		: wanted.toUpperCase()
	if (options.some((option) => option.value === normalised)) return { selected: normalised }
	return { selected: ALL, missing: normalised }
}

/** The visitor's country code from /api/geo (Netlify's geolocation; nothing stored), or undefined */
export async function fetchVisitorCountry(
	fetcher: typeof fetch = fetch
): Promise<string | undefined> {
	try {
		const response = await fetcher('/api/geo')
		if (!response.ok) return undefined
		const geo = (await response.json()) as { country?: { code?: string } }
		return geo.country?.code || undefined
	} catch {
		return undefined
	}
}

/** The `?country=` query of the current page, read in the browser (the pages are prerendered) */
export function countryQuery(): string | null {
	return typeof window === 'undefined'
		? null
		: new URL(window.location.href).searchParams.get('country')
}
