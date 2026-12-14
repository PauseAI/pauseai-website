import { getLocale } from '$lib/paraglide/runtime'
import { asError } from '$lib/utils'
import { importMarkdown } from './markdown'

/** The universal load for a markdown post; shared by /[slug], /events/[slug] and /news/[slug] */
export async function loadPost<ServerData>(slug: string, serverData: ServerData) {
	try {
		const locale = getLocale()
		const { default: content, metadata: meta = {} } = await importMarkdown(locale, slug)

		return {
			...serverData,
			content,
			meta,
			slug
		}
	} catch {
		throw asError(404, `Could not find ${slug}`)
	}
}
