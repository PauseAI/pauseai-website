import { afterEach, describe, expect, it, vi } from 'vitest'
import { takeFromAddress } from './takenFromAddress'

describe('takeFromAddress', () => {
	afterEach(() => vi.unstubAllGlobals())

	it('gives the details once, so a later visit in the same tab starts blank', () => {
		vi.stubGlobal('window', { takenFromAddress: 'subscribe-email=ada%2Bx%40example.org' })
		expect(takeFromAddress().get('subscribe-email')).toBe('ada+x@example.org')
		expect(takeFromAddress().size).toBe(0)
	})

	it('clears the copy kept for a reload', () => {
		const removeItem = vi.fn()
		vi.stubGlobal('window', { takenFromAddress: 'verificationKey=abc' })
		vi.stubGlobal('sessionStorage', { removeItem })
		takeFromAddress()
		expect(removeItem).toHaveBeenCalledWith('taken-from-address')
	})

	it('is empty when the address carried none', () => {
		vi.stubGlobal('window', {})
		expect(takeFromAddress().size).toBe(0)
	})
})
