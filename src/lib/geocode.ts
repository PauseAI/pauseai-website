import { MAPBOX_KEY } from '../routes/communities/constants.js'

export type Coordinate = { latitude: number; longitude: number }

function geocodeUrl(searchText: string, countries?: string): string {
	const params = new URLSearchParams({ q: searchText, access_token: MAPBOX_KEY, limit: '10' })
	if (countries) params.set('country', countries)
	return `https://api.mapbox.com/search/searchbox/v1/forward?${params}`
}

interface SearchBoxFeature {
	geometry?: { coordinates?: [number, number] }
	properties?: {
		name?: string
		full_address?: string
		place_formatted?: string
		context?: {
			place?: { name?: string }
			locality?: { name?: string }
			district?: { name?: string }
			region?: { name?: string }
		}
	}
}

interface SearchBoxResponse {
	features?: SearchBoxFeature[]
}

function cityOf(feature: SearchBoxFeature): string | undefined {
	const context = feature.properties?.context
	return context?.place?.name ?? context?.locality?.name ?? context?.district?.name
}

/**
 * Everything Mapbox says about where a feature sits. Formatted addresses
 * append the enclosing municipalities ("Ruzyně, Prague 6, ..."), so a district
 * result still names the city it belongs to.
 */
function areaText(feature: SearchBoxFeature): string {
	const properties = feature.properties
	const context = properties?.context
	return [
		properties?.full_address,
		properties?.place_formatted,
		context?.place?.name,
		context?.locality?.name,
		context?.district?.name,
		context?.region?.name
	]
		.filter((part): part is string => !!part)
		.join(' ')
		.toLowerCase()
}

function liesWithin(feature: SearchBoxFeature, city: string): boolean {
	const escaped = city.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	return new RegExp(`\\b${escaped}\\b`).test(areaText(feature))
}

/**
 * Mapbox models city districts and outlying branches as places of their own
 * (Prague's Ruzyně library, Brno's Veveří faculty), so two candidates naming
 * different places still describe one municipality when either one's formatted
 * address or region names the other's city.
 */
function sameMunicipality(
	top: SearchBoxFeature,
	topCity: string,
	runnerUp: SearchBoxFeature,
	runnerUpCity: string
): boolean {
	return topCity === runnerUpCity || liesWithin(runnerUp, topCity) || liesWithin(top, runnerUpCity)
}

const geocodeCache = new Map<string, Coordinate | undefined>()

/**
 * Search Box does not provide Geocoding v5's numeric relevance score. To avoid
 * placing a pin in the wrong city, reject results when its two highest-ranked
 * candidates are municipalities of their own rather than one city's districts.
 * Other results use Search Box's ranking, and its geometry coordinates are
 * [longitude, latitude].
 */
function pickCoordinate(location: string, data: SearchBoxResponse): Coordinate | undefined {
	const features = data.features ?? []
	const top = features[0]
	const coordinates = top?.geometry?.coordinates
	if (!coordinates || coordinates.length < 2) {
		console.warn(`Mapbox Search Box matched no usable location for "${location}"`)
		return undefined
	}

	const runnerUp = features[1]
	const topCity = top ? cityOf(top) : undefined
	const runnerUpCity = runnerUp ? cityOf(runnerUp) : undefined
	if (
		top &&
		runnerUp &&
		topCity &&
		runnerUpCity &&
		!sameMunicipality(top, topCity, runnerUp, runnerUpCity)
	) {
		console.warn(
			`Mapbox Search Box ambiguous: "${location}" matched "${topCity}" and "${runnerUpCity}"; dropping all matches`
		)
		return undefined
	}

	return { latitude: coordinates[1], longitude: coordinates[0] }
}

/**
 * Resolves free-form locations, including points of interest, through Mapbox
 * Search Box. Uncached locations are fetched in parallel. Results — hits and
 * failures alike — are cached per calendar process, so recurring events do
 * not repeatedly call the API and unresolvable strings cannot exhaust it.
 */
export async function geocodeAll(
	locations: string[],
	options?: { countries?: string }
): Promise<Map<string, Coordinate | undefined>> {
	const results = new Map<string, Coordinate | undefined>()
	const countries = options?.countries
	const pending = [...new Set(locations)].filter((location) => {
		if (geocodeCache.has(location)) {
			results.set(location, geocodeCache.get(location))
			return false
		}
		return true
	})
	await Promise.all(
		pending.map(async (location) => {
			let coordinate: Coordinate | undefined
			try {
				const response = await fetch(geocodeUrl(location, countries))
				if (response.ok) {
					coordinate = pickCoordinate(location, (await response.json()) as SearchBoxResponse)
				} else {
					console.warn(`Mapbox Search Box failed with HTTP ${response.status}: "${location}"`)
				}
			} catch (error) {
				console.warn(`Mapbox Search Box failed: "${location}"`, error)
			}
			geocodeCache.set(location, coordinate)
			results.set(location, coordinate)
		})
	)
	return results
}
