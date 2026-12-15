import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import FloatingSignButton from './FloatingSignButton.svelte'
import { formIsAbove } from './floatingSign'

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
