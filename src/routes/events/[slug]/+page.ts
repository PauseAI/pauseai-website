import { EVENTS_PREFIX } from '../../[slug]/markdown'
import { loadPost } from '../../[slug]/load-post'
import { isPastEvent } from '../past'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ params: { slug }, depends, data: serverData }) => {
	depends('paraglide:lang')
	const post = await loadPost(EVENTS_PREFIX + slug, serverData)
	return { ...post, isPast: isPastEvent(post.meta.eventStart) }
}
