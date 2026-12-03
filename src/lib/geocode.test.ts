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
	it('restricts results to the requested countries', async () => {
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Brno, South Moravian, Czech Republic', 1, [16.608, 49.195])])
		)
		await geocodeAll(['Brno'], { countries: 'cz' })
		expect(fetchMock.mock.calls[0][0]).toContain('&country=cz')

		// Distinct strings per test: geocodeAll caches per process.
		await geocodeAll(['Brno, Czechia'])
		expect(fetchMock.mock.calls[1][0]).not.toContain('&country=')
	})

	it('drops a fuzzy match that wandered abroad, as production did', async () => {
		// Without a country restriction, "Dobrá čajovna, Brno" resolved to
		// Dora in Borno state, Nigeria ("Brno" → "Borno") at relevance 0.59;
		// with the Czechia restriction Mapbox only serves in-country matches
		// and the best one scores 0.43, which the threshold rejects.
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Brno, South Moravian, Czech Republic', 0.425926, [16.608, 49.195])])
		)
		const result = await geocodeAll(['Dobrá čajovna, Brno'], { countries: 'cz' })
		expect(result.get('Dobrá čajovna, Brno')).toBeUndefined()
	})

	it('accepts a clear match despite Czech declension', async () => {
		// Czech "Kampa, Praha" resolves to the declined street "Na Kampě".
		fetchMock.mockResolvedValue(
			mapboxResponse([feature('Na Kampě, 118 00 Prague, Czech Republic', 0.84, [14.405, 50.0855])])
		)
		const result = await geocodeAll(['Kampa, Praha'])
		expect(result.get('Kampa, Praha')).toEqual({ latitude: 50.0855, longitude: 14.405 })
	})

	it('still rejects cross-city near-ties', async () => {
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
