import { describe, expect, it } from 'vitest'
import type { Signatory } from '$lib/types'
import { newestFirst } from './order'

const row = (name: string, date: string): Signatory => ({
	private: false,
	name,
	country: 'United Kingdom',
	bio: '',
	date
})

describe('newestFirst', () => {
	it('puts the latest signers first', () => {
		const rows = [
			row('Ada Example', '2025-01-02T10:00:00.000Z'),
			row('Ben Example', '2026-12-15T09:00:00.000Z'),
			row('Cleo Example', '2026-03-04T10:00:00.000Z')
		]

		expect(newestFirst(rows).map(({ name }) => name)).toEqual([
			'Ben Example',
			'Cleo Example',
			'Ada Example'
		])
	})

	it('keeps the order of rows signed at the same time, and puts rows without a date last', () => {
		const rows = [
			row('Ada Example', 'not a date'),
			row('Ben Example', '2025-01-02T10:00:00.000Z'),
			row('Cleo Example', '2025-01-02T10:00:00.000Z')
		]

		expect(newestFirst(rows).map(({ name }) => name)).toEqual([
			'Ben Example',
			'Cleo Example',
			'Ada Example'
		])
	})

	it('leaves the list it was given as it was', () => {
		const rows = [row('Ada Example', '2025-01-02'), row('Ben Example', '2026-01-02')]
		newestFirst(rows)
		expect(rows[0].name).toBe('Ada Example')
	})
})

describe('/statement load', () => {
	it('hands the page the list newest first, with its count', async () => {
		const { load } = await import('./+page')
		const signatories = [
			row('Ada Example', '2025-01-02T10:00:00.000Z'),
			row('Ben Example', '2026-12-15T09:00:00.000Z')
		]
		const fetch = () => Promise.resolve(Response.json({ signatories, totalCount: 2 }))

		const data = await load({ fetch, setHeaders: () => {} } as never)

		expect(data).toEqual({ signatories: [signatories[1], signatories[0]], totalCount: 2 })
	})
})
