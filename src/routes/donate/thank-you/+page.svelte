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
	import { DEFAULT_MONTHLY_CENTS } from '$lib/monthlyDonation'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
</script>

{#snippet join()}
	<p>
		Want to do more? <Link href="/join">Join PauseAI</Link> and we'll help you find a way to take part.
	</p>
{/snippet}

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<PostMeta title="Thank you" description="Thank you for your donation to PauseAI." />

{#if data.oneOff}
	<h1>Thank you for your donation</h1>
	<p>
		Your gift supports the people building public demand for a pause on dangerous AI development.
	</p>
	{@render join()}
	{#if data.monthlyAvailable}
		<p>
			You can also <Link href="/donate?monthly={DEFAULT_MONTHLY_CENTS / 100}">give monthly</Link>,
			which helps us plan ahead.
		</p>
	{/if}
{:else}
	<h1>Thank you for giving monthly</h1>
	<p>
		Your donation repeats every month until you cancel it. Regular gifts let us plan ahead, and
		support the people building public demand for a pause.
	</p>
	<p>You can cancel at any time.</p>
	{#if data.manageUrl}
		<ManageMonthly href={data.manageUrl} />
	{/if}
	{@render join()}
	<p><Link href="/action">See other ways to help</Link></p>
{/if}
