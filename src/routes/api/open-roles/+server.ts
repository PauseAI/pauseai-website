import { error, json } from '@sveltejs/kit'
import { getOpenRoles, type OpenRole } from '$lib/server/openRoles'
import { platformWaitUntil } from '$lib/server/platformWaitUntil'
import { flushReports, reportError } from '$lib/server/sentry'
import { generateCacheControlRecord } from '$lib/utils'
import type { RequestHandler } from './$types'

export type OpenRolesApiResponse = OpenRole[]

export const prerender = false

export const GET: RequestHandler = async ({ setHeaders, platform }) => {
	let roles: OpenRole[]
	try {
		roles = await getOpenRoles()
	} catch (e) {
		console.error('Could not read the open roles:', e)
		await reportError(e, { operation: 'getOpenRoles' })
		platformWaitUntil(platform)?.(flushReports())
		error(502, 'Could not read the open roles')
	}
	// The CDN and then the browser can each keep a copy this long, so a change on Workable shows
	// within 10 minutes.
	setHeaders(generateCacheControlRecord({ public: true, maxAge: 5 * 60 }))
	return json(roles satisfies OpenRolesApiResponse)
}
