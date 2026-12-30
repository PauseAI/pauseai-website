import { afterEach, describe, expect, it, vi } from 'vitest'
import { takeSubscribeEmail } from './subscribeEmail'

describe('takeSubscribeEmail', () => {
	afterEach(() => vi.unstubAllGlobals())

	it('gives the email once, so a later visit in the same tab starts blank', () => {
		vi.stubGlobal('window', { subscribeEmail: 'ada@example.org' })
		expect(takeSubscribeEmail()).toBe('ada@example.org')
		expect(takeSubscribeEmail()).toBe('')
	})

	it('is blank when the page was opened without one', () => {
		vi.stubGlobal('window', {})
		expect(takeSubscribeEmail()).toBe('')
	})
})
