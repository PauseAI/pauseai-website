import { dev } from '$app/environment'
import type { DescriptiveFrontmatterMeta } from '$lib/types'

/** Pages about past events live in src/posts/events/ and are served at /events/<name> */
export const EVENTS_PREFIX = 'events/'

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
	// Vite resolves a variable import one directory level deep, so event pages (src/posts/events/, served at
	// /events/<name>) need their own import
	const event = slug.startsWith(EVENTS_PREFIX) ? slug.slice(EVENTS_PREFIX.length) : null
	if (event !== null && event.includes('/')) throw new Error(`Not an event page: ${slug}`)
	// For English (source language), import directly from source
	if (locale === 'en') {
		return (
			event !== null
				? await import(`../../posts/events/${event}.md`)
				: await import(`../../posts/${slug}.md`)
		) as MarkdownModule
	} else {
		try {
			return (
				event !== null
					? await import(`../../../l10n-cage/md/${locale}/events/${event}.md`)
					: await import(`../../../l10n-cage/md/${locale}/${slug}.md`)
			) as MarkdownModule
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
