<script lang="ts">
	import PayPal from '$assets/PayPal.svg?url'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import ManageMonthly from '$lib/components/ManageMonthly.svelte'
	import MonthlyDonate from '$lib/components/MonthlyDonate.svelte'
	import StripeDonate from '$lib/components/StripeDonate.svelte'
	import { page } from '$app/state'
	import { DEFAULT_DONATION_SOURCE, donationSource } from '$lib/donationSource'
	import { fetchMonthlyAvailability } from '$lib/monthlyAvailability'
	import { monthlyCentsFromLink } from '$lib/monthlyDonation'
	import { onMount } from 'svelte'

	const WIDTH = 256
	const ASPECT_RATIO = 45.67 / 11.69 // from viewBox property

	const height = WIDTH / ASPECT_RATIO

	// Monthly giving stays hidden unless the server says it is set up.
	let available = $state(false)
	// Shown on its own too, as existing donors need it when new monthly giving is off.
	let manageUrl = $state<string | null>(null)
	// The switch is off while the monthly payment page opens: one-off couldn't stop it by then.
	let submitting = $state(false)
	let frequency = $state<'once' | 'monthly'>('once')

	// From the page's link, e.g. /donate?source=newsletter-2026-12-22&monthly=22. Read once in the
	// browser, as the prerendered page has no query, and never stored.
	let source = $state(DEFAULT_DONATION_SOURCE)
	let monthlyCents = $state<number | null>(null)

	onMount(async () => {
		source = donationSource(page.url.searchParams.get('source'))
		monthlyCents = monthlyCentsFromLink(page.url.searchParams.get('monthly'))
		if (monthlyCents !== null) frequency = 'monthly'
		;({ available, manageUrl } = await fetchMonthlyAvailability())
	})
</script>

<div class="donate">
	{#if available}
		<fieldset class="frequency" disabled={submitting}>
			<legend>How often would you like to give?</legend>
			<label>
				<input type="radio" name="frequency" value="once" bind:group={frequency} />
				<span>One-off</span>
			</label>
			<label>
				<input type="radio" name="frequency" value="monthly" bind:group={frequency} />
				<span>Monthly</span>
			</label>
		</fieldset>
	{/if}
	{#if available && frequency === 'monthly'}
		<p>Monthly donation by card:</p>
		<MonthlyDonate
			{source}
			bind:submitting
			initialCents={monthlyCents}
			onamount={(cents: number) => {
				monthlyCents = cents
			}}
		/>
	{:else}
		<p>One-off donation by card, Apple Pay or Google Pay:</p>
		<StripeDonate {source} />
	{/if}
	{#if manageUrl}
		<ManageMonthly href={manageUrl} />
	{/if}
	<p>Or with PayPal:</p>
	<LinkWithoutIcon
		href="https://www.paypal.com/donate/?hosted_button_id=4TWZXY62EM5VE"
		class="donate-link"
	>
		<img src={PayPal} alt="Donate now" width="256" {height} />
	</LinkWithoutIcon>
</div>

<style>
	.donate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		text-align: center;
	}

	.donate p {
		margin: 0;
	}

	.frequency {
		display: grid;
		grid-template-columns: 1fr 1fr;
		width: 100%;
		max-width: 24rem;
		margin: 0 0 0.5rem;
		padding: 0;
		border: 0;
	}

	.frequency legend {
		width: 100%;
		margin-bottom: 0.5rem;
		padding: 0;
	}

	.frequency label {
		position: relative;
	}

	/* Covers the label, so it stays reachable by keyboard and screen reader */
	.frequency input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.frequency span {
		display: block;
		padding: 0.6rem 0.5rem;
		border: 2px solid var(--brand);
		color: var(--text);
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1.15rem;
	}

	.frequency label:first-of-type span {
		border-right-width: 0;
		border-radius: 10px 0 0 10px;
	}

	.frequency label:last-of-type span {
		border-radius: 0 10px 10px 0;
	}

	.frequency:disabled {
		opacity: 0.6;
	}

	.frequency:disabled input {
		cursor: default;
	}

	.frequency input:checked + span {
		background-color: var(--brand);
		color: var(--black);
	}

	.frequency input:focus-visible + span {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	* :global(.donate-link) {
		transition: 0.1s;
	}

	* :global(.donate-link):hover {
		transform: scale(1.05);
	}

	* :global(.donate-link):active {
		opacity: 0.9;
	}
</style>
