<script lang="ts">
	import '$lib/components/tools/tools.css'
	import { setChapters } from '$lib/materials/chapters'
	import { untrack, type Snippet } from 'svelte'
	import type { LayoutData } from './$types'

	let { children, data }: { children: Snippet; data: LayoutData } = $props()

	// Before the tools render, which read the chapters synchronously. Prerendered, so the data is
	// the same for every page under /tools.
	setChapters(untrack(() => data.chapters))
</script>

<!-- Volunteer tools: unlisted, so kept out of search results (and not in the sitemap, which lists posts only). -->
<svelte:head>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="tools tools-root">
	{@render children()}
</div>

<style>
	/* The tools need more room than the reading column: the preview beside the form. */
	.tools {
		--tools-width: min(64rem, 100dvw - 2 * var(--page-gutter, 1rem));
		width: var(--tools-width);
		margin-inline: calc((100% - var(--tools-width)) / 2);
	}
</style>
