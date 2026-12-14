import type { SignatoriesApiResponse } from '$api/signatories/+server.js'
import { generateCacheControlRecord } from '$lib/utils'
import { fetchChapterSignatures } from './chapter-signatures'
import type { PageLoad } from './$types'

export const prerender = true // workaround for 500 responses

export const load: PageLoad = async ({ fetch, setHeaders }) => {
	const [response, chapters] = await Promise.all([
		fetch('api/signatories'),
		// Signatures gathered on national chapters' own sites (see chapter-signatures.ts)
		fetchChapterSignatures(fetch)
	])
	const { signatories, totalCount } = (await response.json()) as SignatoriesApiResponse

	setHeaders(generateCacheControlRecord({ public: true, maxAge: 60 * 60 }))

	return {
		signatories: [...signatories, ...chapters.flatMap((c) => c.signatories)],
		totalCount: totalCount + chapters.reduce((sum, c) => sum + c.count, 0),
		chapters: chapters.map(({ name, count }) => ({ name, count }))
	}
}
