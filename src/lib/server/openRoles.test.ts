import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getOpenRoles } from './openRoles'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
	fetchMock.mockReset()
	vi.stubGlobal('fetch', fetchMock)
	vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
	vi.unstubAllGlobals()
	vi.restoreAllMocks()
})

/** A made-up role in the shape Workable's public list gives */
const job = (fields: Record<string, unknown> = {}) => ({
	title: 'Example Organiser',
	shortcode: 'ABC123',
	telecommuting: false,
	department: 'Campaigns',
	url: 'https://apply.workable.com/j/ABC123',
	application_url: 'https://apply.workable.com/j/ABC123/apply',
	country: 'United Kingdom',
	city: 'London',
	locations: [{ country: 'United Kingdom', city: 'London', hidden: false }],
	...fields
})

const answer = (body: unknown) => fetchMock.mockResolvedValue(Response.json(body))
const rolesFrom = (...jobs: unknown[]) => {
	answer({ name: 'Example', jobs })
	return getOpenRoles()
}

describe('getOpenRoles', () => {
	it("reads the account's public list, without credentials and with a time limit", async () => {
		const timeout = vi.spyOn(AbortSignal, 'timeout')
		await rolesFrom()
		const [url, init] = fetchMock.mock.calls[0]
		expect(url).toBe('https://www.workable.com/api/accounts/pauseai')
		expect(init?.headers).toBeUndefined()
		expect(init?.signal).toBe(timeout.mock.results[0].value)
	})

	it("gives each role's title, place, department and page, and nothing else", async () => {
		expect(await rolesFrom(job({ description: '<p>Long</p>' }))).toEqual([
			{
				title: 'Example Organiser',
				location: 'London, United Kingdom',
				department: 'Campaigns',
				url: 'https://apply.workable.com/j/ABC123'
			}
		])
	})

	it('gives no roles when none are published', async () => {
		expect(await rolesFrom()).toEqual([])
	})

	it.each<[string, Record<string, unknown>, string]>([
		['a remote role', { telecommuting: true }, 'Remote (London, United Kingdom)'],
		[
			'a remote role whose place is hidden',
			{
				telecommuting: true,
				city: '',
				locations: [{ country: 'France', city: '', hidden: true }]
			},
			'Remote'
		],
		[
			'a role whose place is hidden',
			{ locations: [{ country: 'France', city: 'Paris', hidden: true }] },
			''
		],
		[
			'several places',
			{
				locations: [
					{ country: 'France', city: 'Paris', hidden: false },
					{ country: 'Germany', city: null, hidden: false }
				]
			},
			'Paris, France; Germany'
		],
		['only the documented place fields', { locations: undefined }, 'London, United Kingdom'],
		['no place at all', { locations: [], city: '', country: '' }, '']
	])('describes the place of %s', async (_, fields, location) => {
		expect((await rolesFrom(job(fields)))[0].location).toBe(location)
	})

	it('lists a role once when Workable gives it once for each of its places', async () => {
		const inPlace = (city: string, fields = {}) =>
			job({ locations: [{ country: 'Greece', city, hidden: false }], ...fields })
		const other = { title: 'Other', url: 'https://apply.workable.com/j/OTHER' }
		const roles = await rolesFrom(
			inPlace('Athens'),
			inPlace('Patras', other),
			inPlace('Heraklion'),
			inPlace('Athens')
		)
		expect(roles.map(({ title, location }) => [title, location])).toEqual([
			['Example Organiser', 'Athens, Greece; Heraklion, Greece'],
			['Other', 'Patras, Greece']
		])
	})

	it.each([[''], [null], [undefined], [7]])('takes the department %j as none', async (value) => {
		expect((await rolesFrom(job({ department: value })))[0].department).toBe('')
	})

	it.each([
		['javascript:alert(1)'],
		['http://apply.workable.com/j/ABC123'],
		['https://example.com/j/ABC123'],
		['https://workable.com.example.com/j/ABC123'],
		['https://notworkable.com/j/ABC123'],
		['https://apply.workable.com@example.com/j/ABC123'],
		['https://someone:secret@apply.workable.com/j/ABC123'],
		['//apply.workable.com/j/ABC123'],
		[''],
		[null]
	])('leaves out a role linking to %j', async (url) => {
		expect(await rolesFrom(job({ url }), job({ title: 'Kept' }))).toEqual([
			expect.objectContaining({ title: 'Kept' })
		])
	})

	it.each([['  '], [null], [{}]])('leaves out a role titled %j', async (title) => {
		expect(await rolesFrom(job({ title }), null, job({ title: 'Kept' }))).toHaveLength(1)
	})

	it('fails rather than say there are no roles when it can use none of them', async () => {
		await expect(rolesFrom(job({ url: 'https://example.com' }))).rejects.toThrow()
	})

	it.each([[null], [[]], [{}], [{ jobs: null }], [{ jobs: 'none' }]])(
		'fails on the answer %j',
		async (body) => {
			answer(body)
			await expect(getOpenRoles()).rejects.toThrow()
		}
	)

	it('fails on an error status, a page that is not JSON, and no answer', async () => {
		fetchMock.mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
		await expect(getOpenRoles()).rejects.toThrow('404')
		fetchMock.mockResolvedValueOnce(new Response('<html>'))
		await expect(getOpenRoles()).rejects.toThrow()
		fetchMock.mockRejectedValueOnce(new DOMException('', 'TimeoutError'))
		await expect(getOpenRoles()).rejects.toThrow()
	})
})
