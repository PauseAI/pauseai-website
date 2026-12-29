/**
 * Countries for filtering events on /events and /events/past. An event's countries are ISO 3166-1 alpha-2 codes
 * ("GB"), or ONLINE for an event with no place. An event in several countries (an international day of protests)
 * lists each one.
 */

export const ALL = 'all'
export const ONLINE = 'online'
/** For an online event open to all: listed under every country, and under Online */
export const EVERYWHERE = '*'

let regionNames: Intl.DisplayNames | undefined

/** "United Kingdom" for "GB"; the code itself if Intl doesn't know it */
export function countryName(code: string): string {
	try {
		// Not at import: Safari before 14.1 has no Intl.DisplayNames, and the join form imports this file
		regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' })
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
				// Countries only: not retired codes (DD for Germany, UK for GB) or groupings like the EU
				if (!isCountry(code)) continue
				const known = countryName(code)
				// The first code wins: GB before the reserved UK
				if (known !== code && !codesByName.has(known.toLowerCase()))
					codesByName.set(known.toLowerCase(), code)
			}
		codesByName.set('usa', 'US')
		codesByName.set('united states of america', 'US')
		codesByName.set('uk', 'GB')
		// Names that differ between ICU versions, or from the spelling in Luma or the join form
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
			['the netherlands', 'NL'],
			['cabo verde', 'CV'],
			['congo', 'CG'],
			["côte d'ivoire", 'CI'],
			['dr congo', 'CD'],
			['myanmar', 'MM'],
			['palestine', 'PS'],
			['saint kitts & nevis', 'KN'],
			['saint lucia', 'LC'],
			['sao tome & principe', 'ST']
		])
			codesByName.set(name, code)
	}
	return codesByName.get(name.trim().toLowerCase())
}

/** The current code for a region code: UK is GB, DD is DE */
export function canonicalCountry(code: string): string {
	const upper = code.trim().toUpperCase()
	if (!/^[A-Z]{2}$/.test(upper)) return upper
	try {
		return Intl.getCanonicalLocales(`und-${upper}`)[0].slice(4)
	} catch {
		return upper
	}
}

/** Whether a code is a country, not a grouping like EU, UN or the Eurozone, or a private-use code */
export function isCountry(code: string): boolean {
	return (
		/^[A-Z]{2}$/.test(code) &&
		canonicalCountry(code) === code &&
		!['EU', 'EZ', 'UN', 'ZZ', 'AA'].includes(code) &&
		!/^(Q[M-Z]|X[A-Z])$/.test(code) &&
		countryName(code) !== code
	)
}

export type CountryOption = { value: string; label: string }

/** All countries, Online, then the countries that have events, by name */
export function countryOptions(eventCountries: string[][]): CountryOption[] {
	const codes = new Set(eventCountries.flat().filter(isCountry))
	const hasOnline = eventCountries.some(
		(countries) => countries.includes(ONLINE) || countries.includes(EVERYWHERE)
	)
	return [
		{ value: ALL, label: 'All countries' },
		...(hasOnline ? [{ value: ONLINE, label: 'Online' }] : []),
		...[...codes]
			.map((code) => ({ value: code, label: countryName(code) }))
			.sort((a, b) => a.label.localeCompare(b.label))
	]
}

/**
 * Whether an event with these countries shows under the chosen option. One with none shows under All only; one open
 * to all shows under every option.
 */
export function matchesCountry(countries: string[], selected: string): boolean {
	return selected === ALL || countries.includes(selected) || countries.includes(EVERYWHERE)
}

/**
 * Which option to show first: the `?country=` query if given, else the visitor's country, else all. When the chosen
 * country has no events of its own: if some events are open to all, show the country with just those (adding it as an
 * option); otherwise show all events. Either way `missing` names the country that had none.
 */
export function initialCountry(
	options: CountryOption[],
	{
		query,
		visitor,
		openToAll = false
	}: { query?: string | null; visitor?: string | null; openToAll?: boolean }
): { selected: string; missing?: string; extraOption?: CountryOption } {
	const wanted = (query || visitor || ALL).trim()
	const normalised = [ALL, ONLINE].includes(wanted.toLowerCase())
		? wanted.toLowerCase()
		: canonicalCountry(wanted)
	if (options.some((option) => option.value === normalised)) return { selected: normalised }
	if (openToAll && isCountry(normalised))
		return {
			selected: normalised,
			missing: normalised,
			extraOption: { value: normalised, label: countryName(normalised) }
		}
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
