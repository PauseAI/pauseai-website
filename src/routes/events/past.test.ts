import { describe, expect, it } from 'vitest'
import { isPastEvent } from './past'

describe('isPastEvent', () => {
	it('counts events that started before today as past', () => {
		expect(isPastEvent('2026-02-23', '2026-12-13')).toBe(true)
	})

	it('keeps events from today on out of the past', () => {
		expect(isPastEvent('2026-12-13', '2026-12-13')).toBe(false)
		expect(isPastEvent('2027-06-21', '2026-12-13')).toBe(false)
	})

	it('treats an event page without a start date as past', () => {
		expect(isPastEvent(undefined, '2026-12-13')).toBe(true)
	})
})
