<script lang="ts">
	import type { NewsItem } from '$lib/types'
	import type { NewsApiResponse } from '$api/news/+server'
	import Link from '$lib/components/Link.svelte'
	import NewsCard from '$lib/components/NewsCard.svelte'
	import { onMount } from 'svelte'

	const pageSize = 6
	// Matches the 1/2/3-column grid below so browsers choose thumbnail-sized
	// responsive image variants rather than downloading page-width images.
	const newsCardImageSizes =
		'(max-width: 500px) calc(100vw - 1rem), (max-width: 850px) calc((100vw - 3rem) / 2), 13rem'
	let newsItems: NewsItem[] = $state(Array.from({ length: pageSize }))
	let loading = $state(true)
	let currentPage = $state(1)
	let totalPages = $state(1)

	async function loadPage(page: number) {
		loading = true
		try {
			const response = await fetch(`/api/news?page=${page}&pageSize=${pageSize}`)
			const data = (await response.json()) as NewsApiResponse
			newsItems = data.items
			currentPage = data.page
			totalPages = data.totalPages
		} catch (error) {
			console.error('Failed to load news:', error)
		} finally {
			loading = false
		}
	}

	function goToPage(page: number) {
		if (page >= 1 && page <= totalPages) {
			void loadPage(page)
		}
	}

	onMount(() => void loadPage(1))
</script>

<section class="latest-news" data-pagefind-ignore>
	<h2 class="home-heading toc-exclude">Latest articles</h2>
	<p class="home-subline">News, analysis and open letters from the PauseAI team.</p>

	{#if newsItems.length > 0}
		<div class="news-grid">
			{#each newsItems as item}
				<NewsCard {item} {loading} imageSizes={newsCardImageSizes} />
			{/each}
		</div>

		{#if totalPages > 1}
			<nav class="pagination" aria-label="News pagination">
				<button
					class="page-btn"
					disabled={currentPage <= 1}
					onclick={() => goToPage(currentPage - 1)}
					aria-label="Previous page"
				>
					‹
				</button>

				{#each Array(totalPages) as _, i}
					<button
						class="page-btn"
						class:active={currentPage === i + 1}
						onclick={() => goToPage(i + 1)}
					>
						{i + 1}
					</button>
				{/each}

				<button
					class="page-btn"
					disabled={currentPage >= totalPages}
					onclick={() => goToPage(currentPage + 1)}
					aria-label="Next page"
				>
					›
				</button>
			</nav>
		{/if}
	{/if}

	<p class="all-news">
		<Link href="https://pauseai.substack.com">Read all on Substack</Link>
		<span aria-hidden="true">·</span>
		<!-- The list mixes posts from this site with Substack posts, so /news stays linked too. -->
		<Link href="/news">All news →</Link>
	</p>
</section>

<style>
	.latest-news {
		width: 100%;
		margin: 0 auto;
	}

	.news-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1.5rem;
	}

	.all-news {
		text-align: center;
		margin-top: 1.5rem;
		font-weight: bold;
	}

	.pagination {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		margin-top: 2rem;
	}

	.page-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.2rem;
		height: 2.2rem;
		border: 1px solid var(--text);
		border-radius: 6px;
		background: transparent;
		color: var(--text);
		font-size: 0.95rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			background 0.15s ease,
			color 0.15s ease,
			opacity 0.15s ease;
	}

	.page-btn:hover:not(:disabled):not(.active) {
		background: var(--text);
		color: var(--bg);
	}

	.page-btn.active {
		background: var(--brand);
		border-color: var(--brand);
		color: white;
		font-weight: 700;
	}

	.page-btn:disabled {
		opacity: 0.3;
		cursor: default;
	}

	@media (max-width: 850px) {
		.news-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 500px) {
		.news-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
