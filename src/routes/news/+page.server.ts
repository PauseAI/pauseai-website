import type { PostsApiResponse } from '$api/posts/+server'
import { resolvePicture } from '$lib/image.server'
import { getSubstackPosts } from '$lib/server/substackArchive'
import { mergeNewsRows, siteNewsRows, substackNewsRows } from './news-list'
import type { PageServerLoad } from './$types'

// Read at build time (the page is prerendered), so new Substack posts show after the next deploy. If Substack can't be
// read, the list still has the site's own posts.
export const load: PageServerLoad = async ({ fetch }) => {
	const posts = (await (await fetch('/api/posts')).json()) as PostsApiResponse
	const substack = await getSubstackPosts()
	return {
		rows: mergeNewsRows(siteNewsRows(posts, resolvePicture), substackNewsRows(substack))
	}
}
