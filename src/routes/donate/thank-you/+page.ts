import type { PageLoad } from './$types'

// Rendered per request, not ahead of time, so the first thing a donor sees already fits `type`.
export const prerender = false

export const load: PageLoad = ({ url }) => ({
	oneOff: url.searchParams.get('type') === 'one-off'
})
