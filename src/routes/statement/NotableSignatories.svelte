<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left'
	import ChevronRight from '@lucide/svelte/icons/chevron-right'
	import { notableSignatories, type NotableSignatory } from './notable'

	let { signatories = notableSignatories }: { signatories?: NotableSignatory[] } = $props()
	const headingId = $props.id()

	let track = $state<HTMLUListElement>()
	let atStart = $state(true)
	let atEnd = $state(false)

	function updateEnds() {
		if (!track) return
		atStart = track.scrollLeft <= 1
		atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1
	}

	/** Scrolls by one card (its width plus the gap); scroll-snap lines it up. */
	function step(direction: 1 | -1) {
		if (!track) return
		const card = track.querySelector('li')
		const gap = parseFloat(getComputedStyle(track).columnGap) || 0
		const distance = card ? card.getBoundingClientRect().width + gap : track.clientWidth
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
		track.scrollBy({ left: direction * distance, behavior: reduceMotion ? 'auto' : 'smooth' })
	}

	$effect(() => {
		if (!track) return
		updateEnds()
		const observer = new ResizeObserver(updateEnds)
		observer.observe(track)
		return () => observer.disconnect()
	})
</script>

{#if signatories.length > 0}
	<section class="notable" aria-labelledby={headingId} data-pagefind-ignore>
		<div class="header">
			<h2 id={headingId}>Notable signatories ({signatories.length})</h2>
			<div class="arrows">
				<button
					type="button"
					aria-label="Previous notable signatories"
					aria-controls="{headingId}-track"
					disabled={atStart}
					onclick={() => step(-1)}
				>
					<ChevronLeft size={20} aria-hidden="true" />
				</button>
				<button
					type="button"
					aria-label="Next notable signatories"
					aria-controls="{headingId}-track"
					disabled={atEnd}
					onclick={() => step(1)}
				>
					<ChevronRight size={20} aria-hidden="true" />
				</button>
			</div>
		</div>
		<!-- Focusable so keyboard users can scroll it with the arrow keys. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<ul
			id="{headingId}-track"
			bind:this={track}
			onscroll={updateEnds}
			tabindex="0"
			aria-labelledby={headingId}
		>
			{#each signatories as { name, country, distinction, affiliation }}
				<li>
					<h3 class="name toc-exclude">{name}</h3>
					<p class="distinction">{distinction}</p>
					{#if affiliation}
						<p class="affiliation" title={affiliation}>{affiliation}</p>
					{/if}
					<p class="country">{country}</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.notable {
		margin: 1.5rem 0 2rem;
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.75rem;
	}

	h2 {
		margin: 0;
	}

	.arrows {
		display: none;
		gap: 0.5rem;
	}

	/* Touch screens swipe instead. */
	@media (hover: hover) and (pointer: fine) {
		.arrows {
			display: flex;
		}
	}

	.arrows button {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		background: none;
		color: var(--brand);
		border: 2px solid var(--brand);
		border-radius: 50%;
		cursor: pointer;
	}

	.arrows button:hover:not(:disabled) {
		background-color: var(--bg-subtle);
	}

	.arrows button:disabled {
		opacity: 0.35;
		cursor: default;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0 0 0.5rem;
		display: flex;
		gap: 1rem;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		overscroll-behavior-x: contain;
	}

	ul:focus-visible {
		outline: 2px solid var(--brand);
		outline-offset: 4px;
		border-radius: 4px;
	}

	li {
		flex: 0 0 260px;
		max-width: 80%;
		scroll-snap-align: start;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.75rem 1rem;
		border-left: 4px solid var(--brand);
		border-radius: 0 16px 16px 0;
		background-color: var(--bg-subtle);
	}

	p,
	h3 {
		margin: 0;
	}

	.name {
		font-family: var(--font-heading);
		font-weight: normal;
		font-size: 1.15rem;
		color: var(--text);
		line-height: 1.2;
	}

	.distinction {
		font-weight: bold;
		font-size: 0.9rem;
		color: var(--text);
	}

	/* Three lines fits the longest current affiliation; the title holds the full text. */
	.affiliation {
		font-size: 0.85rem;
		line-height: 1.35;
		color: var(--text);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
	}

	.country {
		margin-top: auto;
		font-size: 0.8rem;
		color: var(--text-subtle);
	}
</style>
