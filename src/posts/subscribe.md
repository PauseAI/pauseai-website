---
title: Subscribe
metaTitle: Subscribe to PauseAI
description: Sign up to get updates from PauseAI.
showTitle: false
---

<script>
	import { onMount } from 'svelte'
	import SubscribeFlow from '$lib/components/onboarding/SubscribeFlow.svelte'
	import { takeFromAddress } from '$lib/takenFromAddress'

	let subscribeEmail = ''
	onMount(() => {
		subscribeEmail = takeFromAddress().get('subscribe-email') ?? ''
	})
</script>

<SubscribeFlow initialEmail={subscribeEmail} />
