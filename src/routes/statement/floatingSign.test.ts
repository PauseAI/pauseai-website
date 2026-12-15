import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import FloatingSignButton from './FloatingSignButton.svelte'
import { formIsAbove, isFillable } from './floatingSign'

const entry = (isIntersecting: boolean, bottom: number) => ({
	isIntersecting,
	boundingClientRect: { bottom }
})

describe('formIsAbove', () => {
	it('is true once the form has scrolled up past the top of the window', () => {
		expect(formIsAbove(entry(false, -10))).toBe(true)
	})

	it('is false while any of the form is on screen', () => {
		expect(formIsAbove(entry(true, 300))).toBe(false)
		expect(formIsAbove(entry(true, 5))).toBe(false)
	})

	it('is false before the reader reaches the form (still below the window)', () => {
		expect(formIsAbove(entry(false, 2400))).toBe(false)
	})
})

describe('FloatingSignButton', () => {
	it('is hidden until the browser has seen the form scroll away', () => {
		const { body } = render(FloatingSignButton, { props: { target: undefined } })
		expect(body).not.toContain('Sign the statement')
	})
})

describe('isFillable', () => {
	const field = (overrides: Partial<Parameters<typeof isFillable>[0]> = {}) => ({
		disabled: false,
		tabIndex: 0,
		type: 'text',
		closest: () => null,
		...overrides
	})

	it('accepts an ordinary text field', () => {
		expect(isFillable(field())).toBe(true)
	})

	it('skips the honeypot (out of the tab order, inside aria-hidden)', () => {
		expect(isFillable(field({ tabIndex: -1 }))).toBe(false)
		expect(
			isFillable(field({ closest: (s: string) => (s.includes('aria-hidden') ? {} : null) }))
		).toBe(false)
	})

	it('skips hidden and disabled fields', () => {
		expect(isFillable(field({ type: 'hidden' }))).toBe(false)
		expect(isFillable(field({ disabled: true }))).toBe(false)
	})
})
