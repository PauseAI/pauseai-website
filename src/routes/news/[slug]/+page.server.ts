import { NEWS_PREFIX } from '../../[slug]/markdown'
import { loadPostAssets } from '../../[slug]/load-post.server'
import type { EntryGenerator, PageServerLoad } from './$types'

// Prerender every page in src/posts/news/, not only those the /news list links to (it lists `news: true` posts)
export const entries: EntryGenerator = () =>
	Object.keys(import.meta.glob('/src/posts/news/*.md')).map((path) => ({
		slug: path.replace(/^\/src\/posts\/news\//, '').replace(/\.md$/, '')
	}))

export const load: PageServerLoad = async ({ params: { slug } }) =>
	loadPostAssets(NEWS_PREFIX + slug)
