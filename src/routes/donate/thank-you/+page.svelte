<!--
	Where Stripe sends a donor after they give. Anyone can open it, so it states no amount.
	- /donate/thank-you: after setting up a monthly donation (src/routes/api/donate/monthly/+server.ts).
	- /donate/thank-you?type=one-off: after a one-off donation. This address is set in Stripe, on each
	  Payment Link in src/lib/components/StripeDonate.svelte, so changing it means changing it there.
-->
<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import ManageMonthly from '$lib/components/ManageMonthly.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { fetchMonthlyAvailability } from '$lib/monthlyAvailability'
	import { onMount } from 'svelte'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()

	let monthlyAvailable = $state(false)
	let manageUrl = $state<string | null>(null)

	onMount(async () => {
		;({ available: monthlyAvailable, manageUrl } = await fetchMonthlyAvailability())
	})
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- Out of the site search, which would show it to people who never gave -->
<div data-pagefind-ignore="all">
	<PostMeta title="Thank you" description="Thank you for your donation to PauseAI." />

	{#if data.oneOff}
		<h1>Thank you for your donation</h1>
		<p>
			Your gift supports the people building public demand for a pause. If you have a question about
			it, email <Link href="mailto:contact@pauseai.info">contact@pauseai.info</Link>.
		</p>
		<p>
			Want to do more? <Link href="/join">Join PauseAI</Link> and help in the way that suits you.
		</p>
		{#if monthlyAvailable}
			<p>
				You can also <Link href="/donate?monthly=22">give monthly</Link>. Regular gifts let us plan
				ahead.
			</p>
		{/if}
	{:else}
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
	{/if}
	<p><Link href="/action">See other ways to help</Link></p>
</div>
