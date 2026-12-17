import { toChapters } from '$lib/materials/chapters'
import { getNationalGroupsForBuild } from '$lib/server/nationalGroups'
import type { LayoutServerLoad } from './$types'

// Prerendered: the tools offer the chapters as they were at the last deploy
export const load: LayoutServerLoad = async () => ({
	chapters: toChapters(await getNationalGroupsForBuild())
})
