import type { SignatoriesApiResponse } from '$api/signatories/+server.js'
import { listedChapters } from '$lib/nationalGroups'
import { getNationalGroupsForBuild } from '$lib/server/nationalGroups'
import type { PageServerLoad } from './$types'
import { loadPostAssets } from './load-post.server'

/** How many people have signed the statement, or undefined when that can't be read. */
async function readSignatureCount(fetch: typeof globalThis.fetch): Promise<number | undefined> {
	try {
		const response = await fetch('/api/signatories')
		if (!response.ok) throw new Error(`status ${response.status}`)
		const { totalCount } = (await response.json()) as SignatoriesApiResponse
		return totalCount || undefined
	} catch (e) {
		console.error('Could not read the signature count:', e)
		return undefined
	}
}

export const load: PageServerLoad = async ({ params: { slug }, fetch }) => ({
	...(await loadPostAssets(slug)),
	// The press page's boilerplate and the about page give the number of countries with a chapter
	...(slug === 'press' || slug === 'about'
		? { nationalChapterCount: listedChapters(await getNationalGroupsForBuild()).length }
		: {}),
	...(slug === 'about' ? { signatureCount: await readSignatureCount(fetch) } : {})
})
