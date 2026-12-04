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

const geocodeCache = new Map<string, Coordinate | undefined>()

/**
 * Search Box does not provide Geocoding v5's numeric relevance score. To avoid
 * placing a pin in the wrong city, reject results when its two highest-ranked
 * candidates name different municipalities. Other results use Search Box's
 * ranking, and its geometry coordinates are [longitude, latitude].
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
	if (topCity && runnerUpCity && topCity !== runnerUpCity) {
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

