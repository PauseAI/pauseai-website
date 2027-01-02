import { beforeEach, describe, expect, it, vi } from 'vitest'

const getOpenRoles = vi.fn<() => Promise<unknown[]>>()
const reportError = vi.fn<(error: unknown, context?: unknown) => Promise<void>>()
const flushReports = vi.fn<() => Promise<void>>()
vi.mock('$lib/server/openRoles', () => ({ getOpenRoles }))
vi.mock('$lib/server/sentry', () => ({ reportError, flushReports }))

const { GET, prerender } = await import('./+server')

const get = async () => {
	const headers: Record<string, string> = {}
	const response = await GET({
		setHeaders: (set: Record<string, string>) => Object.assign(headers, set)
	} as never)
	return { headers, body: await response.json() }
}

beforeEach(() => {
	getOpenRoles.mockReset()
	reportError.mockReset().mockResolvedValue()
	flushReports.mockReset().mockResolvedValue()
	vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GET /api/open-roles', () => {
	it('is read on request, not at build time', () => {
		expect(prerender).toBe(false)
	})

	it('gives the roles, cached for 5 minutes', async () => {
		const roles = [{ title: 'Example Organiser', location: '', department: '', url: 'https://x' }]
		getOpenRoles.mockResolvedValue(roles)
		expect(await get()).toEqual({
			headers: { 'cache-control': 'public, max-age=300' },
			body: roles
		})
	})

	it('answers 502 and reports it when the roles cannot be read', async () => {
		const failure = new Error('offline')
		getOpenRoles.mockRejectedValue(failure)
		await expect(get()).rejects.toMatchObject({ status: 502 })
		expect(reportError).toHaveBeenCalledExactlyOnceWith(failure, { operation: 'getOpenRoles' })
	})
})
