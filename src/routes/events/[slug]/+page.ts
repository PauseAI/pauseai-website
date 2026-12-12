import { EVENTS_PREFIX } from '../../[slug]/markdown'
import { loadPost } from '../../[slug]/load-post'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ params: { slug }, depends, data: serverData }) => {
	depends('paraglide:lang')
	return loadPost(EVENTS_PREFIX + slug, serverData)
}
