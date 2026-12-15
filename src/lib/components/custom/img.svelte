<!-- See docs/image-processing.md for the full image-processing architecture. -->
<script lang="ts">
	import Image from '../images/Image.svelte'
	import { getPostPictures } from '$lib/post-pictures-context.svelte'

	interface Props {
		src: string
		alt: string
		title?: string
	}

	let { src, alt, title }: Props = $props()

	// Server-resolved pictures (from +page.server.ts) avoid bundling the
	// import.meta.glob resolver in the client for markdown images. Images
	// not in the map (e.g. external URLs) render via Image's fallbacks.
	let resolved = $derived(getPostPictures()[src])
	let picture = $derived(resolved?.picture ?? null)
	// Use the Vite-resolved asset URL when available; fall back to the raw
	// src (external URLs or unresolved paths).
	let imgSrc = $derived(resolved?.assetUrl ?? src)
</script>

<!-- A markdown image title (`![alt](src 'Title')`) shows as a caption under the image. -->
{#if title}
	<figure>
		<Image {picture} src={imgSrc} {alt} />
		<figcaption>{title}</figcaption>
	</figure>
{:else}
	<Image {picture} src={imgSrc} {alt} />
{/if}

<style>
	figure {
		margin: 1.5rem 0;
	}

	figcaption {
		margin-top: 0.5rem;
		font-size: 0.9rem;
		font-style: italic;
		opacity: 0.8;
	}
</style>
