<script lang="ts">
	import EventsCalendar from '$lib/components/EventsCalendar.svelte'
	import Link from '$lib/components/Link.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { ALL, fetchVisitorCountry } from '$lib/eventCountries'
	import { upcomingEventCountries } from '$lib/upcomingEvents'
	import type { Event } from '$api/calendar/+server'
	import { onMount } from 'svelte'
	import CountryFilter from '$lib/components/CountryFilter.svelte'
	import { eventsMeta } from './meta'

	const { title, description } = eventsMeta

	let selected = $state(ALL)
	let eventCountries: string[][] | null = $state(null)
	let visitor: string | undefined = $state()
	let visitorKnown = $state(false)
	let ready = $state(false)

	onMount(async () => {
		visitor = await fetchVisitorCountry()
		visitorKnown = true
	})

	function loaded(events: Event[]) {
		eventCountries = events.map(upcomingEventCountries)
	}
</script>

<PostMeta {title} {description} />

<h1>Events</h1>

<p>
	Upcoming PauseAI events around the world. Looking for earlier ones? See our
	<Link href="/events/past">past events</Link>.
</p>

<CountryFilter {eventCountries} bind:selected bind:ready kind="upcoming" {visitor} {visitorKnown} />

<EventsCalendar onEventsPage country={selected} onload={loaded} {ready} />
