import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { geocodeAll } from './geocode'

function mapboxResponse(features: unknown) {
	return {
		ok: true,
		json: () => Promise.resolve({ features })
	}
}

function feature(
	placeName: string,
	relevance: number,
	center: [number, number],
	context: { id: string; text: string }[] = []
) {
	return { center, relevance, place_name: placeName, text: placeName.split(', ')[0], context }
}

const fetchMock = vi.fn()

beforeEach(() => {
	fetchMock.mockReset()
	vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('geocodeAll', () => {
	// The country restriction itself is applied by Mapbox server-side; the
	// request URL is the only client-side observable, so that is all this
	// test (and any offline test) can verify.
	it('appends the country restriction to the request URL', async () => {
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Brno, South Moravian, Czech Republic', 1, [16.608, 49.195])])
		)
		await geocodeAll(['Brno'], { countries: 'cz' })
		expect(fetchMock.mock.calls[0][0]).toContain('&country=cz')

		// Distinct strings per test: geocodeAll caches per process.
		await geocodeAll(['Brno, Czechia'])
		expect(fetchMock.mock.calls[1][0]).not.toContain('&country=')
	})

	// Client-side guard only: any response whose best feature scores below
	// MIN_RELEVANCE yields no coordinate, whatever Mapbox actually serves.
	it('rejects a response whose best match scores below the relevance threshold', async () => {
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Brno, South Moravian, Czech Republic', 0.425926, [16.608, 49.195])])
		)
		const result = await geocodeAll(['Dobrá čajovna, Brno'], { countries: 'cz' })
		expect(result.get('Dobrá čajovna, Brno')).toBeUndefined()
	})

	it('parses an accepted match into a coordinate', async () => {
		// Czech "Kampa, Praha" resolves to the declined street "Na Kampě".
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Na Kampě, 118 00 Prague, Czech Republic', 0.84, [14.405, 50.0855])])
		)
		const result = await geocodeAll(['Kampa, Praha'])
		// Mapbox feature centers are [longitude, latitude].
		expect(result.get('Kampa, Praha')).toEqual({ latitude: 50.0855, longitude: 14.405 })
	})

	// The NEAR_TIE_GAP ambiguity guard: a runner-up in a different city
	// within 0.05 of the top match means the string is too ambiguous to
	// pin safely, so no coordinate is returned.
	it('rejects cross-city near-ties between top and runner-up', async () => {
		fetchMock.mockResolvedValue(
			mapboxResponse([
				feature(
					'Slovákova 359/10, 602 00 Brno, Czech Republic',
					0.9,
					[16.59, 49.2],
					[{ id: 'place.123', text: 'Brno' }]
				),
				feature(
					'Slovákova 12, 110 00 Prague, Czech Republic',
					0.88,
					[14.4, 50.08],
					[{ id: 'place.456', text: 'Prague' }]
				)
			])
		)
		const result = await geocodeAll(['Slovákova 359/10'])
		expect(result.get('Slovákova 359/10')).toBeUndefined()
	})
})
