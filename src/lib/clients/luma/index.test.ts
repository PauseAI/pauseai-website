import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import MockAdapter from 'axios-mock-adapter'

describe('luma client', () => {
	beforeEach(() => {
		vi.resetModules()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('sends a request with snake_cased URL parameters to api.lu.ma', async () => {
		const originalCreate = axios.create.bind(axios)
		let mock: MockAdapter
		vi.spyOn(axios, 'create').mockImplementation((...args) => {
			const axios = originalCreate(...args)
			mock = new MockAdapter(axios)
			return axios
		})

		const luma = await import('.')

		mock!.onGet('https://api.lu.ma/calendar/get-items').reply(200)

		await luma.Calendar.getItems({
			calendarApiId: 'abc-123',
			period: 'future',
			paginationLimit: 20
		})

		const request = mock!.history.get[0]
		expect(request.url).toBe('/calendar/get-items')
		expect(request.params).toEqual({
			calendar_api_id: 'abc-123',
			period: 'future',
			pagination_limit: 20
		})
	})

	it('sends an identifying user agent, because Luma throttles client-library user agents', async () => {
		const originalCreate = axios.create.bind(axios)
		let mock: MockAdapter
		vi.spyOn(axios, 'create').mockImplementation((...args) => {
			const axios = originalCreate(...args)
			mock = new MockAdapter(axios)
			return axios
		})

		const luma = await import('.')

		mock!.onGet('https://api.lu.ma/calendar/get-items').reply(200)

		await luma.Calendar.getItems({
			calendarApiId: 'abc-123',
			period: 'future',
			paginationLimit: 20
		})

		const request = mock!.history.get[0]
		expect(request.headers?.['User-Agent']).toBe('PauseAI-Website/1.0 (+https://pauseai.info)')
	})
})

describe('getAllItems', () => {
	beforeEach(() => {
		vi.resetModules()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it("follows Luma's pagination, and stops at the page cap", async () => {
		const originalCreate = axios.create.bind(axios)
		let mock: MockAdapter
		vi.spyOn(axios, 'create').mockImplementation((...args) => {
			const axios = originalCreate(...args)
			mock = new MockAdapter(axios)
			return axios
		})
		const luma = await import('.')
		const page = (n: number) => ({
			entries: [{ api_id: `e${n}` }],
			has_more: true,
			next_cursor: `c${n}`
		})
		mock!
			.onGet('/calendar/get-items')
			.replyOnce(200, page(1))
			.onGet('/calendar/get-items')
			.replyOnce(200, page(2))
			.onGet('/calendar/get-items')
			.replyOnce(200, { entries: [{ api_id: 'e3' }], has_more: false })

		const all = await luma.Calendar.getAllItems('cal-x', 'future', 5)
		expect(all.map((e) => e.api_id)).toEqual(['e1', 'e2', 'e3'])
		expect(mock!.history.get[1].params).toEqual(
			expect.objectContaining({ period: 'future', pagination_cursor: 'c1' })
		)

		mock!.resetHistory()
		mock!.onGet('/calendar/get-items').reply(200, page(9))
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		expect(await luma.Calendar.getAllItems('cal-y', 'future', 2)).toHaveLength(2)
		expect(mock!.history.get).toHaveLength(2)
	})
})
