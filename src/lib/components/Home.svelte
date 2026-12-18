<script lang="ts">
	import Block from '$lib/components/Block.svelte'
	import LatestNews from '$lib/components/LatestNews.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import PreloadFonts from '$lib/components/PreloadFonts.svelte'
	import QuotesCarousel from '$lib/components/QuotesCarousel.svelte'
	import PressLogos from '$lib/components/PressLogos.svelte'
	import Stats from '$lib/components/Stats.svelte'
	import EventsCalendar from '$lib/components/EventsCalendar.svelte'
	import SvelteIntersectionObserver from '$lib/components/SvelteIntersectionObserver.svelte'
	import Link from '$lib/components/Link.svelte'
	import * as m from '$lib/paraglide/messages.js'
	import robotoSlabLatin700 from '@fontsource/roboto-slab/files/roboto-slab-latin-700-normal.woff2'

	const title = 'Keep humans in control. Pause AI.'
	// The join form is a large module that loads Turnstile and calls two APIs on
	// mount, so its code is only fetched, and it only mounts, once the reader
	// scrolls near it, rather than costing every homepage view.
	let joinFormNear = $state(false)
	// The events list calls /api/calendar (a function reading every chapter's Luma
	// calendar) on mount, so it too waits until the reader is near it.
	let eventsNear = $state(false)

	const description =
		"Companies are racing to build smarter-than-human AI they cannot control. We call for an international pause in the development of advanced AI until it's safe and under democratic control."
</script>

<PreloadFonts urls={[robotoSlabLatin700]} />

<PostMeta {title} {description} />
<div style="height: 4rem;"></div>

<section>
	<Block linkText={m.home_risks_c2a()} href="/risks">
		{#snippet title()}
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static content -->
			<span>{@html m.home_risks_title()}</span>
		{/snippet}
		{m.home_risks_content()}
	</Block>
	<Block linkText={m.home_proposal_c2a()} href="/proposal">
		{#snippet title()}
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static content -->
			<span>{@html m.home_proposal_title()}</span>
		{/snippet}
		{m.home_proposal_content()}
	</Block>
	<Block linkText={m.home_action_c2a()} href="/action">
		{#snippet title()}
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- static content -->
			<span>{@html m.home_action_title()}</span>
		{/snippet}
		{m.home_action_content()}
	</Block>
</section>
<div class="divider"></div>

<Stats />
<div class="divider"></div>
<PressLogos />
<div class="divider"></div>
<QuotesCarousel />
<div class="divider"></div>

<!-- Shown until the form loads, if it fails to, and without JavaScript. -->
{#snippet joinLink()}
	<p><Link href="/join">Sign up on the join page</Link></p>
{/snippet}

<section class="join" aria-labelledby="join-heading">
	<h2 id="join-heading">Join the movement</h2>
	<p>
		One door into one global movement. Whether you have five minutes or five hours a week, there's a
		place for you.
	</p>
	<SvelteIntersectionObserver
		bind:isIntersecting={joinFormNear}
		disconnectOnIntersect
		rootMargin="800px"
	>
		{#if joinFormNear}
			{#await import('$lib/components/onboarding/OnboardingFlow.svelte')}
				{@render joinLink()}
			{:then { default: OnboardingFlow }}
				<OnboardingFlow />
			{:catch}
				{@render joinLink()}
			{/await}
		{:else}
			{@render joinLink()}
		{/if}
	</SvelteIntersectionObserver>
</section>
<div class="divider"></div>

<section class="upcoming-events" aria-labelledby="upcoming-events-heading">
	<h2 id="upcoming-events-heading">Upcoming events</h2>
	<p>Coming to an event is the easiest way to meet like-minded people near you.</p>
	<SvelteIntersectionObserver
		bind:isIntersecting={eventsNear}
		disconnectOnIntersect
		rootMargin="800px"
	>
		{#if eventsNear}
			<EventsCalendar limit={4} showLinks={false} />
		{/if}
	</SvelteIntersectionObserver>
	<p><Link href="/events">See all events</Link></p>
</section>
<div class="divider"></div>
<LatestNews />

<style>
	.divider {
		content: '';
		display: block;
		height: 0.1rem;
		margin: 5rem 0;
		background: var(--bg-subtle);
		width: 100%;
	}
</style>
