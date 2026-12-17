import { getNationalGroupsForBuild } from '$lib/server/nationalGroups'
import type { PageServerLoad } from './$types'

// Prerendered: the page starts from the chapters as they were at the last deploy, and reads the
// list again in the browser
export const load: PageServerLoad = async () => ({
	chapters: await getNationalGroupsForBuild()
})
