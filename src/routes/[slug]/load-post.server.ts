import { getLocale } from '$lib/paraglide/runtime'
import { cssForPost } from './post-css.server'
import { imagesForPost } from './post-images.server'

/** The server load for a markdown post; shared by /[slug], /events/[slug] and /news/[slug] */
export async function loadPostAssets(slug: string) {
	const locale = getLocale()
	const cssUrls = cssForPost(slug, locale)
	const { pictures, banner, metaImageUrl } = await imagesForPost(locale, slug)

	return { cssUrls, pictures, banner, metaImageUrl }
}
