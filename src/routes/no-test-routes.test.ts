import { describe, expect, it } from 'vitest'

// Test-only endpoints must not ship to production. Anything a test needs should
// live in the test itself or behind a dev-only guard, not under src/routes.
// Any segment starting with _test is banned on purpose (_test, _testing, ...).
describe('routes', () => {
	it('has no route segments starting with _test', () => {
		const testRoutes = Object.keys(import.meta.glob('/src/routes/**/_test*/**'))
		expect(testRoutes).toEqual([])
	})
})
