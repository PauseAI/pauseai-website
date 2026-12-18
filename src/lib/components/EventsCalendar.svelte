<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import Skeleton from '$lib/components/Skeleton.svelte'
	import type { CalendarResponse, Event } from '$api/calendar/+server'
	import {
		coverThumbnail,
		eventUrl,
		formatEventStart,
		LUMA_CALENDAR_URL,
		upcomingEventCountries,
		upcomingSelection,
		eventPlaceLabel
	} from '$lib/upcomingEvents'
	import { ALL, matchesCountry } from '$lib/eventCountries'
	import { onMount } from 'svelte'

	/** How many upcoming events to list; the rest are on Luma */
	const MAX_EVENTS = 20
	/** Placeholder rows shown while the events load */
	const SKELETON_EVENTS = 5

	interface Props {
		/** On /events itself: point to Luma (where RSVPs live) instead of back to /events */
		onEventsPage?: boolean
		/** Show only events in this country (see $lib/eventCountries) */
		country?: string
		/** Called once the events have loaded, all of them, before the country filter */
		onload?: (events: Event[]) => void
		/** False while the page is still choosing the country, so the list doesn't jump */
		ready?: boolean
		/** List at most this many, with no "Show more" (the homepage); unset lists up to MAX_EVENTS */
		limit?: number
		/** The links to /events, Luma and organising an event under the list; off where the host page links on its own */
		showLinks?: boolean
	}

	let {
		onEventsPage = false,
		country = ALL,
		onload,
		ready = true,
		limit,
		showLinks = true
	}: Props = $props()
	let showAll = $state(false)

	// Fetched in the browser, not at build time: pages are prerendered, so a list baked in at build would go stale
	// between deploys. /api/calendar is a function that reads PauseAI's and every chapter's Luma calendar (cached
	// for an hour); the communities map draws the events this read gives (onload).
	let allEvents = $state<Event[] | null>(null)
	// On /events: the next 30 days in the chosen country, or its next 5 events if that's more. Elsewhere (the
	// communities page) the list is the next 30 days, as asked of the API.
	let selected = $derived(
		(ready ? allEvents : null)?.filter((event) =>
			matchesCountry(upcomingEventCountries(event), country)
		) ?? null
	)
	let chosen = $derived(selected && (onEventsPage ? upcomingSelection(selected) : selected))
	let events = $derived(
		chosen &&
			(limit !== undefined
				? chosen.slice(0, limit)
				: showAll
					? chosen
					: chosen.slice(0, MAX_EVENTS))
	)
	let hidden = $derived(chosen && events && limit === undefined ? chosen.length - events.length : 0)
	let failed = $state(false)
	let loading = $derived(events === null && !failed)

	onMount(async () => {
		try {
			// /events reads every upcoming event (the Luma calls are the same either way; the window only filters)
			const response = await fetch(onEventsPage ? '/api/calendar' : '/api/calendar?days=30')
			if (!response.ok) throw new Error(response.statusText)
			const data = (await response.json()) as CalendarResponse
			allEvents = data.entries.map((entry) => entry.event)
			onload?.(allEvents)
		} catch (error) {
			console.error('Failed to fetch events:', error)
			failed = true
		}
	})
</script>

<p
	class="status"
	class:listed={events && events.length > 0}
	class:sr-only={loading}
	aria-live="polite"
>
	{#if failed}
		We couldn't load the list of events just now.
	{:else if events === null}
		Loading upcoming events…
	{:else if events.length === 0}
		{onEventsPage
			? 'There are no upcoming events on our calendar yet.'
			: 'There are no events in the next 30 days on our calendar yet.'}
	{/if}
</p>

{#if loading || (events && events.length > 0)}
	<ul class="events" class:loading aria-hidden={loading ? 'true' : undefined}>
		{#each events ?? Array.from({ length: Math.min(SKELETON_EVENTS, limit ?? SKELETON_EVENTS) }, () => null) as event, i (event ? `${event.url}|${String(event.start_at)}|${event.name}` : i)}
			<li>
				<div class="text">
					<Skeleton {loading} variant="text" width="60%" random seed={i}>
						{#if event}
							<Link href={eventUrl(event)}>{event.name}</Link>
						{/if}
					</Skeleton>
					<span class="meta">
						<Skeleton {loading} variant="text" width="40%" random seed={i + SKELETON_EVENTS}>
							{#if event}
								{[formatEventStart(event), eventPlaceLabel(event)].filter(Boolean).join(' · ')}
							{/if}
						</Skeleton>
					</span>
				</div>
				<Skeleton {loading} variant="rect" width="64px" height="64px">
					{#if event?.cover_url}
						<img
							src={coverThumbnail(event.cover_url)}
							alt=""
							width="64"
							height="64"
							loading="lazy"
						/>
					{/if}
				</Skeleton>
			</li>
		{/each}
	</ul>
	{#if hidden > 0}
		<button type="button" class="show-more" onclick={() => (showAll = true)}>
			Show {hidden} more
		</button>
	{/if}
{/if}

{#if !showLinks}
	<!-- The host page links to the full list itself. -->
{:else if onEventsPage}
	<p>
		See more of our events, and RSVP, on <Link href={LUMA_CALENDAR_URL}>our Luma calendar</Link>.
	</p>
{:else}
	<p>
		See <Link href="/events">all our upcoming events</Link> and
		<Link href="/events/past">past events</Link>, or RSVP on
		<Link href={LUMA_CALENDAR_URL}>our Luma calendar</Link>.
	</p>
{/if}

{#if showLinks}
	<p>
		If you want to organize an event, please create an event on Luma and press the "submit event"
		button on <Link href={LUMA_CALENDAR_URL}>our calendar page</Link>.
	</p>
{/if}

<style>
	.events {
		list-style: none;
		padding: 0;
	}

	.events li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--text-subtle) 20%, transparent);
	}

	.events.loading .text {
		flex: 1;
	}

	.events :global(a) {
		font-weight: bold;
	}

	.meta {
		display: block;
		color: var(--text-subtle);
		font-size: 0.9em;
	}

	img {
		flex-shrink: 0;
		border-radius: 8px;
		object-fit: cover;
	}

	.show-more {
		font: inherit;
		font-weight: bold;
		margin: 0.5rem 0 1rem;
		padding: 0.4rem 1rem;
		border-radius: 6px;
		border: 1px solid var(--brand-dark);
		background: transparent;
		color: inherit;
		cursor: pointer;
	}

	.status.listed {
		display: none;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>
