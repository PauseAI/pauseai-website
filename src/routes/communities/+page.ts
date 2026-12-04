import { buildCommunities } from './communities'
import { fetchChapterCommunities } from './chapter-feeds'
import type { PageLoad } from './$types'

// Prerendered: national chapters' feeds are read once per deploy (see chapter-feeds.ts).
export const load: PageLoad = async ({ fetch }) => ({
	communities: buildCommunities(await fetchChapterCommunities(fetch))
})
