import { listedChapters } from '$lib/nationalGroups'
import { getNationalGroupsForBuild } from '$lib/server/nationalGroups'
import type { PageServerLoad } from './$types'
import { loadPostAssets } from './load-post.server'

export const load: PageServerLoad = async ({ params: { slug } }) => ({
	...(await loadPostAssets(slug)),
	// The press page's boilerplate gives the number of countries with a chapter
	...(slug === 'press'
		? { nationalChapterCount: listedChapters(await getNationalGroupsForBuild()).length }
		: {})
})
