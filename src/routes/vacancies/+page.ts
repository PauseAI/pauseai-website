import { loadPost } from '../[slug]/load-post'
import type { PageLoad } from './$types'

// The page's text is the post src/posts/vacancies.md, so that it can be edited in the CMS
export const load: PageLoad = async ({ depends, data: serverData }) => {
	depends('paraglide:lang')
	return loadPost('vacancies', serverData)
}
