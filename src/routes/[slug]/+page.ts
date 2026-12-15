import type { PageLoad } from './$types'
import { loadPost } from './load-post'

export const load: PageLoad = async ({ params: { slug }, depends, data: serverData }) => {
	depends('paraglide:lang')
	return loadPost(slug, serverData)
}
