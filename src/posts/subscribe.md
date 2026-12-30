---
title: Subscribe
metaTitle: Subscribe to PauseAI
description: Sign up to get updates from PauseAI.
showTitle: false
---

<script>
	import { onMount } from 'svelte'
	import SubscribeFlow from '$lib/components/onboarding/SubscribeFlow.svelte'
	import { takeSubscribeEmail } from '$lib/subscribeEmail'

	let subscribeEmail = ''
	onMount(() => {
		subscribeEmail = takeSubscribeEmail()
	})
</script>

<SubscribeFlow initialEmail={subscribeEmail} />
