import type { PostsApiResponse } from '$api/posts/+server'
import { EVENTS_PREFIX } from '../[slug]/markdown'
import { isPastEvent } from './past'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ fetch }) => {
	const posts = (await (await fetch('/api/posts')).json()) as PostsApiResponse
	const pastEvents = posts
		.filter((post) => post.slug.startsWith(EVENTS_PREFIX) && isPastEvent(post.eventStart))
		// Newest first; ISO dates sort as strings
		.sort((a, b) => (b.eventStart ?? '').localeCompare(a.eventStart ?? ''))
		.map(({ slug, title, eventDates, eventLocation }) => ({
			slug,
			title: title ?? slug,
			eventDates,
			eventLocation
		}))
	return { pastEvents }
}
