import { dev } from '$app/environment'
import type { DescriptiveFrontmatterMeta } from '$lib/types'

/** Pages about past events live in src/posts/events/ and are served at /events/<name> */
export const EVENTS_PREFIX = 'events/'
/** Press releases and statements live in src/posts/news/ and are served at /news/<name> */
export const NEWS_PREFIX = 'news/'

/** The subfolder a slug points into ('events' or 'news') and the name inside it, or null for a top-level post */
function splitSubfolder(slug: string): { folder: 'events' | 'news'; name: string } | null {
	for (const [prefix, folder] of [
		[EVENTS_PREFIX, 'events'],
		[NEWS_PREFIX, 'news']
	] as const) {
		if (!slug.startsWith(prefix)) continue
		const name = slug.slice(prefix.length)
		if (name.includes('/')) throw new Error(`Not a page in ${folder}/: ${slug}`)
		return { folder, name }
	}
	return null
}

export type MarkdownModule = {
	default: import('svelte').Component
	metadata: DescriptiveFrontmatterMeta
}

/**
 * Imports the compiled markdown module for a given locale + slug.
 *
 * Shared between `+page.server.ts` (to read `metadata._images` and resolve
 * Picture objects) and `+page.ts` (to render the content). The dynamic
 * import paths are relative to this file's location in `src/routes/[slug]/`.
 */
export async function importMarkdown(locale: string, slug: string): Promise<MarkdownModule> {
	// Vite resolves a variable import one directory level deep, so each subfolder (src/posts/events/, served at
	// /events/<name>, and src/posts/news/, at /news/<name>) needs its own import
	const sub = splitSubfolder(slug)
	// For English (source language), import directly from source
	if (locale === 'en') {
		if (sub?.folder === 'events')
			return (await import(`../../posts/events/${sub.name}.md`)) as MarkdownModule
		if (sub?.folder === 'news')
			return (await import(`../../posts/news/${sub.name}.md`)) as MarkdownModule
		return (await import(`../../posts/${slug}.md`)) as MarkdownModule
	} else {
		try {
			if (sub?.folder === 'events')
				return (await import(
					`../../../l10n-cage/md/${locale}/events/${sub.name}.md`
				)) as MarkdownModule
			if (sub?.folder === 'news')
				return (await import(
					`../../../l10n-cage/md/${locale}/news/${sub.name}.md`
				)) as MarkdownModule
			return (await import(`../../../l10n-cage/md/${locale}/${slug}.md`)) as MarkdownModule
		} catch (error) {
			if (dev) {
				return {
					default: `## Couldn't import translation!\n(This is only tolerated in development mode.)`
				} as unknown as MarkdownModule // The string default doesn't match the SvelteComponent type, but this is a dev-only fallback
			}
			throw error
		}
	}
}
