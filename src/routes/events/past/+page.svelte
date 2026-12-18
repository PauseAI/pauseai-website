<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { ALL, fetchVisitorCountry, matchesCountry } from '$lib/eventCountries'
	import { onMount } from 'svelte'
	import CountryFilter from '$lib/components/CountryFilter.svelte'
	import { pastEventsMeta } from '../meta'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
	const { title, description } = pastEventsMeta

	let selected = $state(ALL)
	let visitor: string | undefined = $state()
	let visitorKnown = $state(false)

	let eventCountries = $derived(
		data.pastEvents.flatMap(({ rows }) => rows.map((row) => row.countries))
	)
	let shown = $derived(
		data.pastEvents
			.map(({ year, rows }) => ({
				year,
				rows: rows.filter((row) => matchesCountry(row.countries, selected))
			}))
			.filter(({ rows }) => rows.length > 0)
	)

	onMount(async () => {
		visitor = await fetchVisitorCountry()
		visitorKnown = true
	})
</script>

<PostMeta {title} {description} />

<h1>Past events</h1>

<p>
	Protests and events PauseAI has held, newest first. For what's coming up, see our
	<Link href="/events">upcoming events</Link>.
</p>

<CountryFilter {eventCountries} bind:selected kind="past" {visitor} {visitorKnown} />

{#each shown as { year, rows } (year)}
	<h2 id="past-{year}">{year}</h2>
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
