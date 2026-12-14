<script lang="ts">
	import EventsCalendar from '$lib/components/EventsCalendar.svelte'
	import Link from '$lib/components/Link.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { eventsMeta } from './meta'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
	const { title, description } = eventsMeta
</script>

<PostMeta {title} {description} />

<h1>Events</h1>

<h2 id="upcoming">Upcoming events</h2>

<p>Interested in attending a PauseAI community event? Find one below.</p>

<EventsCalendar onEventsPage />

<h2 id="past">Past events</h2>

{#each data.pastEvents as { year, rows } (year)}
	<h3 id="past-{year}">{year}</h3>
	<ul class="past-events">
		{#each rows as event (`${event.href}|${event.start}|${event.title}`)}
			<li>
				<Link href={event.href}>{event.title}</Link>
				<span class="meta">
					{[event.dates, event.place].filter(Boolean).join(' · ')}
					{#if event.onLuma}<span class="on-luma">· on Luma</span>{/if}
				</span>
			</li>
		{/each}
	</ul>
{/each}

<p>See also our list of <Link href="/protests">all protests</Link>.</p>

<style>
	.past-events {
		list-style: none;
		padding: 0;
	}

	.past-events li {
		padding: 0.75rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--text-subtle) 20%, transparent);
	}

	.past-events :global(a) {
		font-weight: bold;
	}

	.on-luma {
		opacity: 0.75;
	}

	.meta {
		display: block;
		color: var(--text-subtle);
		font-size: 0.9em;
	}
</style>
