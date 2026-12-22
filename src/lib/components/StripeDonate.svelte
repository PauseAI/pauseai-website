<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import { DEFAULT_DONATION_SOURCE } from '$lib/donationSource'

	let { source = DEFAULT_DONATION_SOURCE }: { source?: string } = $props()

	// Stripe Payment Links for PauseAI Global (one-off donations in EUR).
	// client_reference_id is saved on the Checkout Session, so donations made
	// from the website can be told apart from other channels (e.g. the newsletter).
	// Stripe doesn't save UTM params, so they're no use here.
	// Each link is set in Stripe to redirect to /donate/thank-you?type=one-off after payment.
	const withSource = (link: string) => `${link}?client_reference_id=${source}`
	const amounts = $derived([
		{ label: '€5', href: withSource('https://donate.stripe.com/cNi28rbsd0So8R881ad7q02') },
		{ label: '€10', href: withSource('https://donate.stripe.com/6oUeVd0Nz0So6J0epyd7q03') },
		{ label: '€15', href: withSource('https://donate.stripe.com/fZu8wPgMx58E6J0epyd7q04') },
		{ label: '€50', href: withSource('https://donate.stripe.com/7sY3cv8g11Wsffwchqd7q05') }
	])
	const otherAmount = $derived(withSource('https://donate.stripe.com/00wdR9eEpbx22sK95ed7q06'))
</script>

<ul class="stripe-donate">
	{#each amounts as { label, href } (href)}
		<li>
			<LinkWithoutIcon {href} class="amount-button" aria-label="Donate {label} by card">
				{label}
			</LinkWithoutIcon>
		</li>
	{/each}
	<li class="other">
		<LinkWithoutIcon href={otherAmount} class="amount-button">Other amount</LinkWithoutIcon>
	</li>
</ul>

<style>
	.stripe-donate {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.75rem;
		width: 100%;
		max-width: 24rem;
	}

	/* Override the indent .prose gives list items */
	.stripe-donate li {
		margin: 0;
		padding: 0;
	}

	.other {
		grid-column: 1 / -1;
	}

	/* Same look as the primary buttons on /links: black on the brand orange */
	.stripe-donate :global(.amount-button) {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.75rem 0.5rem;
		border: 2px solid var(--brand);
		border-radius: 10px;
		background-color: var(--brand);
		color: var(--black);
		text-decoration: none;
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1.15rem;
		text-transform: uppercase;
	}

	.stripe-donate :global(.amount-button:hover),
	.stripe-donate :global(.amount-button:focus-visible) {
		background-color: var(--bg);
		color: var(--brand);
	}
</style>
