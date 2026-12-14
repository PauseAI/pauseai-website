import { EVENTS_PREFIX } from '../../[slug]/markdown'
import { loadPostAssets } from '../../[slug]/load-post.server'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params: { slug } }) =>
	loadPostAssets(EVENTS_PREFIX + slug)
