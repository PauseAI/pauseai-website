import { afterEach, describe, expect, it, vi } from 'vitest'

const beforeNavigate = vi.hoisted(() => vi.fn<(callback: () => void) => void>())
vi.mock('$app/navigation', () => ({ beforeNavigate }))

const { forgetSubscribeEmailOnNavigate, takeSubscribeEmail } = await import('./subscribeEmail')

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

describe('forgetSubscribeEmailOnNavigate', () => {
	afterEach(() => vi.unstubAllGlobals())

	it('drops an email nothing took once the visitor moves to another page', () => {
		vi.stubGlobal('window', { subscribeEmail: 'ada@example.org' })
		forgetSubscribeEmailOnNavigate()
		expect(window.subscribeEmail).toBe('ada@example.org')
		beforeNavigate.mock.calls[0][0]()
		expect(takeSubscribeEmail()).toBe('')
	})
})
