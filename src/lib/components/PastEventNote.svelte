<script lang="ts">
	import Link from '$lib/components/Link.svelte'

	interface Props {
		/** When the event happened, as readers should see it, e.g. "23 February 2026" */
		date: string
		/** Where it happened, e.g. "Brussels" */
		location?: string
	}

	let { date, location }: Props = $props()
</script>

<aside class="past-event" aria-label="Past event">
	<p class="label">
		<strong>Past event</strong> · {date}{#if location}&nbsp;· {location}{/if}
	</p>
	<p>
		This event is in the past. Find new events on our <Link href="/communities#events">
			events page
		</Link>.
	</p>
</aside>

<style>
	.past-event {
		border-left: 4px solid var(--brand-dark);
		padding: 0.5rem 0 0.5rem 1rem;
		margin: 0 0 1.5rem;
	}

	.past-event p {
		margin: 0;
	}

	.label {
		font-family: var(--font-heading);
		font-size: 1.2rem;
	}
</style>
