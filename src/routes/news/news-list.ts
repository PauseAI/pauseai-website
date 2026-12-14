import type { DescriptivePost, LoosePicture } from '$lib/types'
import type { SubstackPost } from '$lib/server/substackArchive'

export type NewsRow = {
	title: string
	subtitle: string
	/** ISO date */
	date: string
	/** /news/<name> (or another site path) for site posts, the Substack post for newsletter issues */
	href: string
	/** Image URL; absent when there's no usable image, and the row shows the PauseAI symbol */
	image?: string
	/** Resolved picture for a site post's local image */
	picture?: LoosePicture | null
	source: 'site' | 'substack'
}

/** Site posts flagged `news: true`, wherever they live (src/posts/news/ or, from the CMS, src/posts/) */
export function siteNewsRows(
	posts: DescriptivePost[],
	resolvePicture: (image: string) => LoosePicture | null
): NewsRow[] {
	return posts
		.filter((post) => post.news && post.date && !Number.isNaN(new Date(post.date).getTime()))
		.map((post) => ({
			title: post.title ?? 'Untitled',
			subtitle: post.description ?? '',
			date: new Date(post.date as string).toISOString(),
			href: `/${post.slug}`,
			image: post.image || undefined,
			picture: post.image ? resolvePicture(post.image) : null,
			source: 'site' as const
		}))
}

export function substackNewsRows(posts: SubstackPost[]): NewsRow[] {
	return posts.map((post) => ({
		title: post.title,
		subtitle: post.subtitle,
		date: post.date,
		href: post.url,
		image: post.image,
		source: 'substack' as const
	}))
}

/** Every row, newest first, each link once (the list is keyed by link) */
export function mergeNewsRows(...lists: NewsRow[][]): NewsRow[] {
	const seen = new Set<string>()
	return lists
		.flat()
		.filter((row) => !seen.has(row.href) && seen.add(row.href))
		.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}

/**
 * The date as written, in UTC: site posts often give a bare date (2026-02-28), which is UTC midnight, so formatting
 * it in the reader's time zone would show the day before west of UTC
 */
export function formatNewsDate(iso: string): string {
	return new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso))
}
