<script lang="ts">
	import type { ChapterLink } from '$lib/chapterLinks'
	import Link from '$lib/components/Link.svelte'
	import { socialUrl } from '$lib/socials'

	/** The links of the chapter the welcome email named. Null or empty shows PauseAI-wide ones. */
	let { chapterLinks = null }: { chapterLinks?: ChapterLink[] | null } = $props()

	// Not /join, /subscribe or /action (which starts with "Sign up via our Join page"): people
	// who land here have just signed up, and a sign-up link here gets them signing up twice.
	const FALLBACK_LINKS: ChapterLink[] = [
		{ label: 'Upcoming events', url: '/communities#events' },
		{ label: 'Join PauseAI on Discord', url: socialUrl('Discord') }
	]

	const links = $derived(chapterLinks?.length ? chapterLinks : FALLBACK_LINKS)
	const nearby = $derived(links !== FALLBACK_LINKS)

	let heading: HTMLHeadingElement

	// Replaces the processing screen, so move focus here or it is lost.
	$effect(() => heading.focus())
</script>

<h1 tabindex="-1" bind:this={heading}>You're all set</h1>
<p>
	Your email is confirmed. You're signed up, and there's nothing more to do here. The email you just
	opened has your next steps.
</p>

<section class="next" aria-labelledby="next-heading">
	<h2 id="next-heading" class="toc-exclude">
		{nearby ? 'Meet people near you' : 'Meet other people in PauseAI'}
	</h2>
	<ul>
		{#each links as link (link.url)}
			<li><Link href={link.url}>{link.label}</Link></li>
		{/each}
	</ul>
</section>

<style>
	h1:focus {
		outline: none;
	}

	.next {
		margin-top: 1.5rem;
		padding: 1.25rem 1.4rem;
		background-color: var(--bg-subtle);
		border-radius: 20px;
	}

	.next h2 {
		margin: 0 0 0.8rem;
		font-size: 1.4rem;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li :global(a) {
		display: inline-block;
		padding: calc(0.55rem - 2px) 1.2rem;
		color: var(--text);
		font-weight: bold;
		text-decoration: none;
		border: 2px solid var(--brand);
		border-radius: 50px;
	}

	li :global(a:hover) {
		background-color: var(--bg);
	}
</style>
