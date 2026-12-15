<script lang="ts">
	import Image from '$lib/components/images/Image.svelte'
	import NetlifyImage from '$lib/components/images/NetlifyImage.svelte'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { HERO_ORANGE } from '$lib/colors'
	import { SvelteSet } from 'svelte/reactivity'
	import { newsMeta } from './meta'
	import { formatNewsDate } from './news-list'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
	const { title, description } = newsMeta

	// Images are 16:9 (Substack's cover shape): a 12rem thumbnail beside the text, or the full width above the title on
	// phones
	const thumbSizes = '(max-width: 600px) calc(100vw - 2rem), 12rem'
	/** Substack covers that failed in the browser after the build checked them */
	const failedImages = new SvelteSet<string>()
</script>

<PostMeta {title} {description} />

<h1>News</h1>

<p>
	Our newsletter, press releases and statements. <LinkWithoutIcon href="/subscribe">
		Subscribe
	</LinkWithoutIcon> to get the newsletter by email.
</p>

<ul class="news-list">
	{#each data.rows as row (row.href)}
		{@const external = row.source === 'substack'}
		<li>
			<LinkWithoutIcon
				href={row.href}
				class="news-row"
				target={external ? '_blank' : undefined}
				rel={external ? 'noopener noreferrer' : undefined}
			>
				<div class="thumb">
					{#if row.image && !failedImages.has(row.href)}
						{#if external}
							<NetlifyImage
								src={row.image}
								alt=""
								widths={[320, 640, 960]}
								sizes={thumbSizes}
								imgClass="thumb-image"
								onFailed={() => failedImages.add(row.href)}
							/>
						{:else}
							<Image
								picture={row.picture}
								src={row.image}
								alt=""
								class="thumb-image"
								sizes={thumbSizes}
								aspectRatio={16 / 9}
							/>
						{/if}
					{:else}
						<!-- No usable image: the PauseAI symbol -->
						<svg class="symbol" viewBox="0 0 66 66" aria-hidden="true">
							<path
								fill-rule="evenodd"
								clip-rule="evenodd"
								d="M66 33C66 51.2254 51.2254 66 33 66C14.7746 66 0 51.2254 0 33C0 14.7746 14.7746 0 33 0C51.2254 0 66 14.7746 66 33ZM20.7902 18.8101H29.0402V48.1801H20.7902V18.8101ZM44.5504 18.8101H36.3004V48.1801H44.5504V18.8101Z"
								fill={HERO_ORANGE}
							/>
						</svg>
					{/if}
				</div>
				<div class="text">
					<h2 class="row-title toc-exclude">{row.title}</h2>
					<p class="meta">
						<time datetime={row.date}>{formatNewsDate(row.date)}</time>
						{#if external}· Newsletter{/if}
					</p>
					{#if row.subtitle}<p class="subtitle">{row.subtitle}</p>{/if}
				</div>
			</LinkWithoutIcon>
		</li>
	{/each}
</ul>

<style>
	.news-list {
		list-style: none;
		padding: 0;
		margin: 1.5rem 0;
	}

	.news-list li {
		border-bottom: 1px solid color-mix(in srgb, var(--text-subtle) 20%, transparent);
	}

	.news-list :global(.news-row) {
		display: flex;
		gap: 1.25rem;
		align-items: flex-start;
		padding: 1rem 0;
		color: var(--text);
		text-decoration: none;
	}

	.news-list :global(.news-row:hover .row-title) {
		text-decoration: underline;
	}

	.thumb {
		flex: 0 0 12rem;
		aspect-ratio: 16 / 9;
		border-radius: 6px;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		background: color-mix(in srgb, var(--text-subtle) 10%, transparent);
	}

	.thumb :global(picture),
	.thumb :global(.thumb-image) {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center;
	}

	.symbol {
		width: 40%;
		height: auto;
	}

	.text {
		min-width: 0;
	}

	.row-title {
		font-size: 1.15rem;
		margin: 0 0 0.25rem;
	}

	.meta {
		margin: 0;
		color: var(--text-subtle);
		font-size: 0.9em;
	}

	.subtitle {
		margin: 0.35rem 0 0;
		font-size: 0.95rem;
	}

	@media (max-width: 600px) {
		.news-list :global(.news-row) {
			flex-direction: column;
			gap: 0.75rem;
		}

		.thumb {
			flex: none;
			width: 100%;
		}

		.symbol {
			width: 25%;
		}
	}
</style>
