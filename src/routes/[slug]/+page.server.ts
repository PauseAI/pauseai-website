import type { PageServerLoad } from './$types'
import { loadPostAssets } from './load-post.server'

export const load: PageServerLoad = async ({ params: { slug } }) => loadPostAssets(slug)
