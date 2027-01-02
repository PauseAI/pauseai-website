import type { OpenRolesApiResponse } from '$api/open-roles/+server'
import { withAbortAfter } from '$lib/utils'

const TIMEOUT_MS = 8000

/** What the page knows of the open roles */
export type OpenRolesState = OpenRolesApiResponse | 'loading' | 'failed'

/** The open roles, or 'failed' when they can't be read in time */
export async function fetchOpenRoles(): Promise<OpenRolesApiResponse | 'failed'> {
	try {
		return await withAbortAfter(TIMEOUT_MS, async (signal) => {
			const response = await fetch('/api/open-roles', { signal })
			if (!response.ok) throw new Error(`status ${response.status}`)
			return (await response.json()) as OpenRolesApiResponse
		})
	} catch (error) {
		console.error('Error loading the open roles:', error)
		return 'failed'
	}
}
