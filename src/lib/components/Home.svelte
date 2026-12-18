<script lang="ts">
	import Block from '$lib/components/Block.svelte'
	import LatestNews from '$lib/components/LatestNews.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import PreloadFonts from '$lib/components/PreloadFonts.svelte'
	import QuotesCarousel from '$lib/components/QuotesCarousel.svelte'
	import PressLogos from '$lib/components/PressLogos.svelte'
	import Stats from '$lib/components/Stats.svelte'
	import EventsCalendar from '$lib/components/EventsCalendar.svelte'
	import CountryFilter from '$lib/components/CountryFilter.svelte'
	import { ALL, fetchVisitorCountry } from '$lib/eventCountries'
	import { upcomingEventCountries } from '$lib/upcomingEvents'
	import type { Event } from '$api/calendar/+server'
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

	// The country filter, wired as on /events: the same ?country= and /api/geo
	// default, so the two pages pick the same country.
	let eventsCountry = $state(ALL)
	let eventCountries: string[][] | null = $state(null)
	let visitor: string | undefined = $state()
	let visitorKnown = $state(false)
	let eventsReady = $state(false)
	let visitorAsked = false
	$effect(() => {
		if (!eventsNear || visitorAsked) return
		visitorAsked = true
		void fetchVisitorCountry().then((country) => {
			visitor = country
			visitorKnown = true
		})
	})
	let allEventsHref = $derived(
		eventsCountry === ALL ? '/events' : `/events?country=${encodeURIComponent(eventsCountry)}`
	)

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
	<h2 id="join-heading" class="home-heading">Join the movement</h2>
	<p class="home-subline">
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
	<h2 id="upcoming-events-heading" class="home-heading">Upcoming events</h2>
	<p class="home-subline">
		Coming to an event is the easiest way to meet like-minded people near you.
	</p>
	<SvelteIntersectionObserver
		bind:isIntersecting={eventsNear}
		disconnectOnIntersect
		rootMargin="800px"
	>
		<div class="events-bar">
			<CountryFilter
				{eventCountries}
				bind:selected={eventsCountry}
				bind:ready={eventsReady}
				kind="upcoming"
				{visitor}
				{visitorKnown}
			/>
			<div class="hero-buttons">
				<Link href={allEventsHref} class="btn-outline">See all events</Link>
			</div>
		</div>
		{#if eventsNear}
			<EventsCalendar
				limit={4}
				showLinks={false}
				country={eventsCountry}
				onload={(events: Event[]) => (eventCountries = events.map(upcomingEventCountries))}
				ready={eventsReady}
			/>
		{/if}
	</SvelteIntersectionObserver>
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
	/* The country picker and the link to every event share a row, as in the redesign. */
	.events-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1.5rem;
		margin-bottom: 0.5rem;
	}
	.events-bar :global(.missing) {
		flex-basis: 100%;
		order: 1;
	}
	/* One style for every homepage section heading below the hero, and its optional
	   one-line subline. The hero's pitch heading (Hero.svelte) uses the same values.
	   The components that use these (Block, PressLogos, LatestNews) are homepage-only. */
	:global(.home-heading) {
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: clamp(1.75rem, 3.6vw, 2.75rem);
		line-height: 1.04;
		letter-spacing: normal;
		text-transform: none;
		text-align: left;
		color: var(--text);
		opacity: 1;
		margin: 0 0 0.75rem;
	}
	:global(.home-subline) {
		font-size: 1rem;
		line-height: 1.5;
		opacity: 0.8;
		text-align: left;
		margin: 0 0 1.5rem;
	}
	@media (max-width: 850px) {
		:global(.home-heading) {
			font-size: clamp(1.6rem, 7.5vw, 2.25rem);
		}
	}
</style>
