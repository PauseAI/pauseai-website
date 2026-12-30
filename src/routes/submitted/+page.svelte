<script lang="ts">
	import { goto } from '$app/navigation'
	import { page } from '$app/state'
	import { onMount } from 'svelte'
	import { SvelteURLSearchParams } from 'svelte/reactivity'
	import { takeFromAddress } from '$lib/takenFromAddress'

	const STRIPE_PAYMENT_LINK_BASE_URL = 'https://donate.stripe.com/6oU14n1RD0So1oGftCd7q01'
	const INTERNAL_REDIRECT_PATH = '/welcome'
	const PAYMENT_ANSWER_REGEX = /Yes/

	onMount(() => {
		const url = page.url
		const params = new SvelteURLSearchParams([...url.searchParams, ...takeFromAddress()])
		const paymentAnswer = params.get('payment')
		const redirectToPayment = paymentAnswer && PAYMENT_ANSWER_REGEX.test(paymentAnswer)

		if (redirectToPayment) {
			// Construct Stripe payment link with remaining parameters
			params.delete('payment')
			const stripePaymentLink = `${STRIPE_PAYMENT_LINK_BASE_URL}?${params.toString()}`
			window.location.href = stripePaymentLink
		} else {
			// Redirect to internal page without query parameters
			void goto(INTERNAL_REDIRECT_PATH)
		}
	})
</script>

<h1>Processing your request...</h1>
