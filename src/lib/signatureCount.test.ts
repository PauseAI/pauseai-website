import { describe, expect, it } from 'vitest'
import { hundredBelow } from './signatureCount'

describe('hundredBelow', () => {
	it.each([
		[4588, 4500],
		[4501, 4500],
		[4500, 4400],
		[4499, 4400],
		[101, 100]
	])('gives a hundred that %i is more than', (count, expected) => {
		expect(hundredBelow(count)).toBe(expected)
		expect(count).toBeGreaterThan(expected)
	})

	it.each([undefined, 0, 1, 99, 100, NaN])('gives nothing for %s', (count) => {
		expect(hundredBelow(count)).toBeUndefined()
	})
})
