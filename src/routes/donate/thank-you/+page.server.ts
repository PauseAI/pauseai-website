import { monthlyDonationConfig, monthlyManageUrl } from '$lib/server/monthlyDonation'
import type { PageServerLoad } from './$types'

// Rendered per request, not ahead of time, so the first thing a donor sees already fits `type`.
export const prerender = false

export const load: PageServerLoad = ({ url, platform }) => ({
	oneOff: url.searchParams.get('type') === 'one-off',
	monthlyAvailable: monthlyDonationConfig(url.hostname, platform) !== null,
	manageUrl: monthlyManageUrl(url.hostname, platform)
})
