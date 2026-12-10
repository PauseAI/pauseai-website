import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { geocodeAll } from './geocode'

function searchBoxResponse(features: unknown) {
	return {
		ok: true,
		json: () => Promise.resolve({ features })
	}
}

function feature(name: string, coordinates: [number, number], city?: string, address?: string) {
	return {
		geometry: { coordinates },
		properties: {
			name,
			full_address: address,
			context: city ? { place: { name: city } } : undefined
		}
	}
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
	it('uses the Search Box forward endpoint and includes the country restriction', async () => {
		fetchMock.mockResolvedValue(searchBoxResponse([feature('Brno', [16.608, 49.195], 'Brno')]))
		await geocodeAll(['Brno'], { countries: 'cz' })
		const url = new URL(String(fetchMock.mock.calls[0][0]))
		expect(url.pathname).toBe('/search/searchbox/v1/forward')
		expect(url.searchParams.get('q')).toBe('Brno')
		expect(url.searchParams.get('country')).toBe('cz')
		expect(url.searchParams.get('limit')).toBe('10')
	})

	it('parses an accepted POI match into a coordinate', async () => {
		fetchMock.mockResolvedValue(
			searchBoxResponse([feature('Municipal Library', [14.405, 50.0855], 'Prague')])
		)
		const result = await geocodeAll(['Municipal Library, Prague'])
		expect(result.get('Municipal Library, Prague')).toEqual({
			latitude: 50.0855,
			longitude: 14.405
		})
	})

	it('rejects top-ranked results from different cities', async () => {
		fetchMock.mockResolvedValue(
			searchBoxResponse([
				feature('Slovákova 359/10', [16.59, 49.2], 'Brno'),
				feature('Slovákova 12', [14.4, 50.08], 'Prague')
			])
		)
		const result = await geocodeAll(['Slovákova 359/10'])
		expect(result.get('Slovákova 359/10')).toBeUndefined()
	})

	it('accepts a runner-up in a district of the winner’s city', async () => {
		fetchMock.mockResolvedValue(
			searchBoxResponse([
				feature(
					'Municipal Library of Prague',
					[14.41739209, 50.08733772],
					'Prague',
					'Mariánské nám. 98/1, 110 00 Prague, Czech Republic'
				),
				feature(
					'Municipal Library of Prague, Dědina branch',
					[14.3091325, 50.0902175],
					'Ruzyně',
					'Ruzyně, Prague 6, Czech Republic'
				)
			])
		)
		const location = 'Municipal Library of Prague, Mariánské nám. 98/1, 110 00 Praha 1'
		const result = await geocodeAll([location])
		expect(result.get(location)).toEqual({ latitude: 50.08733772, longitude: 14.41739209 })
	})

	it('rejects a response without usable coordinates', async () => {
		fetchMock.mockResolvedValue(searchBoxResponse([{}]))
		const result = await geocodeAll(['No coordinates here'])
		expect(result.get('No coordinates here')).toBeUndefined()
	})
})
