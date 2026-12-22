import { json } from '@sveltejs/kit'
import type { DescriptiveFrontmatterMeta, DescriptivePost, StrictPost } from '$lib/types'
import { outcomesMeta } from '../../outcomes/meta'
import { communitiesMeta } from '../../communities/communities'
import { meta as quotesMeta } from '../../quotes/meta'
import { meta as emailBuilderMeta } from '../../email-builder/meta'
import { meta as statementMeta } from '../../statement/meta'
import { meta as contactMeta } from '../../contact-us/meta'
import { meta as linksMeta } from '../../links/meta'
import { meta as matchMeta } from '../../donate/match/meta'
import { eventsMeta, pastEventsMeta } from '../../events/meta'
import { newsMeta } from '../../news/meta'
import type { RequestHandler } from './$types'

export type PostsApiResponse = DescriptivePost[]

/** When adding an extra route, make sure to add the metadata here for SEO purposes */
const hardCodedPages: StrictPost[] = [
	outcomesMeta,
	communitiesMeta,
	quotesMeta,
	emailBuilderMeta,
	statementMeta,
	contactMeta,
	linksMeta,
	matchMeta,
	eventsMeta,
	pastEventsMeta,
	newsMeta
]

function getPosts() {
	let posts: DescriptivePost[] = []

	// Pages about past events live in src/posts/events/ and are served at /events/<name>; press releases and
	// statements live in src/posts/news/ and are served at /news/<name>
	const paths = import.meta.glob(
		['/src/posts/*.md', '/src/posts/events/*.md', '/src/posts/news/*.md'],
		{
			eager: true
		}
	)

	for (const path in paths) {
		const file = paths[path]
		const slug = path.replace(/^\/src\/posts\//, '').replace(/\.md$/, '')

		if (
			file &&
			typeof file === 'object' &&
			'metadata' in file &&
			slug &&
			!slug.startsWith('debug.')
		) {
			const metadata = file.metadata as DescriptiveFrontmatterMeta
			const post = {
				...metadata,
				slug
			}
			posts.push(post)
		}
	}

	posts.push(...hardCodedPages)

	posts = posts.sort(
		(first, second) =>
			(second.date ? new Date(second.date).getTime() : 0) -
			(first.date ? new Date(first.date).getTime() : 0)
	)

	return posts
}

export const GET: RequestHandler = () => {
	const posts = getPosts()
	return json(posts satisfies PostsApiResponse)
}
