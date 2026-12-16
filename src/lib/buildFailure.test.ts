import { afterEach, describe, expect, it, vi } from 'vitest'
import { BUILD_FAILURE } from './buildFailure.js'
import config from '../../svelte.config.js'

type HttpErrorHandler = (details: { status: number; message: string }) => void
const handleHttpError = (config as { kit: { prerender: { handleHttpError: HttpErrorHandler } } })
	.kit.prerender.handleHttpError

describe('prerender handleHttpError', () => {
	afterEach(() => {
		Reflect.deleteProperty(globalThis, BUILD_FAILURE)
		vi.restoreAllMocks()
	})

	it('only logs a 503 the chapter guard did not cause', () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {})
		handleHttpError({ status: 503, message: '503 /api/donorbox-meter/x' })
		expect(log).toHaveBeenCalledWith('503 /api/donorbox-meter/x')
	})

	it('fails the build once the chapter guard has left its reason', () => {
		Reflect.set(globalThis, BUILD_FAILURE, 'No national chapters to build with')
		expect(() => handleHttpError({ status: 503, message: '503 /press' })).toThrow(
			'No national chapters to build with (503 /press)'
		)
	})
})
