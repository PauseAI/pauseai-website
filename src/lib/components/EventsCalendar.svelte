<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import type { CalendarResponse, Event } from '$api/calendar/+server'
	import {
		coverThumbnail,
		eventUrl,
		formatEventStart,
		LUMA_CALENDAR_URL
	} from '$lib/upcomingEvents'
	import { onMount } from 'svelte'

	/** How many upcoming events to list; the rest are on Luma */
	const MAX_EVENTS = 20

	// Fetched in the browser, not at build time: pages are prerendered, so a list baked in at build would go stale
	// between deploys. /api/calendar is a function that reads PauseAI's and every chapter's Luma calendar (cached
	// for an hour); the communities map asks for the same 30 days.
	let events: Event[] | null = $state(null)
	let failed = $state(false)

	onMount(async () => {
		try {
			const response = await fetch('/api/calendar?days=30')
			if (!response.ok) throw new Error(response.statusText)
			const data = (await response.json()) as CalendarResponse
			events = data.entries.map((entry) => entry.event).slice(0, MAX_EVENTS)
		} catch (error) {
			console.error('Failed to fetch events:', error)
			failed = true
		}
	})
</script>

<div aria-live="polite">
	{#if failed}
		<p>We couldn't load the list of events just now.</p>
	{:else if events === null}
		<p class="loading">Loading upcoming events…</p>
	{:else if events.length === 0}
		<p>There are no events in the next 30 days on our calendar yet.</p>
	{:else}
		<ul class="events">
			{#each events as event (`${event.url}|${String(event.start_at)}|${event.name}`)}
				<li>
					<div class="text">
						<Link href={eventUrl(event)}>{event.name}</Link>
						<span class="meta">
							{[formatEventStart(event), event.place].filter(Boolean).join(' · ')}
						</span>
					</div>
					{#if event.cover_url}
						<img
							src={coverThumbnail(event.cover_url)}
							alt=""
							width="64"
							height="64"
							loading="lazy"
						/>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<p>
	See more of our events, and RSVP, on <Link href={LUMA_CALENDAR_URL}>our Luma calendar</Link>.
</p>

<p>
	If you want to organize an event, please create an event on Luma and press the "submit event"
	button on <Link href={LUMA_CALENDAR_URL}>our calendar page</Link>.
</p>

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

	.loading {
		color: var(--text-subtle);
	}
</style>
