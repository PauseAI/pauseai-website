<!--
	Where Stripe sends a donor after they set up a monthly donation
	(src/routes/api/donate/monthly/+server.ts). Anyone can open it, so it states no amount.
-->
<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import ManageMonthly from '$lib/components/ManageMonthly.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { fetchMonthlyAvailability } from '$lib/monthlyAvailability'
	import { onMount } from 'svelte'

	let manageUrl = $state<string | null>(null)

	onMount(async () => {
		manageUrl = (await fetchMonthlyAvailability()).manageUrl
	})
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- Out of the site search, which would show it to people who never gave -->
<div data-pagefind-ignore="all">
	<PostMeta title="Thank you" description="Thank you for your monthly donation to PauseAI." />

	<h1>Thank you for giving monthly</h1>
	<p>
		Your donation repeats every month until you cancel it. Regular gifts let us plan ahead, and
		support the people building public demand for a pause.
	</p>
	<p>
		You can cancel at any time. If you need help, email
		<Link href="mailto:contact@pauseai.info">contact@pauseai.info</Link>.
	</p>
	{#if manageUrl}
		<ManageMonthly href={manageUrl} />
	{/if}
	<p><Link href="/action">See other ways to help</Link></p>
</div>
