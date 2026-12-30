<script lang="ts">
	import { onMount } from 'svelte'
	import { page } from '$app/state'
	import NewsletterSignup from '$lib/components/NewsletterSignup.svelte'
	import Banner from '$lib/components/Banner.svelte'
	import Link from '$lib/components/Link.svelte'
	import { detectAndStoreCollagenUid } from '$lib/collagen'
	import { takeSubscribeEmail } from '$lib/subscribeEmail'

	const campaign = 'sayno'

	interface Props {
		userHasUid?: boolean
		subscribeEmail?: string
		newsletterEmail?: string
	}

	let {
		userHasUid = $bindable(false),
		subscribeEmail = $bindable(''),
		newsletterEmail = $bindable('')
	}: Props = $props()
	let submitted = $state(false)
	let hideSharing = $state(false)

	onMount(() => {
		userHasUid = detectAndStoreCollagenUid(campaign, page.url.searchParams)
		hideSharing = page.url.searchParams.has('x002')
		subscribeEmail = takeSubscribeEmail()
		if (userHasUid && subscribeEmail) {
			newsletterEmail = subscribeEmail
		}
	})
</script>

{#if userHasUid && subscribeEmail}
	<Banner id="join-subscribed">
		{#if !submitted}
			<strong>Welcome collage member!</strong> Click Subscribe to join the newsletter.
		{:else}
			<strong>Thanks.</strong> Scroll down if you feel active already!
		{/if}
	</Banner>

	<div onsubmit={() => (submitted = true)}>
		<NewsletterSignup bind:email={newsletterEmail} />
	</div>

	{#if !hideSharing}
		<p>
			<strong>Help us grow:</strong>
			<Link href="/{campaign}/share">Share the {campaign} campaign with your networks</Link>
		</p>
	{/if}
{:else if userHasUid && !subscribeEmail}
	<Banner id="join-error">
		<strong>Sorry!</strong> We couldn't complete your subscription automatically. Please enter your email
		below to subscribe.
	</Banner>
	<NewsletterSignup />
{/if}
